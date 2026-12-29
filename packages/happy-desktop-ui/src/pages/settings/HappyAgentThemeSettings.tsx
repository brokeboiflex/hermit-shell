import { MonitorIcon, MoonIcon, SunIcon, type LucideIcon } from "lucide-react";
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "../../components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "../../components/ui/toggle-group";
import { FormRow } from "../../FormRow";
import { THEME_PALETTE_OPTIONS, type ThemeMode, type ThemePalette } from "../../themes";

export type HappyAgentThemeSettingsProps = {
    /** The window's mode, as the ThemeProvider has it. */
    mode: ThemeMode;
    /** The window's colour palette, as the ThemeProvider has it. */
    palette: ThemePalette;
    /** Active custom theme name, when one overrides the stock palette. */
    customThemeName?: string;
    onModeChange: (mode: ThemeMode) => void;
    onPaletteChange: (palette: ThemePalette) => void;
};

/** The modes in the order shadcn's mode toggle lists them, each with its lucide glyph. */
const MODES: readonly {
    readonly value: ThemeMode;
    readonly label: string;
    readonly icon: LucideIcon;
}[] = [
    { value: "light", label: "Light", icon: SunIcon },
    { value: "dark", label: "Dark", icon: MoonIcon },
    { value: "system", label: "System", icon: MonitorIcon },
];

/**
 * The two theme rows of Settings > General > Appearance: the mode (light, dark,
 * or following the system) as a stock ToggleGroup with an icon and a label per
 * item, as in shadcn's toggle-group example, and the colour palette as a stock
 * Select, as in its select example. Both are what shadcn-theme-provider's
 * `useTheme()` holds; the app passes them in.
 */
export function HappyAgentThemeSettings(props: HappyAgentThemeSettingsProps) {
    const customValue = "__custom__";
    const items = props.customThemeName
        ? [...THEME_PALETTE_OPTIONS, { value: customValue, label: props.customThemeName }]
        : THEME_PALETTE_OPTIONS;
    const selected = props.customThemeName ? customValue : props.palette;
    return (
        <>
            <FormRow
                control={
                    <ToggleGroup
                        aria-label="Mode"
                        onValueChange={(next) => {
                            // Pressing the chosen mode again would clear the
                            // choice; a mode is always chosen.
                            const mode = MODES.find((option) => option.value === next[0]);
                            if (mode && mode.value !== props.mode) props.onModeChange(mode.value);
                        }}
                        size="sm"
                        value={[props.mode]}
                    >
                        {MODES.map((option) => (
                            <ToggleGroupItem key={option.value} value={option.value}>
                                <option.icon />
                                {option.label}
                            </ToggleGroupItem>
                        ))}
                    </ToggleGroup>
                }
                label="Mode"
            />
            <FormRow
                control={
                    <Select
                        items={items}
                        onValueChange={(next) => {
                            if (next !== null && next !== selected && next !== customValue)
                                props.onPaletteChange(next as ThemePalette);
                        }}
                        value={selected}
                    >
                        <SelectTrigger id="happy-agent-settings-theme">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectGroup>
                                {THEME_PALETTE_OPTIONS.map((option) => (
                                    <SelectItem key={option.value} value={option.value}>
                                        {option.label}
                                    </SelectItem>
                                ))}
                            </SelectGroup>
                        </SelectContent>
                    </Select>
                }
                htmlFor="happy-agent-settings-theme"
                label="Theme"
            />
        </>
    );
}
