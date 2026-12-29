// The quotas on a session's worker: it takes each access token from the subscription the agents hold (refreshed by
// Pi Roam itself, never read from a file or stored here), asks its provider for the usage every few minutes, and serves
// the percentages to the session's pages.
import { BACKGROUND_CONTEXT, contribute, defineFacet, reportError } from "@earendil-works/pi-roam/v1";
import { ModelProvider } from "@earendil-works/pi-roam/v1/providers";
import { admitBySessionAccess } from "@earendil-works/pi-roam/v1/worker";
import { type InterfaceHeld, thingHarness } from "@earendil-works/pi-roam/v1/worker/harness";
import { type Quota, type Quotas, SessionQuota, type Subscription } from "./contract.ts";
import { quotaPlugin } from "./plugin.ts";
import { readUsage } from "./usage.ts";

const EVERY = 5 * 60_000;

/** Each subscription's provider type among Pi Roam's model providers. */
const PROVIDER: Record<Subscription, string> = { claude: "anthropic", codex: "openai-codex" };
const SUBSCRIPTIONS = Object.keys(PROVIDER) as Subscription[];

const NONE: Quotas = { claude: { status: "signedOut" }, codex: { status: "signedOut" } };

const Latest = quotaPlugin.registry<Quotas, Quotas>("latest", { version: 1 });

export default defineFacet((host) => {
	// Pages showing the quota now: with none, no provider is asked, or every session would and they'd refuse (429).
	let pages = 0;
	let opened = () => {};
	host.serve(Latest, { compose: (table) => table[0]?.value ?? NONE });
	host.serve(
		SessionQuota,
		(_params, _principal, _admitted, self) => {
			const latest = self.registry(Latest);
			self.open(
				async () => {
					pages += 1;
					opened();
				},
				() => {
					pages -= 1;
				},
			);
			return { quotas: () => self.derive([latest], ([value]) => value) };
		},
		{ admit: admitBySessionAccess(SessionQuota) },
	);
	contribute(host, quotaPlugin.id("poll"), (object) => {
		const latest = object.writable<Quotas>(NONE);
		object.contribute(Latest, latest);
		const held: Partial<Record<Subscription, InterfaceHeld<typeof ModelProvider>>> = {};
		let shown: Quotas = NONE;
		const asked: Partial<Record<Subscription, number>> = {};

		const show = (subscription: Subscription, quota: Quota) => {
			shown = { ...shown, [subscription]: quota };
			latest.set(shown);
		};

		const refresh = async (subscription: Subscription) => {
			const provider = held[subscription];
			const authorize = provider?.ref.authorize;
			if (authorize === undefined || pages === 0) return;
			if (Date.now() - (asked[subscription] ?? 0) < EVERY) return;
			asked[subscription] = Date.now();
			try {
				const { auth } = await authorize({}, BACKGROUND_CONTEXT);
				if (auth.apiKey === undefined) throw new Error("the sign-in gave no access token");
				const quota = await readUsage(subscription, auth.apiKey);
				if (held[subscription]?.thing === provider?.thing) show(subscription, quota);
			} catch (error) {
				// Figures read before stay; their time says how old they are.
				if (shown[subscription].status !== "ok") show(subscription, { status: "unavailable" });
				reportError(`quota: ${subscription}`, error);
			}
		};

		thingHarness(object, ModelProvider, (things) => {
			for (const subscription of SUBSCRIPTIONS) {
				const found = things.findLast((each) => {
					const info = each.ref.info.value;
					return (
						info.providerType === PROVIDER[subscription] &&
						info.method === "oauth" &&
						each.ref.authorize !== undefined
					);
				});
				const changed = found?.thing !== held[subscription]?.thing;
				held[subscription] = found;
				if (!changed) continue;
				delete asked[subscription];
				show(subscription, { status: found === undefined ? "signedOut" : "unavailable" });
				if (found !== undefined) void refresh(subscription);
			}
			return {};
		});
		const refreshAll = () => void Promise.all(SUBSCRIPTIONS.map(refresh));
		opened = refreshAll;
		// Looks more often than it asks: `refresh` keeps the pace.
		object.open(
			async () => setInterval(refreshAll, 30_000),
			(timer) => clearInterval(timer),
		);
	});
});
