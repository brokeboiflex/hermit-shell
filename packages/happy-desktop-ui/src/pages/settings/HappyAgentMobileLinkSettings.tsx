import { SmartphoneIcon } from "lucide-react";
import { Button } from "../../Button";
import { Card, CardContent } from "../../components/ui/card";
import {
    Empty,
    EmptyContent,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
} from "../../components/ui/empty";
import {
    desktopMobilePairingOptionsCopy,
    GetMobileAppCopy,
    type DesktopMobilePairingOptions,
    type DesktopMobileSetupStep,
} from "../../DesktopMobileSetup";
import { PairingActions, PairingResult } from "../../MobilePairingParts";
import { HappyAgentSettingsSection } from "./HappyAgentSettingsShell";

export interface HappyAgentMobileLinkSettingsProps {
    readonly step: DesktopMobileSetupStep;
    /** Both pairing methods; the view is MobilePairingOptions in its `settings` layout. */
    readonly pairingOptions: DesktopMobilePairingOptions;
    readonly onContinue: () => void;
}

/** What the Settings header names the page for `step`. */
export function happyAgentMobileLinkHeading(
    step: DesktopMobileSetupStep,
    pairingOptions: DesktopMobilePairingOptions,
): { readonly title: string; readonly description?: string } {
    if (step.kind === "intro") return { title: "Get mobile app", description: "Step 1 of 2" };
    if (step.kind === "link" && !pairingOptions.completed)
        return { title: "Link mobile app", description: "Step 2 of 2" };
    return { title: "Mobile app linked" };
}

/**
 * Linking a phone from Settings › Mobile Access: the same two steps as
 * first-run setup — getting the app, then both pairing codes — drawn on the
 * Settings surface beside its category column rather than on a setup page.
 * The Settings header carries the step's name and the way back.
 */
export function HappyAgentMobileLinkSettings(props: HappyAgentMobileLinkSettingsProps) {
    const { step } = props;
    if (step.kind === "intro")
        return (
            <HappyAgentSettingsSection rows="cards">
                <Card>
                    <CardContent>
                        <Empty data-happy-desktop-ui="happy-agent-mobile-link">
                            <EmptyHeader>
                                <EmptyMedia variant="icon">
                                    <SmartphoneIcon />
                                </EmptyMedia>
                                <EmptyDescription>
                                    <GetMobileAppCopy />
                                </EmptyDescription>
                            </EmptyHeader>
                            <EmptyContent>
                                <Button onClick={props.onContinue} variant="primary">
                                    Installed and opened
                                </Button>
                            </EmptyContent>
                        </Empty>
                    </CardContent>
                </Card>
            </HappyAgentSettingsSection>
        );

    if (step.kind === "link")
        return (
            <HappyAgentSettingsSection
                description={desktopMobilePairingOptionsCopy(props.pairingOptions)}
                rows="cards"
            >
                {props.pairingOptions.view}
                {props.pairingOptions.completed ? (
                    <div>
                        <Button onClick={props.onContinue} variant="primary">
                            Done
                        </Button>
                    </div>
                ) : null}
            </HappyAgentSettingsSection>
        );

    return (
        <HappyAgentSettingsSection rows="cards">
            <Card data-happy-desktop-ui="happy-agent-mobile-link">
                <CardContent>
                    <PairingResult
                        detail={
                            step.online
                                ? "Happy Mobile can now reach this computer."
                                : (step.message ??
                                  "Remote control resumes when your computer is online.")
                        }
                        icon="checkmark-circle"
                        title="Mobile app linked"
                        tone="success"
                    >
                        <PairingActions>
                            <Button onClick={props.onContinue} variant="primary">
                                Done
                            </Button>
                        </PairingActions>
                    </PairingResult>
                </CardContent>
            </Card>
        </HappyAgentSettingsSection>
    );
}
