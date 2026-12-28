// The plugin's texts people read: English only.
import { quotaPlugin } from "./plugin.ts";

const left = (value: number | null) => (value === null ? "n/a" : `${value}% left`);

export const messages = quotaPlugin.messages({
	en: {
		choose: "Quota: choose Claude or Codex",
		quota: (name: string, fiveHour: number | null, week: number | null) =>
			`${name} · 5h ${left(fiveHour)} · Week ${left(week)}`,
		signedOut: (name: string) => `${name} · not signed in`,
		unavailable: (name: string) => `${name} · quota unavailable`,
		hint: (fiveHour: string, week: string, at: string) =>
			`5h resets ${fiveHour}. Week resets ${week}. Read at ${at}.`,
	},
});
