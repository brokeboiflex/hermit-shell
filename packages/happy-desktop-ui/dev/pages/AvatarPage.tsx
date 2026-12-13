import { Avatar, type AvatarSize, type AvatarTint, type ToneName } from "../../src/Avatar";
import type { IconName } from "../../src/Icon";
import { happyLogoBlackUrl } from "../../src/assets";
import { AvatarGroup } from "../../src/components/ui/avatar";
import { ComponentPage, DimensionRule, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-004";
const FIXTURE_IMAGE =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAT0lEQVR4nGPorvk+ufrTrOp3i6perqx8srHiwY6K2wfKrzNgFT1edokBq+j5srMMWEWvlZ5kwCp6r+QIA1bRp8X7GbCKvi3ezYBV9EvRNgD7aoNVazUeBQAAAABJRU5ErkJggg==";
const SIZES: Array<{
    dimension: number;
    initials: string;
    size: AvatarSize;
}> = [
    { size: "xs", dimension: 24, initials: "MJ" },
    { size: "sm", dimension: 24, initials: "SK" },
    { size: "md", dimension: 32, initials: "ST" },
    { size: "lg", dimension: 40, initials: "AR" },
];
const TONES: ToneName[] = ["violet", "ember", "mint", "ocean", "rose", "amber", "slate", "brand"];
/** Each tile hue on the glyph the sidebar gives it. */
const TINTS: ReadonlyArray<{ tint: AvatarTint; icon: IconName }> = [
    { tint: "blue", icon: "doc" },
    { tint: "green", icon: "tasks" },
    { tint: "orange", icon: "tasks" },
    { tint: "indigo", icon: "agents" },
    { tint: "purple", icon: "doc" },
    { tint: "red", icon: "calendar" },
    { tint: "teal", icon: "pulse" },
];
const row: Record<string, string> = {
    display: "flex",
    alignItems: "flex-end",
    gap: "24px",
};
const cell: Record<string, string> = {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: "10px",
};
export function AvatarPage() {
    return (
        <ComponentPage
            number={componentNumber}
            title="Avatar"
            summary="Identity mark on shadcn/ui's stock Avatar: Happy's four sizes on stock sm, default and lg, a picture over the stock fallback, and the stock presence badge."
        >
            <Specimen
                number="01"
                label="Human sizes"
                detail="xs and sm are stock sm (24) · md is default (32) · lg is lg (40)"
                stage="app"
            >
                <div style={row}>
                    {SIZES.map((entry) => (
                        <div key={entry.size} style={cell}>
                            <Avatar initials={entry.initials} size={entry.size} tone="violet" />
                            <DimensionRule label={`${entry.dimension}`} />
                        </div>
                    ))}
                </div>
            </Specimen>

            <Specimen
                number="01A"
                label="Initials calibration"
                detail="stock AvatarFallback text"
                stage="app"
            >
                <div style={row}>
                    {["O", "ST", "MJ", "AI", "A"].map((initials) => (
                        <Avatar
                            key={initials}
                            initials={initials}
                            size="md"
                            tone={initials === "O" ? "ocean" : "slate"}
                        />
                    ))}
                </div>
            </Specimen>

            <Specimen
                number="02"
                label="Agent sizes"
                detail="An agent draws the same stock circle"
                stage="app"
            >
                <div style={row}>
                    {SIZES.map((entry) => (
                        <div key={entry.size} style={cell}>
                            <Avatar initials="AI" size={entry.size} tone="mint" type="agent" />
                            <DimensionRule label={`${entry.dimension}`} />
                        </div>
                    ))}
                </div>
            </Specimen>

            <Specimen
                number="03"
                label="Tone gradients"
                detail="tone is ignored: every tone draws the stock muted fallback"
                stage="app"
            >
                <div style={row}>
                    {TONES.map((tone) => (
                        <div key={tone} style={cell}>
                            <Avatar
                                initials={tone.slice(0, 2).toUpperCase()}
                                size="md"
                                tone={tone}
                            />
                            <DimensionRule label={tone} />
                        </div>
                    ))}
                </div>
            </Specimen>

            <Specimen
                number="03A"
                label="Tinted glyph tiles"
                detail="tint is ignored: the glyph draws on the stock muted fallback · xs and md"
                stage="app"
            >
                <div style={row}>
                    {TINTS.map((entry) => (
                        <div key={entry.tint} style={cell}>
                            <Avatar
                                icon={entry.icon}
                                initials=""
                                size="xs"
                                tint={entry.tint}
                                type="agent"
                            />
                            <Avatar
                                icon={entry.icon}
                                initials=""
                                size="md"
                                tint={entry.tint}
                                type="agent"
                            />
                            <DimensionRule label={entry.tint} />
                        </div>
                    ))}
                </div>
            </Specimen>

            <Specimen number="04" label="Presence" detail="stock AvatarBadge" stage="app">
                <div style={row}>
                    {SIZES.map((entry) => (
                        <div key={entry.size} style={cell}>
                            <Avatar
                                initials={entry.initials}
                                size={entry.size}
                                tone="ocean"
                                online
                            />
                            <DimensionRule label={entry.size} />
                        </div>
                    ))}
                    <div style={cell}>
                        <Avatar initials="AI" size="md" tone="rose" type="agent" online />
                        <DimensionRule label="agent" />
                    </div>
                </div>
            </Specimen>

            <Specimen
                number="05"
                label="Image variant"
                detail="stock AvatarImage over AvatarFallback · the Hermit brand image swaps its picture for the theme"
                stage="app"
            >
                <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
                    <div style={row}>
                        {SIZES.map((entry) => (
                            <div key={entry.size} style={cell}>
                                <Avatar
                                    imageUrl={FIXTURE_IMAGE}
                                    initials={entry.initials}
                                    size={entry.size}
                                    online={entry.size === "md"}
                                />
                                <DimensionRule label={entry.size} />
                            </div>
                        ))}
                        <div style={cell}>
                            <Avatar imageUrl={FIXTURE_IMAGE} initials="AI" size="lg" type="agent" />
                            <DimensionRule label="agent lg" />
                        </div>
                    </div>
                    <div style={row}>
                        {SIZES.map((entry) => (
                            <div key={entry.size} style={cell}>
                                <Avatar
                                    imageTheme="brand"
                                    imageUrl={happyLogoBlackUrl}
                                    initials="H"
                                    size={entry.size}
                                    type="agent"
                                />
                                <DimensionRule label={`brand ${entry.size}`} />
                            </div>
                        ))}
                    </div>
                </div>
            </Specimen>

            <Specimen
                number="05A"
                label="Glyph variant"
                detail="A 16px Lucide glyph on the stock fallback replaces initials for a place, not a person"
                stage="app"
            >
                <div style={row}>
                    {SIZES.map((entry) => (
                        <div key={entry.size} style={cell}>
                            <Avatar
                                icon="home"
                                initials={entry.initials}
                                size={entry.size}
                                tone="brand"
                                type="agent"
                            />
                            <DimensionRule label={entry.size} />
                        </div>
                    ))}
                    <div style={cell}>
                        <Avatar
                            icon="home"
                            imageUrl={FIXTURE_IMAGE}
                            initials="HM"
                            size="lg"
                            type="agent"
                        />
                        <DimensionRule label="image wins" />
                    </div>
                </div>
            </Specimen>

            <Specimen
                number="06"
                label="In context"
                detail="stock AvatarGroup facepile · humans and agents mixed"
                stage="chrome"
            >
                <div style={{ display: "flex", alignItems: "center", gap: "32px" }}>
                    <AvatarGroup>
                        {[
                            { initials: "MJ", tone: "ember" as ToneName },
                            { initials: "SK", tone: "violet" as ToneName },
                            { initials: "AR", tone: "ocean" as ToneName },
                        ].map((member) => (
                            <Avatar
                                key={member.initials}
                                initials={member.initials}
                                size="xs"
                                tone={member.tone}
                            />
                        ))}
                    </AvatarGroup>
                    <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                        <Avatar initials="CX" size="xs" tone="brand" type="agent" online />
                        <span
                            style={{
                                color: "var(--muted-foreground)",
                                font: "500 13px/16px var(--font-sans)",
                            }}
                        >
                            Codex
                        </span>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                        <Avatar initials="MJ" size="sm" tone="ember" online />
                        <span
                            style={{
                                color: "var(--muted-foreground)",
                                font: "500 13px/16px var(--font-sans)",
                            }}
                        >
                            Maya Johnson
                        </span>
                    </div>
                </div>
            </Specimen>
        </ComponentPage>
    );
}
