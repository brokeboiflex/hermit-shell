import { Activity, useState, type ReactNode } from "react";
import { BrowserGuestHostContext } from "./BrowserGuestFrame";

/** Activity retains DOM/local state while suspending hidden window listeners. */
export function ConnectionSurface(props: {
    readonly active: boolean;
    readonly children: ReactNode;
}) {
    const [host, hostSet] = useState<HTMLDivElement | null>(null);
    return (
        <Activity mode={props.active ? "visible" : "hidden"}>
            <div
                // Fixed setup and modal chrome is contained by its connection,
                // never the rail: layout containment only, so the sidebar
                // toggle may still reach back over the rail's title band.
                className="relative flex min-h-0 min-w-0 flex-auto flex-col [contain:layout] isolate"
                data-happy-desktop-ui="connection-surface"
                ref={hostSet}
            >
                <BrowserGuestHostContext.Provider value={host}>
                    {props.children}
                </BrowserGuestHostContext.Provider>
            </div>
        </Activity>
    );
}
