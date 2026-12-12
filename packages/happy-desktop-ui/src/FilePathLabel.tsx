import { Fragment, type CSSProperties } from "react";
import { partitionComponentProps } from "./componentProps";
import {
    Breadcrumb,
    BreadcrumbEllipsis,
    BreadcrumbItem,
    BreadcrumbList,
    BreadcrumbPage,
    BreadcrumbSeparator,
} from "./components/ui/breadcrumb";

export type FilePathLabelProps = {
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
    path: string;
};

/**
 * The directories a path is drawn with. Up to two are shown whole; a deeper
 * path keeps its first and its last directory and folds the ones between into
 * an ellipsis, so the end that locates the file and the root that says which
 * tree it is in both survive.
 */
function pathCrumbs(path: string): {
    name: string;
    crumbs: readonly ({ kind: "directory"; name: string } | { kind: "ellipsis"; hidden: string })[];
} {
    const trimmed = path.endsWith("/") ? path.slice(0, -1) : path;
    const segments = trimmed.split("/").filter((segment) => segment !== "");
    const name = segments.pop() ?? trimmed;
    if (segments.length <= 2)
        return { name, crumbs: segments.map((segment) => ({ kind: "directory", name: segment })) };
    return {
        name,
        crumbs: [
            { kind: "directory", name: segments[0]! },
            { kind: "ellipsis", hidden: segments.slice(1, -1).join("/") },
            { kind: "directory", name: segments.at(-1)! },
        ],
    };
}

/**
 * One compact file path as a stock Breadcrumb, the way shadcn's sidebar-11
 * header names the open file: the directories muted, the file name as the
 * current page. A deep path collapses its middle into BreadcrumbEllipsis, as the
 * breadcrumb docs collapse a long trail; the whole path is the title.
 */
export function FilePathLabel(props: FilePathLabelProps) {
    const [local] = partitionComponentProps(props, ["className", "data-testid", "path", "style"]);
    const parts = pathCrumbs(local.path);
    return (
        <Breadcrumb
            aria-label={local.path}
            className={["min-w-0", local.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="file-path-label"
            data-testid={local["data-testid"]}
            style={local.style}
            title={local.path}
        >
            <BreadcrumbList>
                {parts.crumbs.map((crumb, index) => (
                    <Fragment key={index}>
                        <BreadcrumbItem data-happy-desktop-ui="file-path-label-directory">
                            {crumb.kind === "directory" ? (
                                crumb.name
                            ) : (
                                <BreadcrumbEllipsis title={crumb.hidden} />
                            )}
                        </BreadcrumbItem>
                        <BreadcrumbSeparator />
                    </Fragment>
                ))}
                <BreadcrumbItem>
                    <BreadcrumbPage data-happy-desktop-ui="file-path-label-name">
                        {parts.name}
                    </BreadcrumbPage>
                </BreadcrumbItem>
            </BreadcrumbList>
        </Breadcrumb>
    );
}
