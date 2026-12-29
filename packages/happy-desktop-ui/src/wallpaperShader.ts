/** The theme's colors, given to a shader as `iBackground`, `iForeground`, `iSurface`, `iAccent`. */
export interface WallpaperShaderColors {
    readonly background: string;
    readonly foreground: string;
    readonly surface: string;
    readonly accent: string;
}

const VERTEX = `#version 300 es
void main() {
    vec2 corner = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
    gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}`;
const PRELUDE = `#version 300 es
precision highp float;
precision highp int;
uniform vec3 iResolution;
uniform float iTime;
uniform vec3 iBackground;
uniform vec3 iForeground;
uniform vec3 iSurface;
uniform vec3 iAccent;
uniform float iDark;
out vec4 hermitColor;
#line 1
`;
const MAIN = `
void main() {
    vec4 color = vec4(0.0);
    mainImage(color, gl_FragCoord.xy);
    hermitColor = vec4(clamp(color.rgb, 0.0, 1.0), 1.0);
}`;

const FRAME_MS = 1000 / 30;
/** A wallpaper is soft scenery: past this edge, more pixels cost power and show nothing. */
const MAX_EDGE = 1280;
/** A frame the GPU takes longer than this over is one the rest of the window waits for. */
const SLOW_FRAME_MS = 70;
const SLOW_FRAMES = 6;
/** The moment shown when nothing may move. */
const STILL_SECONDS = 8;
const MAX_CLOCKS = 16;

function programCreate(gl: WebGL2RenderingContext, source: string): WebGLProgram | string {
    const program = gl.createProgram();
    if (!program) return "The graphics card is not available.";
    for (const [type, text] of [
        [gl.VERTEX_SHADER, VERTEX],
        [gl.FRAGMENT_SHADER, PRELUDE + source + MAIN],
    ] as const) {
        const shader = gl.createShader(type);
        if (!shader) return "The graphics card is not available.";
        gl.shaderSource(shader, text);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
            return (gl.getShaderInfoLog(shader) ?? "").trim() || "It does not compile.";
        gl.attachShader(program, shader);
        gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    return gl.getProgramParameter(program, gl.LINK_STATUS)
        ? program
        : (gl.getProgramInfoLog(program) ?? "").trim() || "It does not link.";
}

/** Why a shader cannot be drawn, without drawing it. */
export function wallpaperShaderProblem(source: string): string | undefined {
    const gl = document.createElement("canvas").getContext("webgl2");
    if (!gl) return "This computer cannot draw shaders.";
    const program = programCreate(gl, source);
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return typeof program === "string" ? program : undefined;
}

/*
 * Only shaders that actually suffer `webglcontextlost` while active are recorded
 * as blocked (not currently-running shaders, so multi-window use and normal app
 * quits never poison healthy shaders). Offscreen/hidden surfaces release their
 * WebGL2 context so retained chats never hit Chromium's per-origin context limit.
 */
const BLOCKED_KEY = "happy-desktop.appearance.hermitShader.blocked";
const blockedSet = new Set<string>(blockedRead());
const lossState = new Map<string, { count: number; lastAt: number }>();
const blockListeners = new Set<() => void>();
const shaderClocks = new Map<string, number>();
const shaderQualities = new Map<string, number>();
let storageListening = false;

function blockedRead(): readonly string[] {
    try {
        const raw = window.localStorage.getItem(BLOCKED_KEY);
        if (!raw) return [];
        const parsed: unknown = JSON.parse(raw);
        return Array.isArray(parsed)
            ? parsed.filter((item): item is string => typeof item === "string")
            : [];
    } catch {
        return [];
    }
}
function blockedUpdate(mutate: (set: Set<string>) => boolean): void {
    const merged = new Set<string>(blockedRead());
    if (!mutate(merged)) return;
    blockedSet.clear();
    for (const name of merged) blockedSet.add(name);
    try {
        if (blockedSet.size === 0) window.localStorage.removeItem(BLOCKED_KEY);
        else window.localStorage.setItem(BLOCKED_KEY, JSON.stringify([...blockedSet]));
    } catch {
        // Without storage there is no persistence to offer.
    }
    notifyBlocked();
}
function ensureStorageListener(): void {
    if (storageListening || typeof window === "undefined") return;
    storageListening = true;
    window.addEventListener("storage", (event) => {
        if (event.storageArea !== null && event.storageArea !== window.localStorage) return;
        if (event.key !== null && event.key !== BLOCKED_KEY) return;
        blockedSet.clear();
        for (const name of blockedRead()) blockedSet.add(name);
        notifyBlocked();
    });
}
function notifyBlocked(): void {
    for (const listener of blockListeners) listener();
}
function boundedSet<V>(map: Map<string, V>, key: string, value: V): void {
    map.delete(key);
    map.set(key, value);
    if (map.size > MAX_CLOCKS) {
        const oldest = map.keys().next().value;
        if (oldest !== undefined) map.delete(oldest);
    }
}
function shaderName(source: string): string {
    let hash = 0;
    for (let index = 0; index < source.length; index += 1)
        hash = (Math.imul(hash, 31) + source.charCodeAt(index)) | 0;
    return `${source.length}:${hash}`;
}

/** Whether this shader is currently blocked after a graphics context loss. */
export function wallpaperShaderBlocked(source: string): boolean {
    return blockedSet.has(shaderName(source));
}

/** Clears a shader's blocked status after the person explicitly asks to run it again. */
export function wallpaperShaderUnblock(source: string): void {
    const name = shaderName(source);
    lossState.delete(name);
    blockedUpdate((set) => set.delete(name));
}

export function wallpaperShaderBlockedSubscribe(listener: () => void): () => void {
    ensureStorageListener();
    blockListeners.add(listener);
    return () => blockListeners.delete(listener);
}

function rgb(hex: string): [number, number, number] {
    const value = Number.parseInt(hex.slice(1), 16);
    return [(value >> 16) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];
}

interface WallpaperShaderOptions {
    readonly source: string;
    readonly colors: WallpaperShaderColors;
    readonly dark: boolean;
    /** Draws one frame and stops. */
    readonly still: boolean;
}

/**
 * Draws a shader into `host` until the returned function is called. Allocates
 * its WebGL2 context only while visible and releases it whenever hidden/offscreen
 * so retained views never exhaust Chromium's WebGL context limit.
 */
export function wallpaperShaderRun(host: HTMLElement, options: WallpaperShaderOptions): () => void {
    const name = shaderName(options.source);
    if (blockedSet.has(name)) {
        host.dataset.state = "blocked";
        return () => {};
    }

    let visible = false;
    let disposed = false;
    let frozenSlow = false;
    let retryTimer = 0;
    let stopContext: (() => void) | null = null;
    let onResize: (() => void) | null = null;

    const startContext = (): void => {
        if (stopContext || disposed || blockedSet.has(name)) return;
        const drawStill = options.still || frozenSlow;
        const canvas = document.createElement("canvas");
        canvas.className = "size-full";
        const context = canvas.getContext("webgl2", {
            alpha: false,
            antialias: false,
            depth: false,
            powerPreference: "low-power",
        });
        const program = context ? programCreate(context, options.source) : "";
        if (!context || typeof program === "string") {
            context?.getExtension("WEBGL_lose_context")?.loseContext();
            host.dataset.state = "failed";
            return;
        }
        const gl = context;
        host.append(canvas);
        host.dataset.state = "running";
        gl.useProgram(program);
        const at = (uniform: string) => gl.getUniformLocation(program, uniform);
        gl.uniform3fv(at("iBackground"), rgb(options.colors.background));
        gl.uniform3fv(at("iForeground"), rgb(options.colors.foreground));
        gl.uniform3fv(at("iSurface"), rgb(options.colors.surface));
        gl.uniform3fv(at("iAccent"), rgb(options.colors.accent));
        gl.uniform1f(at("iDark"), options.dark ? 1 : 0);
        const resolution = at("iResolution");
        const time = at("iTime");

        let handle = 0;
        let ended = false;
        let intentionalLoss = false;
        let fence: WebGLSync | null = null;
        let drawnAt = -Infinity;
        let seconds = drawStill
            ? (shaderClocks.get(name) ?? STILL_SECONDS)
            : (shaderClocks.get(name) ?? 0);
        let frames = 0;
        let slow = 0;
        let quality = shaderQualities.get(name) ?? 1;
        let resized = true;

        const schedule = (): void => {
            cancelAnimationFrame(handle);
            if (!ended && visible && document.visibilityState === "visible")
                handle = requestAnimationFrame(tick);
        };
        const tick = (now: number): void => {
            schedule();
            if (fence) {
                const waited = now - drawnAt;
                const status = gl.clientWaitSync(fence, 0, 0);
                if (status === gl.TIMEOUT_EXPIRED) return;
                gl.deleteSync(fence);
                fence = null;
                frames += 1;
                host.dataset.frames = String(frames);
                slow = waited > SLOW_FRAME_MS ? slow + 1 : 0;
                if (slow >= SLOW_FRAMES) {
                    slow = 0;
                    if (quality <= 0.25) {
                        ended = true;
                        frozenSlow = true;
                        cancelAnimationFrame(handle);
                        host.dataset.state = "slow";
                        return;
                    }
                    quality /= 2;
                    boundedSet(shaderQualities, name, quality);
                    resized = true;
                }
            }
            if (drawStill && frames > 0 && !resized) {
                cancelAnimationFrame(handle);
                return;
            }
            if (now - drawnAt < FRAME_MS - 4) return;
            if (!drawStill && frames > 0) {
                seconds += Math.min(now - drawnAt, 100) / 1000;
                boundedSet(shaderClocks, name, seconds);
            }
            if (resized) {
                resized = false;
                const width = host.clientWidth;
                const height = host.clientHeight;
                const scale = Math.min(1, MAX_EDGE / Math.max(width, height, 1)) * quality;
                canvas.width = Math.max(1, Math.round(width * scale));
                canvas.height = Math.max(1, Math.round(height * scale));
                gl.viewport(0, 0, canvas.width, canvas.height);
                gl.uniform3f(resolution, canvas.width, canvas.height, 1);
            }
            gl.uniform1f(time, seconds);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
            fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
            gl.flush();
            drawnAt = now;
        };
        const lost = (): void => {
            if (intentionalLoss) return;
            ended = true;
            cancelAnimationFrame(handle);
            // Coalesce simultaneous context losses (e.g. two preview cards on one GPU reset)
            // within 1s into a single event; block if it died at startup (<= 5 frames) or repeats.
            const now = Date.now();
            const prev = lossState.get(name);
            const count = prev && now - prev.lastAt < 1000 ? prev.count : (prev?.count ?? 0) + 1;
            lossState.set(name, { count, lastAt: now });
            const shouldBlock = (!drawStill && frames <= 5) || count >= 2;
            if (shouldBlock) {
                blockedUpdate((set) => {
                    if (set.has(name)) return false;
                    set.add(name);
                    return true;
                });
            }
            host.dataset.state = "lost";
            canvas.remove();
            stopContext = null;
            onResize = null;
            if (!shouldBlock && !disposed) {
                clearTimeout(retryTimer);
                retryTimer = window.setTimeout(() => syncVisibility(), 300);
            }
        };
        canvas.addEventListener("webglcontextlost", lost);
        onResize = () => {
            resized = true;
            schedule();
        };
        stopContext = () => {
            ended = true;
            intentionalLoss = true;
            cancelAnimationFrame(handle);
            canvas.removeEventListener("webglcontextlost", lost);
            gl.getExtension("WEBGL_lose_context")?.loseContext();
            canvas.remove();
            stopContext = null;
            onResize = null;
        };
        schedule();
    };

    const syncVisibility = (): void => {
        if (disposed) return;
        if (visible && document.visibilityState === "visible") startContext();
        else stopContext?.();
    };
    const intersection = new IntersectionObserver((entries) => {
        visible = entries.at(-1)?.isIntersecting === true;
        syncVisibility();
    });
    const size = new ResizeObserver(() => onResize?.());
    document.addEventListener("visibilitychange", syncVisibility);
    intersection.observe(host);
    size.observe(host);
    return () => {
        disposed = true;
        clearTimeout(retryTimer);
        intersection.disconnect();
        size.disconnect();
        document.removeEventListener("visibilitychange", syncVisibility);
        stopContext?.();
        host.dataset.state = "ended";
    };
}
