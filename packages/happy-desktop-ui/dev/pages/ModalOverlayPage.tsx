import { useState, type ReactNode } from "react";
import { Button } from "../../src/components/ui/button";
import { CommandPalette } from "../../src/CommandPalette";
import { EmptyState } from "../../src/EmptyState";
import { Lightbox } from "../../src/Lightbox";
import { Modal } from "../../src/Modal";
import { ModalOverlay, ModalOverlayPresence } from "../../src/ModalOverlay";
import { ComponentPage, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-058";

function TopPalette(props: { onClose: () => void }) {
    return (
        <CommandPalette
            onClose={props.onClose}
            onQueryChange={() => {}}
            placeholder="Search Hermit…"
            query=""
        >
            <EmptyState
                description="Find channels, people, messages, and files across your workspace."
                icon="search"
                size="inline"
                title="Search Hermit"
            />
        </CommandPalette>
    );
}

/** A trigger that opens one hosted surface, as shadcn's own examples do. */
function OverlayTrigger(props: { label: string; children: (close: () => void) => ReactNode }) {
    const [open, setOpen] = useState(false);
    return (
        <>
            <Button onClick={() => setOpen(true)} variant="outline">
                {props.label}
            </Button>
            {open ? props.children(() => setOpen(false)) : null}
        </>
    );
}

/* Kept mounted, so the palette plays the stock dialog's closing animation. */
function PresenceTrigger() {
    const [open, setOpen] = useState(false);
    return (
        <>
            <Button onClick={() => setOpen(true)} variant="outline">
                Open with presence
            </Button>
            <ModalOverlayPresence open={open}>
                <ModalOverlay onDismiss={() => setOpen(false)} placement="top">
                    <TopPalette onClose={() => setOpen(false)} />
                </ModalOverlay>
            </ModalOverlayPresence>
        </>
    );
}

function demoImage(): string {
    const svg =
        `<svg xmlns='http://www.w3.org/2000/svg' width='640' height='400'>` +
        `<defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'>` +
        `<stop offset='0' stop-color='#8b7cf7'/><stop offset='1' stop-color='#f472b6'/>` +
        `</linearGradient></defs><rect width='100%' height='100%' fill='url(#g)'/></svg>`;
    return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function ModalOverlayPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="Says how the stock shadcn dialog it hosts is dismissed: a press outside calls onDismiss, Escape and ⌘W call onEscape (or onDismiss). It draws nothing itself — the hosted Modal or Lightbox is a stock Dialog with shadcn's overlay, and the top placement hosts a type-ahead in shadcn's stock CommandDialog. Every backdrop is the stock overlay."
            title="Modal overlay"
        >
            <div className="specimen-grid">
                <Specimen
                    detail="center · stock Dialog on the stock overlay · a press outside and Escape both dismiss"
                    label="Dismissable"
                    number="O-01"
                    stage="app"
                >
                    <OverlayTrigger label="Open dialog">
                        {(close) => (
                            <ModalOverlay onDismiss={close}>
                                <Modal
                                    footer={
                                        <>
                                            <Button onClick={close} variant="outline">
                                                Cancel
                                            </Button>
                                            <Button onClick={close}>Create channel</Button>
                                        </>
                                    }
                                    onClose={close}
                                    size="medium"
                                    title="Create a channel"
                                >
                                    Channels organize conversation around a topic. People can join
                                    or leave them at any time.
                                </Modal>
                            </ModalOverlay>
                        )}
                    </OverlayTrigger>
                </Specimen>
                <Specimen
                    detail="onEscape only · a press outside leaves the dialog up; Escape or the close button closes it"
                    label="Escape only"
                    number="O-02"
                    stage="app"
                >
                    <OverlayTrigger label="Open editor">
                        {(close) => (
                            <ModalOverlay onEscape={close}>
                                <Modal onClose={close} size="small" title="Edit shortcut">
                                    An editor holding unsaved work is not lost to a stray press
                                    outside it.
                                </Modal>
                            </ModalOverlay>
                        )}
                    </OverlayTrigger>
                </Specimen>
            </div>

            <div className="specimen-grid">
                <Specimen
                    detail="top · the hosted palette in shadcn's stock CommandDialog, hung from the top third of the window"
                    label="Top"
                    number="O-03"
                    stage="app"
                >
                    <OverlayTrigger label="Open palette">
                        {(close) => (
                            <ModalOverlay onDismiss={close} placement="top">
                                <TopPalette onClose={close} />
                            </ModalOverlay>
                        )}
                    </OverlayTrigger>
                </Specimen>
                <Specimen
                    detail="ModalOverlayPresence keeps the overlay mounted until the stock dialog's closing animation ends"
                    label="Presence"
                    number="O-04"
                    stage="app"
                >
                    <PresenceTrigger />
                </Specimen>
                <Specimen
                    detail="fill · the hosted Lightbox is a stock Dialog like any other"
                    label="Fill"
                    number="O-05"
                    stage="app"
                >
                    <OverlayTrigger label="Open picture">
                        {(close) => (
                            <ModalOverlay onDismiss={close} placement="fill">
                                <Lightbox
                                    caption="device-farm-green.png"
                                    detail="640 × 400 · 412 KB"
                                    imageUrl={demoImage()}
                                    onClose={close}
                                />
                            </ModalOverlay>
                        )}
                    </OverlayTrigger>
                </Specimen>
            </div>
        </ComponentPage>
    );
}
