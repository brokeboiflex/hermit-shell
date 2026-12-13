import { useLayoutEffect, useState, type ComponentType, type ReactNode } from "react";
import { MonitorIcon, MoonIcon, StarIcon, SunIcon } from "lucide-react";
import { useTheme } from "shadcn-theme-provider";
import "../src/index";
import {
    Breadcrumb,
    BreadcrumbItem,
    BreadcrumbList,
    BreadcrumbPage,
    BreadcrumbSeparator,
} from "../src/components/ui/breadcrumb";
import { Button, buttonVariants } from "../src/components/ui/button";
import { Separator } from "../src/components/ui/separator";
import { ToggleGroup, ToggleGroupItem } from "../src/components/ui/toggle-group";
import { Select } from "../src/Select";
import { ThemeScope } from "../src/ThemeScope";
import type { ThemeMode } from "../src/themes";
import "./workbench.css";

type PageModule = Readonly<Record<string, unknown>>;

interface BlueprintPage {
    /** The component plan number, the same one the open page prints in its header. */
    readonly componentNumber: string;
    readonly id: string;
    readonly label: string;
    readonly page: ComponentType;
}

const modules = import.meta.glob<PageModule>("./pages/*Page.tsx", { eager: true });
const pages = Object.entries(modules)
    .map(([path, module]): BlueprintPage => {
        const filename =
            path
                .split("/")
                .at(-1)
                ?.replace(/\.tsx$/u, "") ?? path;
        const exported = Object.entries(module).find(
            ([name, value]) => name.endsWith("Page") && typeof value === "function",
        );
        if (!exported) throw new Error(`Blueprint page ${path} exports no page component.`);
        const componentNumber = module.componentNumber;
        if (typeof componentNumber !== "string")
            throw new Error(`Blueprint page ${path} exports no componentNumber.`);
        const name = filename.replace(/BlueprintPage$|Page$/u, "");
        return {
            componentNumber,
            id: name
                .replace(/([a-z\d])([A-Z])/gu, "$1-$2")
                .replace(/([A-Z]+)([A-Z][a-z])/gu, "$1-$2")
                .toLowerCase(),
            label: name
                .replace(/([a-z\d])([A-Z])/gu, "$1 $2")
                .replace(/([A-Z]+)([A-Z][a-z])/gu, "$1 $2"),
            page: exported[1] as ComponentType,
        };
    })
    /* By plan number, so the selector reads in the order the components were
       planned and a page can be found from a number quoted anywhere else.
       Numerically, or C-100 would sort between C-002b and C-003. */
    .sort((left, right) =>
        left.componentNumber.localeCompare(right.componentNumber, undefined, { numeric: true }),
    );

const defaultPageId = pages.find((page) => page.id === "icon")?.id ?? pages[0]?.id ?? "";

/** The page picker's choices, as `C-019 · Select`, in plan order. */
const pageOptions = pages.map((page) => ({
    value: page.id,
    label: `${page.componentNumber} · ${page.label}`,
}));

function pageFromHash(): string {
    const id = window.location.hash.slice(1).toLowerCase();
    return pages.some((page) => page.id === id) ? id : defaultPageId;
}

export interface WorkbenchProps {
    /**
     * Whether the browser hash names the open page. The standalone Blueprint
     * owns its address; an embedded workbench leaves the application URL alone.
     */
    readonly hashAddressed?: boolean;
}

/**
 * The retained component index, selector, appearance controls, and active
 * Blueprint page. It sits under the ThemeProvider (shadcn-theme-provider) of
 * whatever mounts it, the standalone Blueprint's root or the app's, so its
 * Appearance switch is that provider's mode.
 */
export function Workbench(props: WorkbenchProps = {}) {
    const hashAddressed = props.hashAddressed ?? true;
    const [active, setActive] = useState(hashAddressed ? pageFromHash() : defaultPageId);
    const theme = useTheme();
    // eslint-disable-next-line happy-react/no-layout-effect -- standalone Blueprint navigation is driven by the browser hash and requires one synchronously cleaned-up hashchange listener
    useLayoutEffect(() => {
        if (!hashAddressed) return;
        const syncHash = () => setActive(pageFromHash());
        window.addEventListener("hashchange", syncHash);
        return () => window.removeEventListener("hashchange", syncHash);
    }, [hashAddressed]);
    const selectPage = (id: string) => {
        if (hashAddressed) window.location.hash = id;
        setActive(id);
    };
    const selected = pages.find((page) => page.id === active) ?? pages[0];
    // The login blocks' brand: a small primary tile holding a lucide icon, then the name.
    const brandContent: ReactNode = (
        <>
            <span className="flex size-6 items-center justify-center rounded-md bg-primary text-primary-foreground">
                <StarIcon className="size-4" />
            </span>
            happy-desktop-ui
        </>
    );
    return (
        <ThemeScope scheme={theme.resolvedMode} scrollbarVisibility="automatic">
            <div className="workbench-shell bg-background text-foreground">
                {/* shadcn's sidebar-16 site header: sticky, a ghost home button,
                    a vertical separator, the breadcrumb, controls pushed right. */}
                <header className="sticky top-0 z-50 flex w-full items-center border-b bg-background">
                    <div className="flex h-12 w-full items-center gap-2 px-4">
                        {/* A link in the standalone Blueprint, which owns its address,
                            and a button when embedded, where the address is the
                            app's. Both are a stock ghost Button; the link takes
                            buttonVariants, as the button docs' "As Link" does. */}
                        {hashAddressed ? (
                            <a
                                aria-label="happy-desktop-ui home"
                                className={buttonVariants({ variant: "ghost" })}
                                href={`#${defaultPageId}`}
                            >
                                {brandContent}
                            </a>
                        ) : (
                            <Button
                                aria-label="happy-desktop-ui home"
                                onClick={() => selectPage(defaultPageId)}
                                variant="ghost"
                            >
                                {brandContent}
                            </Button>
                        )}
                        {/* sidebar-16 cuts its separator to 16px; here the row it
                            stretches across is 16px, as the separator example's
                            fixed-height row sets a vertical separator's length. */}
                        <div className="mr-2 flex h-4">
                            <Separator orientation="vertical" />
                        </div>
                        <Breadcrumb>
                            <BreadcrumbList>
                                <BreadcrumbItem>Component plans</BreadcrumbItem>
                                <BreadcrumbSeparator />
                                <BreadcrumbItem>
                                    <BreadcrumbPage>
                                        {selected
                                            ? `${selected.componentNumber} · ${selected.label}`
                                            : null}
                                    </BreadcrumbPage>
                                </BreadcrumbItem>
                            </BreadcrumbList>
                        </Breadcrumb>
                        <div className="ml-auto flex items-center gap-2">
                            <ToggleGroup
                                aria-label="Blueprint appearance"
                                onValueChange={(next) => {
                                    const mode = next[0];
                                    if (mode !== undefined && mode !== theme.mode)
                                        theme.setMode(mode as ThemeMode);
                                }}
                                size="sm"
                                value={[theme.mode]}
                            >
                                <ToggleGroupItem value="system">
                                    <MonitorIcon />
                                    Auto
                                </ToggleGroupItem>
                                <ToggleGroupItem value="light">
                                    <SunIcon />
                                    Light
                                </ToggleGroupItem>
                                <ToggleGroupItem value="dark">
                                    <MoonIcon />
                                    Dark
                                </ToggleGroupItem>
                            </ToggleGroup>
                            <Select
                                aria-label="Open component page"
                                onValueChange={selectPage}
                                options={pageOptions}
                                size="small"
                                value={selected?.id ?? ""}
                                width={232}
                            />
                        </div>
                    </div>
                </header>
                <div className="blueprint-field">{selected ? <selected.page /> : null}</div>
            </div>
        </ThemeScope>
    );
}
