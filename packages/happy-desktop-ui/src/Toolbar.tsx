import { partitionComponentProps } from "./componentProps";
import { type CSSProperties, type ReactNode } from "react";
import { InputGroup, InputGroupAddon, InputGroupInput } from "./components/ui/input-group";
import { SearchIcon } from "lucide-react";
import { cn } from "./lib/utils";
export type ToolbarSearch = {
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
};
export type ToolbarProps = {
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
    title?: string;
    subtitle?: string;
    leading?: ReactNode;
    trailing?: ReactNode;
    search?: ToolbarSearch;
    height?: number;
    /**
     * Names the title as a heading at this level. A toolbar over a section is
     * usually a label rather than a heading, which is why the default stays a
     * span; when the toolbar heads a whole screen it is that screen's heading,
     * and the headings below it need something to sit under.
     */
    titleLevel?: 1 | 2 | 3;
};
/**
 * C-026 Toolbar — panel/section header bar. A default 48px strip that sits at
 * the top of a panel (admin tables, settings sections): a title with an
 * optional subtitle on the left, an optional leading slot, and a right-pinned
 * actions cluster holding an optional search field and a trailing slot.
 * Transparent, with no separator of its own, so it composes on whatever
 * surface it heads. The title reads as the page title in shadcn's site
 * header; the subtitle as a CardDescription. The search field is shadcn's
 * InputGroup with the search glyph, as its docs draw one. The heading
 * truncates through its lane; the actions never shrink. Height is overridable
 * through `height`, which sets `--happy-toolbar-height`.
 */
export function Toolbar(props: ToolbarProps) {
    const [local] = partitionComponentProps(props, [
        "className",
        "data-testid",
        "style",
        "title",
        "subtitle",
        "leading",
        "trailing",
        "search",
        "height",
        "titleLevel",
    ]);
    const hasHeading = () => local.title !== undefined || local.subtitle !== undefined;
    const hasActions = () => local.search !== undefined || local.trailing !== undefined;
    const Title =
        local.titleLevel === undefined
            ? ("span" as const)
            : (`h${String(local.titleLevel)}` as "h1" | "h2" | "h3");
    return (
        <header
            className={cn(
                "flex h-[var(--happy-toolbar-height,48px)] w-full items-center gap-3 px-4",
                local.className,
            )}
            data-happy-desktop-ui="toolbar"
            data-testid={local["data-testid"]}
            style={{
                ...local.style,
                ...(local.height === undefined
                    ? {}
                    : { "--happy-toolbar-height": `${local.height}px` }),
            }}
        >
            {local.leading ? (
                <div
                    className="flex flex-none items-center gap-2"
                    data-happy-desktop-ui="toolbar-leading"
                >
                    {local.leading}
                </div>
            ) : null}
            {hasHeading() ? (
                <div
                    className="flex min-w-0 flex-auto flex-col justify-center"
                    data-happy-desktop-ui="toolbar-heading"
                >
                    {local.title !== undefined ? (
                        <Title
                            className="truncate text-base font-medium"
                            data-happy-desktop-ui="toolbar-title"
                        >
                            {local.title}
                        </Title>
                    ) : null}
                    {local.subtitle !== undefined ? (
                        <span
                            className="truncate text-sm text-muted-foreground"
                            data-happy-desktop-ui="toolbar-subtitle"
                        >
                            {local.subtitle}
                        </span>
                    ) : null}
                </div>
            ) : null}
            {hasActions() ? (
                <div
                    className="ml-auto flex flex-none items-center gap-2"
                    data-happy-desktop-ui="toolbar-actions"
                >
                    {local.search
                        ? ((search) => (
                              <InputGroup
                                  className="w-55 flex-none"
                                  data-happy-desktop-ui="toolbar-search"
                              >
                                  <InputGroupInput
                                      aria-label={search.placeholder ?? "Search"}
                                      data-happy-desktop-ui="toolbar-search-input"
                                      onChange={(event) =>
                                          search.onChange(event.currentTarget.value)
                                      }
                                      placeholder={search.placeholder ?? "Search"}
                                      type="text"
                                      value={search.value}
                                  />
                                  <InputGroupAddon
                                      aria-hidden="true"
                                      data-happy-desktop-ui="toolbar-search-icon"
                                  >
                                      <SearchIcon />
                                  </InputGroupAddon>
                              </InputGroup>
                          ))(local.search)
                        : null}
                    {local.trailing ? (
                        <div
                            className="flex flex-none items-center gap-2"
                            data-happy-desktop-ui="toolbar-trailing"
                        >
                            {local.trailing}
                        </div>
                    ) : null}
                </div>
            ) : null}
        </header>
    );
}
