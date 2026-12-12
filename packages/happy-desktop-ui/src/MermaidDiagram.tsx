import { partitionComponentProps } from "./componentProps";
import { type CSSProperties } from "react";
import { mermaidDiagramRender } from "./mermaidDiagramRender";
import { cn } from "./lib/utils";
import { ScrollArea } from "./Scrollbar";
import { safeSvgElementCreate } from "./safeSvg";

export type MermaidDiagramProps = {
    className?: string;
    "data-testid"?: string;
    /** Incomplete streamed fences stay source until their message settles. */
    enabled?: boolean;
    label?: string;
    source: string;
    style?: CSSProperties;
    variant?: "document" | "message";
};

const SHADOW_STYLE = `
    :host { display: block; }
    svg { display: block; width: 100%; max-width: 100%; height: auto; }
`;

/**
 * A Mermaid fence rendered without Mermaid.js, an iframe, or untrusted DOM.
 *
 * Beautiful Mermaid synchronously returns both the SVG and its intrinsic
 * geometry. A strict static-SVG allowlist runs before a deep DOM clone enters
 * a scoped Shadow Root; source strings are never assigned as HTML. Happy theme
 * roles inherit through explicit bridge variables, so the vector tree follows
 * appearance changes without being rerendered. The source remains visible if
 * the fence is incomplete, invalid, or over budget.
 *
 * The frame is the typography page's code well: a bordered, rounded box on
 * `bg-muted`. The diagram's own colours are bridged to the shadcn tokens, so
 * a palette change repaints it without a rerender.
 */
export function MermaidDiagram(props: MermaidDiagramProps) {
    const [local] = partitionComponentProps(props, [
        "className",
        "data-testid",
        "enabled",
        "label",
        "source",
        "style",
        "variant",
    ]);
    const enabled = local.enabled ?? true;
    const label = local.label ?? "Mermaid diagram";
    const variant = local.variant ?? "document";
    const mount = (canvas: HTMLDivElement | null) => {
        if (canvas === null) return;
        const element = canvas.parentElement;
        if (element === null) return;
        element.dataset.renderState = "source";
        const shadow = canvas.shadowRoot ?? canvas.attachShadow({ mode: "open" });
        shadow.replaceChildren();
        if (enabled) {
            try {
                const rendered = mermaidDiagramRender(local.source);
                const svg = safeSvgElementCreate(rendered.svg);
                const style = document.createElement("style");
                style.textContent = SHADOW_STYLE;
                svg.setAttribute("aria-hidden", "true");
                canvas.style.aspectRatio = `${String(rendered.width)} / ${String(rendered.height)}`;
                canvas.style.width = `${String(rendered.width)}px`;
                shadow.replaceChildren(svg, style);
                element.dataset.renderState = "ready";
            } catch {
                element.dataset.renderState = "source";
            }
        }
        return () => {
            shadow.replaceChildren();
            canvas.style.removeProperty("aspect-ratio");
            canvas.style.removeProperty("width");
        };
    };
    return (
        <div
            className={cn(
                "happy-mermaid-diagram group/mermaid flex w-fit max-w-full min-w-0 items-start justify-center overflow-hidden rounded-lg border bg-muted",
                local.className,
            )}
            data-happy-desktop-ui="mermaid-diagram"
            data-render-state="source"
            data-renderer="beautiful-mermaid"
            data-testid={local["data-testid"]}
            data-variant={variant}
            style={local.style}
        >
            <ScrollArea
                axes="both"
                className="max-w-full min-w-0 flex-[1_1_auto] min-h-0 group-data-[render-state=ready]/mermaid:hidden"
                viewportClassName="overflow-auto"
            >
                <pre aria-label="Mermaid source" className="m-0 min-w-full">
                    <code className="block w-fit min-w-full p-4 font-mono text-[13px] leading-5 whitespace-pre text-foreground">
                        {local.source}
                    </code>
                </pre>
            </ScrollArea>
            <div
                aria-label={label}
                className="hidden h-auto max-w-full flex-none group-data-[render-state=ready]/mermaid:block [--happy-mermaid-accent:var(--primary)] [--happy-mermaid-background:var(--muted)] [--happy-mermaid-border:var(--border)] [--happy-mermaid-line:var(--muted-foreground)] [--happy-mermaid-muted:var(--muted-foreground)] [--happy-mermaid-surface:var(--card)] [--happy-mermaid-text:var(--foreground)]"
                ref={mount}
                role="img"
            />
        </div>
    );
}
