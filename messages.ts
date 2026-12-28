// The plugin's texts people read: English only.
import { quotaPlugin } from "./plugin.ts";

const left = (value: number | null) => (value === null ? "n/a" : `${value}%`);

export const messages = quotaPlugin.messages({
	en: {
		choose: "Quota: choose Claude or Codex",
		quota: (fiveHour: number | null, week: number | null) => `5h ${left(fiveHour)} · W ${left(week)}`,
		signedOut: "not signed in",
		unavailable: "n/a",
		hint: (name: string, fiveHour: string, week: string, at: string) =>
			`${name}, percent left. 5h resets ${fiveHour}. Week resets ${week}. Read at ${at}.`,
	},
});
