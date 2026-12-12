import { CameraIcon } from "lucide-react";
import { useId, useRef } from "react";
import { AvatarPlaceholder } from "./AvatarPlaceholder";
import { Avatar, AvatarFallback, AvatarImage } from "./components/ui/avatar";
import { Badge } from "./components/ui/badge";
import { Button } from "./components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "./components/ui/field";
import { Input } from "./components/ui/input";
import { Spinner } from "./components/ui/spinner";
import type { ImageCropRegion } from "./imageCrop";
import { OnboardingHelp } from "./OnboardingHelp";
import { ProfilePhotoCropDialog, type ProfilePhotoCropSource } from "./ProfilePhotoCropDialog";
import { cn } from "./lib/utils";
import { SetupPage } from "./SetupPage";
import type { ThemeMode } from "./ThemeScope";

export interface ProfileSetupScreenProps {
    readonly appearance: ThemeMode;
    /** True while the name, and then any chosen photo, are being saved. */
    readonly busy: boolean;
    /** True while the server's profile, and so the prefilled name, is still being read. */
    readonly loading?: boolean;
    readonly name: string;
    /** The server this profile is for, as the reader knows it. */
    readonly serverLabel?: string;
    /** What the placeholder is picked by until a photo is chosen. */
    readonly placeholderSeed: string;
    /** The chosen photo, cropped and held on this device until the name is saved. */
    readonly photoUrl?: string;
    /** True while a picked picture is being opened for cropping. */
    readonly photoOpening?: boolean;
    /** Why the name was not saved, said under the field. */
    readonly message?: string;
    /** Why a picked picture could not be used, said under the field. */
    readonly photoError?: string;
    /** A picked picture being cropped. */
    readonly photoCrop?: ProfilePhotoCropSource;
    /** Opens an external page: the host owns how a link leaves the app. */
    onExternalOpen?(url: string): void;
    onNameChange(value: string): void;
    onCreate(): void;
    /** The reader picked a file to crop into their photo. */
    onPhotoChoose(file: File): void;
    onPhotoCropCancel(): void;
    /** The square chosen, in the picked picture's own pixels. */
    onPhotoCropConfirm(region: ImageCropRegion): void;
}

/** The encodings a server accepts, offered as the file picker's filter. */
const PHOTO_ACCEPT = "image/png,image/jpeg,image/webp";
/** The avatar's side in CSS pixels (`size-24`). */
const AVATAR_SIDE = 96;

/**
 * The profile a remote Happy Agent asks a new team
 * member for before it lets them in: how the team and its agents will see
 * them. Local setup never asks for one, so this page is not part of the
 * desktop's first-run sequence and draws no step bar.
 *
 * The avatar is the photo picker: pressing it, or the line under it, opens a
 * file, then the crop. Until a photo is chosen it wears the placeholder this
 * person is given. The photo is optional; Continue waits only on a name.
 * Under the field sits one line kept whether or not it says anything, so an
 * error never moves the page.
 */
export function ProfileSetupScreen(props: ProfileSetupScreenProps) {
    const blocked = props.busy || props.loading === true;
    const name = props.name.trim();
    const create = () => {
        if (!blocked && name) props.onCreate();
    };
    return (
        <SetupPage
            action={{
                busy: props.busy,
                disabled: !name || props.loading === true,
                label: "Continue",
                onSelect: create,
            }}
            backdrop={{ appearance: props.appearance, kind: "sky" }}
            copy={
                props.serverLabel
                    ? `This is how your team and agents see you on ${props.serverLabel}.`
                    : "This is how your team and agents see you."
            }
            data-testid="profile-setup-screen"
            help={<OnboardingHelp onExternalOpen={props.onExternalOpen} />}
            // A form, not a report: no scene.
            placement="centered"
            title="Create your profile"
            transitionKey="profile-setup"
        >
            <ProfileSetupForm {...props} onSubmit={create} />
        </SetupPage>
    );
}

export interface ProfileSetupFormProps {
    readonly busy: boolean;
    readonly loading?: boolean;
    readonly name: string;
    readonly placeholderSeed: string;
    readonly photoUrl?: string;
    readonly photoOpening?: boolean;
    readonly message?: string;
    readonly photoError?: string;
    readonly photoCrop?: ProfilePhotoCropSource;
    /** Asks for the photo alone, from someone whose name is already saved. */
    readonly nameHidden?: boolean;
    onNameChange(value: string): void;
    /** Enter in the name field. */
    onSubmit(): void;
    onPhotoChoose(file: File): void;
    onPhotoCropCancel(): void;
    onPhotoCropConfirm(region: ImageCropRegion): void;
}

/**
 * The avatar that picks a photo, the name field, and why a save failed, as
 * the login and signup blocks lay a form out: a FieldGroup of Fields, a stock
 * Input with its FieldLabel, and FieldError under them. The avatar is the
 * label of the hidden file input, so pressing it opens the picker; the
 * outline button under it is the same press for the keyboard.
 */
export function ProfileSetupForm(props: ProfileSetupFormProps) {
    const photoInput = useRef<HTMLInputElement>(null);
    const photoId = useId();
    const nameId = useId();
    const blocked = props.busy || props.loading === true;
    const photoBusy = blocked || props.photoOpening === true;
    const photoPick = () => {
        if (!photoBusy) photoInput.current?.click();
    };
    const hint = props.message ?? props.photoError;
    return (
        <>
            <FieldGroup data-happy-desktop-ui="profile-setup">
                <div className="flex flex-col items-center gap-3">
                    <label
                        className={cn(
                            "relative flex size-24 flex-col rounded-full",
                            photoBusy ? "opacity-50" : "cursor-pointer",
                        )}
                        data-testid="profile-setup-avatar"
                        htmlFor={photoId}
                    >
                        {/* The stock Avatar filling the label's 96px column as a
                            flex item (full basis and width): the photo is the
                            stock AvatarImage, and AvatarFallback holds the seeded
                            placeholder until there is one (or while it loads).
                            The camera is a stock secondary Badge placed over its
                            corner: AvatarBadge is a 12px dot at the largest stock
                            size, too small to carry the glyph. */}
                        <Avatar className="w-full basis-full">
                            {props.photoUrl ? (
                                <AvatarImage alt="" draggable={false} src={props.photoUrl} />
                            ) : null}
                            <AvatarFallback>
                                <AvatarPlaceholder
                                    className="size-full rounded-full object-cover"
                                    seed={props.placeholderSeed}
                                    side={AVATAR_SIDE}
                                />
                            </AvatarFallback>
                        </Avatar>
                        <Badge
                            aria-hidden="true"
                            className="absolute right-0 bottom-0"
                            variant="secondary"
                        >
                            {props.photoOpening ? <Spinner /> : <CameraIcon />}
                        </Badge>
                    </label>
                    <Button
                        disabled={photoBusy}
                        onClick={(event) => {
                            // The crop dialog hands focus back to whatever had
                            // it, and not every engine focuses a clicked button.
                            event.currentTarget.focus();
                            photoPick();
                        }}
                        size="sm"
                        variant="outline"
                    >
                        {props.photoUrl ? "Change photo" : "Add photo"}
                    </Button>
                    <input
                        accept={PHOTO_ACCEPT}
                        data-testid="profile-setup-photo-input"
                        disabled={photoBusy}
                        hidden
                        id={photoId}
                        onChange={(event) => {
                            const file = event.currentTarget.files?.[0];
                            // Picking the same file again is a new choice.
                            event.currentTarget.value = "";
                            if (file) props.onPhotoChoose(file);
                        }}
                        ref={photoInput}
                        type="file"
                    />
                </div>
                {props.nameHidden ? null : (
                    <Field>
                        <FieldLabel htmlFor={nameId}>Name</FieldLabel>
                        <Input
                            autoFocus
                            disabled={props.busy}
                            id={nameId}
                            onChange={(event) => props.onNameChange(event.currentTarget.value)}
                            onKeyDown={(event) => {
                                if (event.key === "Enter" && !event.nativeEvent.isComposing)
                                    props.onSubmit();
                            }}
                            placeholder="Your name"
                            value={props.name}
                        />
                    </Field>
                )}
                {hint ? <FieldError>{hint}</FieldError> : null}
            </FieldGroup>
            {props.photoCrop ? (
                <ProfilePhotoCropDialog
                    // A new picture is a new crop, centred afresh.
                    key={props.photoCrop.imageUrl}
                    onCancel={props.onPhotoCropCancel}
                    onConfirm={props.onPhotoCropConfirm}
                    source={props.photoCrop}
                />
            ) : null}
        </>
    );
}
