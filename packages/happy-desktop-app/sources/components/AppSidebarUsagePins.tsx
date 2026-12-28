import type {
    HappyAgentClockStore,
    HappyAgentModelStore,
    HappyAgentProviderUsageStore,
    UsageDisplayStore,
} from "happy-desktop-state";
import {
    happyAgentSidebarUsageAccounts,
    happyAgentUsagePins,
    providerAccountName,
    SidebarUsagePins,
} from "happy-desktop-ui";
import { happyAgentServiceName } from "happy-desktop-state";
import { useMemo, useSyncExternalStore } from "react";

/**
 * The limits pinned to the sidebar, read from the addressed machine. Its own
 * subscriptions keep readings and the passing minutes from drawing the rest of
 * the sidebar again.
 *
 * Accounts the reader pinned are kept fresh for as long as they are on screen,
 * and no other account is asked for. The ones shown until they choose show what the machine already knows: nobody
 * asked for them, so they ask no provider for anything.
 */
export function AppSidebarUsagePins(props: {
    clock: HappyAgentClockStore;
    display: UsageDisplayStore;
    models: HappyAgentModelStore;
    onOpen: () => void;
    providerUsage: HappyAgentProviderUsageStore;
}) {
    const store = props.providerUsage;
    const displayStore = props.display;
    const display = useSyncExternalStore(
        displayStore.subscribe,
        displayStore.get,
        displayStore.get,
    );
    // A new subscribe function is a new lease on the daemon's reads, so it lives as long as the store.
    const subscribe = useMemo(
        () => (listener: () => void) => {
            // What is shown now holds its place the next time the app starts.
            const shownKeep = () =>
                displayStore.defaultPinsUpdate(
                    happyAgentUsagePins(displayStore.get(), store.get().providers),
                );
            const release = store.subscribe(() => {
                shownKeep();
                listener();
            });
            shownKeep();
            return release;
        },
        [store, displayStore],
    );
    const usage = useSyncExternalStore(subscribe, store.get, store.get);
    const models = useSyncExternalStore(props.models.subscribe, props.models.get, props.models.get);
    const minute = useSyncExternalStore(
        props.clock.subscribe,
        () => Math.floor(props.clock.get() / 60_000),
        () => Math.floor(props.clock.get() / 60_000),
    );
    const providers = models.type === "ready" ? models.catalog.providers : [];
    // Every service calls its built-in account the same, so the service names it here, and the
    // account's own name follows only where the service has several to tell apart.
    const accountName = (id: string): string => {
        const provider = providers.find((candidate) => candidate.id === id);
        const name = providerAccountName(id, provider?.name);
        if (provider === undefined) return name;
        const service = happyAgentServiceName(provider.type);
        const alone = !usage.providers.some(
            (entry) =>
                entry.providerId !== id &&
                entry.usage !== undefined &&
                providers.find((other) => other.id === entry.providerId)?.type === provider.type,
        );
        return alone || service === name ? service : `${service} · ${name}`;
    };
    const accounts = happyAgentSidebarUsageAccounts(display, usage, accountName, minute * 60_000);
    const followed = JSON.stringify(
        display.pinsChosen && usage.loadedAt !== undefined
            ? accounts.map((account) => account.providerId).sort()
            : [],
    );
    // Nothing is read from this subscription: it holds the lease for exactly these accounts.
    const follow = useMemo(
        () => () => store.accountsFollow(JSON.parse(followed) as string[]),
        [store, followed],
    );
    useSyncExternalStore(
        follow,
        () => followed,
        () => followed,
    );
    return <SidebarUsagePins accounts={accounts} onOpen={props.onOpen} />;
}
