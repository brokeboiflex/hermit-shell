import { useEffectEvent, useLayoutEffect } from "react";
import {
    commandShortcutMatches,
    windowShortcutBlocked,
    type CommandShortcut,
} from "./keyboardShortcut";

export interface WindowShortcutAction {
    readonly run: () => void;
    readonly shortcut: CommandShortcut;
}

/**
 * One lifecycle-owned dispatcher for context-sensitive window commands. The
 * caller supplies only commands that are currently actionable.
 */
export function WindowShortcuts(props: { readonly actions: readonly WindowShortcutAction[] }) {
    const shortcutRun = useEffectEvent((event: KeyboardEvent) => {
        const action = props.actions.find((candidate) =>
            commandShortcutMatches(event, candidate.shortcut),
        );
        if (!action || windowShortcutBlocked()) return;
        event.preventDefault();
        action.run();
    });
    /* On the document, the last stop before the window: a focused control's
       own handling still comes first, but every window-level listener comes
       after. The stock SidebarProvider claims Cmd/Ctrl+B on the window
       (ignoring Alt), so a window listener registered before this one would
       cancel Ctrl+Alt+B, the side panel's chord, before it got here. */
    // eslint-disable-next-line happy-react/no-layout-effect -- a window command must work regardless of which descendant owns focus
    useLayoutEffect(() => {
        // A key event sent to the window itself never passes the document, so
        // the window listener runs only the events the document did not see.
        const seen = new WeakSet<KeyboardEvent>();
        const onKeyDown = (event: KeyboardEvent) => {
            seen.add(event);
            shortcutRun(event);
        };
        const onWindowKeyDown = (event: KeyboardEvent) => {
            if (!seen.has(event)) shortcutRun(event);
        };
        document.addEventListener("keydown", onKeyDown);
        window.addEventListener("keydown", onWindowKeyDown);
        return () => {
            document.removeEventListener("keydown", onKeyDown);
            window.removeEventListener("keydown", onWindowKeyDown);
        };
    }, []);
    return null;
}
