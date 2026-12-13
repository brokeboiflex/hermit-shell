import { partitionComponentProps } from "./componentProps";
import { type CSSProperties, type ReactNode } from "react";
import { XIcon } from "lucide-react";
import { Alert, AlertAction, AlertDescription, AlertTitle } from "./components/ui/alert";
import { Button } from "./components/ui/button";
import { Icon, type IconName } from "./Icon";
export type BannerTone = "info" | "success" | "warning" | "danger" | "neutral";
export type BannerAction = {
    label: string;
    onClick: () => void;
};
export type BannerProps = {
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
    tone: BannerTone;
    title?: string;
    children: ReactNode;
    icon?: IconName;
    action?: BannerAction;
    onDismiss?: () => void;
};
/**
 * C-023 Banner — an inline alert: shadcn's Alert, used as its docs use it. The
 * leading glyph, title, and message are Alert's own icon, AlertTitle, and
 * AlertDescription; the action and the dismiss control sit in AlertAction.
 *
 * Alert has two variants, so `danger` is `destructive` and every other tone is
 * `default`. The tone still decides the role: danger interrupts assistive
 * tech, the softer tones announce politely. That `role="status"` is a
 * deliberate, behaviour-only exception to the stock Alert's `role="alert"`; it
 * changes what a screen reader announces, not how anything looks.
 */
export function Banner(props: BannerProps) {
    const [local] = partitionComponentProps(props, [
        "className",
        "data-testid",
        "style",
        "tone",
        "title",
        "children",
        "icon",
        "action",
        "onDismiss",
    ]);
    return (
        <Alert
            className={local.className}
            data-happy-desktop-ui="banner"
            data-testid={local["data-testid"]}
            data-tone={local.tone}
            role={local.tone === "danger" ? "alert" : "status"}
            style={local.style}
            variant={local.tone === "danger" ? "destructive" : "default"}
        >
            {local.icon ? <Icon name={local.icon} /> : null}
            {local.title ? (
                <AlertTitle data-happy-desktop-ui="banner-title">{local.title}</AlertTitle>
            ) : null}
            <AlertDescription data-happy-desktop-ui="banner-message">
                {local.children}
            </AlertDescription>
            {local.action || local.onDismiss ? (
                <AlertAction data-happy-desktop-ui="banner-actions">
                    {/* AlertAction places one control; two sit side by side. */}
                    <div className="flex items-center gap-1">
                        {local.action
                            ? ((action) => (
                                  <Button
                                      data-happy-desktop-ui="banner-action"
                                      onClick={() => action.onClick()}
                                      size="xs"
                                      type="button"
                                      variant="outline"
                                  >
                                      {action.label}
                                  </Button>
                              ))(local.action)
                            : null}
                        {local.onDismiss ? (
                            <Button
                                aria-label="Dismiss"
                                data-happy-desktop-ui="banner-dismiss"
                                onClick={() => local.onDismiss?.()}
                                size="icon-xs"
                                type="button"
                                variant="ghost"
                            >
                                <XIcon />
                            </Button>
                        ) : null}
                    </div>
                </AlertAction>
            ) : null}
        </Alert>
    );
}
