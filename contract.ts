// The subscriptions' quotas as the session's worker serves them to the page, and the person's choice of the one shown.
// Data only: every facet imports it.
import {
	int,
	lit,
	nul,
	num,
	obj,
	oneOf,
	Session,
	SessionId,
	type Static,
	str,
	union,
} from "@earendil-works/pi-roam/v1";
import { quotaPlugin } from "./plugin.ts";

/** One limit window: the percent left, and when it starts over (`""`: not said). */
const Window = union([obj({ left: num(), resets: str() }), nul()]);

/** A subscription's quota: read, not signed in for the session's agents, or not read (yet, or the request failed). */
export const Quota = union([
	obj({ status: lit("ok"), fiveHour: Window, week: Window, at: int() }),
	obj({ status: lit("signedOut") }),
	obj({ status: lit("unavailable") }),
]);
export type Quota = Static<typeof Quota>;

export const Quotas = obj({ claude: Quota, codex: Quota });
export type Quotas = Static<typeof Quotas>;

export const Subscription = oneOf("claude", "codex");
export type Subscription = Static<typeof Subscription>;

/** The quotas of the subscriptions the session's agents use. */
export const SessionQuota = quotaPlugin.remote("session", {
	version: 1,
	params: { session: SessionId },
	hostAddress: ({ session }) => Session({ session }),
	admission: obj({}),
	state: { quotas: Quotas },
	ticks: { read: { gives: ["quotas"] } },
});

/** Which subscription's quota a person sees, on all of their pages. */
export const Shown = quotaPlugin.preference<Subscription>("shown", {
	version: 1,
	schema: Subscription,
	default: "claude",
});
