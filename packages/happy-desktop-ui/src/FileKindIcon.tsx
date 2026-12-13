import { FileTreeFamilyIcon, fileTreeFamily } from "./FileTree";

/**
 * What kind of file this is, in the lucide glyph and the family colour the
 * listing already uses for it.
 *
 * The file tree says a stylesheet is a stylesheet by shape and colour before a
 * name is read; a diff header that says only "changed" makes the reader parse
 * the path again for something they were already told in the row they clicked.
 * This is the same vocabulary, taken from the same resolver, so the two places
 * a file appears cannot disagree about what it is.
 */
export function FileKindIcon(props: { path: string; size?: 14 | 16 }) {
    const name = props.path.slice(props.path.lastIndexOf("/") + 1);
    return (
        <span className="flex shrink-0 items-center" data-happy-desktop-ui="file-kind-icon">
            <FileTreeFamilyIcon
                family={fileTreeFamily({ kind: "file", name })}
                size={props.size ?? 14}
            />
        </span>
    );
}
