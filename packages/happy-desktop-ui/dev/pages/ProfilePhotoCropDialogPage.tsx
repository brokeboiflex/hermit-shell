import {
    PROFILE_PHOTO_CROP_FRAME,
    PROFILE_PHOTO_CROP_STAGE,
    ProfilePhotoCropDialog,
    type ProfilePhotoCropSource,
} from "../../src/ProfilePhotoCropDialog";
import { ComponentPage, Specimen } from "../kit";
import { DialogTrigger } from "../specimenDialog";

export const componentNumber = "C-290";

const landscape: ProfilePhotoCropSource = {
    imageUrl: new URL("../assets/crop-landscape.webp", import.meta.url).href,
    width: 960,
    height: 540,
};
const portrait: ProfilePhotoCropSource = {
    imageUrl: new URL("../assets/crop-portrait.webp", import.meta.url).href,
    width: 480,
    height: 640,
};
const tiny: ProfilePhotoCropSource = {
    imageUrl: new URL("../assets/crop-tiny.png", import.meta.url).href,
    width: 40,
    height: 40,
};

const geometry = `${PROFILE_PHOTO_CROP_STAGE}px stage · ${PROFILE_PHOTO_CROP_FRAME}px crop square and circle`;

export function ProfilePhotoCropDialogPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="Choosing the square of a picked picture that becomes the profile photo, seen through the avatar's circle. Drag or arrow keys move it, the slider, wheel, pinch, or +/− zoom it, and it can never leave the square uncovered. Each trigger opens one state in the stock dialog, which shadcn draws over the whole window."
            title="ProfilePhotoCropDialog"
        >
            <Specimen
                detail={`960×540 picture · starts centred at the zoom that fills the square · ${geometry}`}
                label="Landscape"
                number="01"
                stage="app"
            >
                <DialogTrigger>
                    {(close) => (
                        <ProfilePhotoCropDialog
                            onCancel={close}
                            onConfirm={close}
                            source={landscape}
                        />
                    )}
                </DialogTrigger>
            </Specimen>

            <Specimen
                detail="480×640 picture · the square spans its width · moves only up and down at first"
                label="Portrait"
                number="02"
                stage="app"
            >
                <DialogTrigger>
                    {(close) => (
                        <ProfilePhotoCropDialog
                            onCancel={close}
                            onConfirm={close}
                            source={portrait}
                        />
                    )}
                </DialogTrigger>
            </Specimen>

            <Specimen
                detail="40×40 picture · already square, so it fills the frame and only zooms"
                label="Tiny"
                number="03"
                stage="app"
            >
                <DialogTrigger>
                    {(close) => (
                        <ProfilePhotoCropDialog onCancel={close} onConfirm={close} source={tiny} />
                    )}
                </DialogTrigger>
            </Specimen>

            <Specimen
                detail="confirmed crop in flight · Save spinning · Cancel, slider, and Escape inert"
                label="Saving"
                number="04"
                stage="app"
            >
                <DialogTrigger>
                    {(close) => (
                        <ProfilePhotoCropDialog
                            onCancel={close}
                            onConfirm={close}
                            saving
                            source={portrait}
                        />
                    )}
                </DialogTrigger>
            </Specimen>

            <Specimen
                detail="the crop stays open with the reason, ready to adjust and try again"
                label="Refused"
                number="05"
                stage="app"
            >
                <DialogTrigger>
                    {(close) => (
                        <ProfilePhotoCropDialog
                            onCancel={close}
                            onConfirm={close}
                            error="Hermit Agent could not read this image. Try a different PNG, JPEG, or WebP file."
                            source={landscape}
                        />
                    )}
                </DialogTrigger>
            </Specimen>
        </ComponentPage>
    );
}
