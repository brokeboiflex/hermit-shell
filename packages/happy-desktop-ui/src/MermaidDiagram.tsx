import { partitionComponentProps } from "./componentProps";
import { type CSSProperties } from "react";
import { CodeBlockContent } from "./components/ui/code-block";
import { mermaidDiagramRender } from "./mermaidDiagramRender";
import { cn } from "./lib/utils";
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
                "group/mermaid flex w-fit max-w-full min-w-0 flex-col overflow-hidden rounded-xl bg-card text-sm text-card-foreground ring-1 ring-foreground/10",
                local.className,
            )}
            data-happy-desktop-ui="mermaid-diagram"
            data-render-state="source"
            data-renderer="beautiful-mermaid"
            data-testid={local["data-testid"]}
            data-variant={variant}
            style={local.style}
        >
            <CodeBlockContent
                aria-label="Mermaid source"
                className="group-data-[render-state=ready]/mermaid:hidden"
            >
                {local.source}
            </CodeBlockContent>
            <div
                aria-label={label}
                className="hidden h-auto max-w-full flex-none group-data-[render-state=ready]/mermaid:block [--happy-mermaid-accent:var(--primary)] [--happy-mermaid-background:var(--card)] [--happy-mermaid-border:var(--border)] [--happy-mermaid-line:var(--muted-foreground)] [--happy-mermaid-muted:var(--muted-foreground)] [--happy-mermaid-surface:var(--muted)] [--happy-mermaid-text:var(--foreground)]"
                ref={mount}
                role="img"
            />
        </div>
    );
}
