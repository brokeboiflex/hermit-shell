import { CircleCheckIcon, TriangleAlertIcon } from "lucide-react";
import type { BadgeVariant } from "../../Badge";
import { Badge } from "../../components/ui/badge";
import { Spinner } from "../../components/ui/spinner";

export type HappyAgentSettingsStatusProps = {
    label: string;
    variant?: BadgeVariant;
};

/** Happy's status variants on the stock Badge variants. */
const STOCK_VARIANT = {
    neutral: "outline",
    outline: "outline",
    accent: "default",
    success: "secondary",
    info: "secondary",
    warning: "outline",
    danger: "destructive",
} as const;

/**
 * A settings row's state: a stock shadcn Badge. A good state carries a check,
 * one in progress the stock spinner (badge docs, "Spinner"), and a warning a
 * triangle, so the state reads without colour.
 */
export function HappyAgentSettingsStatus(props: HappyAgentSettingsStatusProps) {
    const variant = props.variant ?? "neutral";
    return (
        <Badge
            data-happy-desktop-ui="happy-agent-settings-status"
            data-status={variant}
            variant={STOCK_VARIANT[variant]}
        >
            {variant === "success" ? (
                <CircleCheckIcon data-icon="inline-start" />
            ) : variant === "info" ? (
                <Spinner data-icon="inline-start" />
            ) : variant === "warning" ? (
                <TriangleAlertIcon data-icon="inline-start" />
            ) : null}
            {props.label}
        </Badge>
    );
}
