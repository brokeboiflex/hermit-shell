import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

class TestResizeObserver implements ResizeObserver {
    constructor(_callback: ResizeObserverCallback) {}

    disconnect() {}
    observe(_target: Element, _options?: ResizeObserverOptions) {}
    unobserve(_target: Element) {}
}

globalThis.ResizeObserver = TestResizeObserver;

/*
 * jsdom has no Web Animations API. Base UI's ScrollArea viewport queries
 * `getAnimations({ subtree: true })` after mount to wait for transform
 * transitions before recomputing thumb geometry.
 */
if (typeof Element !== "undefined" && typeof Element.prototype.getAnimations !== "function") {
    Element.prototype.getAnimations = () => [];
}

/*
 * jsdom has no media queries. The stock shadcn sidebar asks one (its mobile
 * breakpoint) as it mounts, so every view gets a desktop that matches none:
 * no reduced motion, no dark scheme. A test that needs a preference stubs its
 * own `matchMedia` over this one.
 */
globalThis.matchMedia = (query: string): MediaQueryList => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => false,
});

afterEach(cleanup);
