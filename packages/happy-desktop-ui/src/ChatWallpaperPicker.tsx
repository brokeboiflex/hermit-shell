import { CHAT_WALLPAPERS, type ChatWallpaper } from "happy-desktop-state";
import { type CSSProperties, useId, useRef } from "react";
import { chatWallpaperUrls } from "./assets";
import { Button } from "./Button";
import { Field, FieldContent, FieldLabel, FieldTitle } from "./components/ui/field";
import { RadioGroup, RadioGroupItem } from "./components/ui/radio-group";
import { chatWallpaperCssUrl, chatWallpaperSafeImageUrl } from "./ThemeScope";

export type ChatWallpaperPickerProps = {
    /** What the choices choose, for anyone who cannot see them. */
    "aria-label"?: string;
    className?: string;
    "data-testid"?: string;
    disabled?: boolean;
    value: ChatWallpaper;
    /** The person's own picture, as an image URL; its choice is offered only once it exists. */
    image?: string;
    onChange: (wallpaper: ChatWallpaper) => void;
    /**
     * A picture file the person chose to make their own wallpaper. Absent where
     * the host keeps no picture, which offers no way to choose one.
     */
    onImageChoose?: (file: File) => void;
};

const labels: Record<ChatWallpaper, string> = {
    none: "None",
    braces: "Braces",
    tags: "Tags",
    prompt: "Prompt",
    lambda: "Lambda",
    custom: "Your picture",
};

/**
 * How a choice's swatch is painted: as a chat would be, on the page's own
 * ground. A pattern's tile is shown at a quarter of its size, in two coats so
 * its faint ink still reads; the person's picture covers it under the chat's
 * veil.
 */
function swatchStyle(wallpaper: ChatWallpaper, url: string | undefined): CSSProperties | undefined {
    if (url === undefined) return undefined;
    if (wallpaper === "custom") {
        const safe = chatWallpaperSafeImageUrl(url);
        if (safe === undefined) return undefined;
        return {
            backgroundImage: `linear-gradient(var(--happy-chat-wallpaper-veil), var(--happy-chat-wallpaper-veil)), ${chatWallpaperCssUrl(safe)}`,
            backgroundPosition: "center",
            backgroundSize: "cover",
        };
    }
    const token = chatWallpaperCssUrl(url);
    return {
        backgroundImage: `${token}, ${token}`,
        backgroundRepeat: "repeat",
        backgroundSize: "120px 120px",
    };
}

/**
 * C-350 ChatWallpaperPicker — chooses the picture behind every chat: the field
 * docs' Choice Cards in a stock RadioGroup (each a FieldLabel around a
 * horizontal Field with the swatch, its title and a RadioGroupItem), then a
 * way to bring a picture of one's own. The group is one radio group: Tab
 * reaches the chosen card, and the arrow keys move the choice along it.
 */
export function ChatWallpaperPicker(props: ChatWallpaperPickerProps) {
    const file = useRef<HTMLInputElement>(null);
    const idBase = useId();
    const safeImage = chatWallpaperSafeImageUrl(props.image);
    const choices = CHAT_WALLPAPERS.filter(
        (wallpaper) => wallpaper !== "custom" || safeImage !== undefined,
    );
    return (
        <div
            className={["flex flex-col items-start gap-3", props.className]
                .filter(Boolean)
                .join(" ")}
            data-happy-desktop-ui="chat-wallpaper-picker"
            data-testid={props["data-testid"]}
        >
            <RadioGroup
                aria-label={props["aria-label"]}
                className="grid grid-cols-2 gap-2"
                disabled={props.disabled}
                onValueChange={(value) => {
                    const wallpaper = choices.find((choice) => choice === value);
                    if (wallpaper !== undefined) props.onChange(wallpaper);
                }}
                value={props.value}
            >
                {choices.map((wallpaper) => {
                    const id = `${idBase}-${wallpaper}`;
                    const url =
                        wallpaper === "none"
                            ? undefined
                            : wallpaper === "custom"
                              ? props.image
                              : chatWallpaperUrls[wallpaper];
                    return (
                        <FieldLabel
                            data-happy-desktop-ui="chat-wallpaper-choice"
                            data-value={wallpaper}
                            htmlFor={id}
                            key={wallpaper}
                        >
                            {/* `data-disabled` as the radio group docs' Disabled
                                example sets it, so the title fades with the radio. */}
                            <Field
                                data-disabled={props.disabled === true ? true : undefined}
                                orientation="horizontal"
                            >
                                <span
                                    aria-hidden="true"
                                    className="h-12 w-18 shrink-0 rounded-md border bg-background"
                                    data-happy-desktop-ui="chat-wallpaper-swatch"
                                    data-wallpaper={url === undefined ? undefined : wallpaper}
                                    style={swatchStyle(wallpaper, url)}
                                />
                                <FieldContent>
                                    <FieldTitle>{labels[wallpaper]}</FieldTitle>
                                </FieldContent>
                                <RadioGroupItem id={id} value={wallpaper} />
                            </Field>
                        </FieldLabel>
                    );
                })}
            </RadioGroup>
            {props.onImageChoose ? (
                <>
                    <Button
                        disabled={props.disabled}
                        icon="image"
                        onClick={() => file.current?.click()}
                        size="small"
                        variant="secondary"
                    >
                        Choose picture…
                    </Button>
                    <input
                        accept="image/*"
                        hidden
                        onChange={(event) => {
                            const chosen = event.currentTarget.files?.[0];
                            // Cleared so choosing the same file again still reports it.
                            event.currentTarget.value = "";
                            if (chosen) props.onImageChoose?.(chosen);
                        }}
                        ref={file}
                        tabIndex={-1}
                        type="file"
                    />
                </>
            ) : null}
        </div>
    );
}
