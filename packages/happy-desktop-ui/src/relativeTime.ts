/** "just now", "5 minutes ago", "yesterday", from the reference time. */
export function relativeTime(at: number, now: number): string {
    const seconds = Math.round((at - now) / 1000);
    if (Math.abs(seconds) < 60) return "just now";
    const format = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
    const minutes = Math.round(seconds / 60);
    if (Math.abs(minutes) < 60) return format.format(minutes, "minute");
    const hours = Math.round(minutes / 60);
    if (Math.abs(hours) < 24) return format.format(hours, "hour");
    return format.format(Math.round(hours / 24), "day");
}
