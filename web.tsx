// The quota in the row below the session composer, and the command that chooses whose it is.
import { defineFacet, type SessionId, Translations } from "@earendil-works/pi-roam/v1";
import type { ConversationKey } from "@earendil-works/pi-roam/v1/harness";
import { ConversationChoice } from "@earendil-works/pi-roam/v1/sessions";
import {
	CheckIcon,
	type Command,
	command,
	useAction,
	useCommand,
	useHeld,
	useMessages,
	VisibilityIcon,
} from "@earendil-works/pi-roam/v1/web";
import { CommandGroup, CommandItem } from "@earendil-works/pi-roam/v1/web/commands";
import { usePreference } from "@earendil-works/pi-roam/v1/web/preferences";
import { useSessionModels } from "@earendil-works/pi-roam/v1/web/providers";
import { type ComposerButtonProps, composerPart } from "@earendil-works/pi-roam/v1/web/transcript";
import { SessionQuota, Shown, type Subscription } from "./contract.ts";
import { Mark } from "./marks.tsx";
import { messages } from "./messages.ts";
import { quotaPlugin } from "./plugin.ts";

const ChooseSubscription: Command = {
	id: quotaPlugin.id("choose"),
	title: messages.message("choose"),
	icon: VisibilityIcon,
};

export default defineFacet((_host, self) => {
	command(self, ChooseSubscription);
	composerPart(self, { slot: "footer", part: quotaPlugin.id("quota"), component: Footer });
	self.contribute(Translations, messages.translations);
});

const STYLE = {
	display: "inline-flex",
	alignItems: "center",
	gap: "0.4em",
	// The padding the row's own controls have, so a narrow row keeps the figures apart.
	paddingInlineStart: "var(--semantic-dimension-space-control-padding-inline-small)",
	fontSize: "12px",
	whiteSpace: "nowrap",
} as const;

/** The text, not the mark before it, sets the baseline the row aligns to. */
const TEXT = { opacity: 0.65, alignSelf: "baseline" } as const;

const NAMES: Record<Subscription, string> = { claude: "Claude", codex: "Codex" };

function Footer({ where }: ComposerButtonProps) {
	useCommand(ChooseSubscription, () => ({ page: <ChoicePage /> }));
	const { session, conversation } = where;
	return session === undefined || conversation === undefined ? null : (
		<OnSubscription session={session} conversation={conversation} />
	);
}

/** The names Pi Roam gives the providers whose subscriptions have a quota. */
const PROVIDERS = /^Anthropic\b|Codex/;

/** The figure, only in a chat whose model runs on Claude or Codex: elsewhere it would say nothing about the chat. */
function OnSubscription({ session, conversation }: { session: SessionId; conversation: ConversationKey }) {
	const choice = useHeld(ConversationChoice, { session, conversation }, ["model"]);
	const models = useSessionModels(session, "own");
	if (choice.kind !== "ready" || models.kind !== "ready") return null;
	const provider = choice.held.data.model?.provider;
	const row = models.rows.find((each) => each.provider === provider);
	return row !== undefined && PROVIDERS.test(row.providerName) ? <Figure session={session} /> : null;
}

function ChoicePage() {
	const [shown, set] = usePreference(Shown);
	const action = useAction();
	return (
		<CommandGroup title={messages.message("choose")}>
			{(Object.keys(NAMES) as Subscription[]).map((each) => (
				<CommandItem
					icon={each === shown ? CheckIcon : undefined}
					key={each}
					onPick={() => action.run((ctx) => set(each, ctx))}
					title={NAMES[each]}
				/>
			))}
		</CommandGroup>
	);
}

const resetsAt = (when: string) => (when === "" ? "unknown" : new Date(when).toLocaleString("en"));

function Figure({ session }: { session: SessionId }) {
	const { t } = useMessages(messages);
	const [subscription] = usePreference(Shown);
	const hold = useHeld(SessionQuota, { session }, ["quotas"]);
	if (hold.kind !== "ready") return null;
	const quota = hold.held.data.quotas[subscription];
	const name = NAMES[subscription];
	if (quota.status !== "ok") {
		return (
			<span data-quota style={STYLE} title={name}>
				<Mark of={subscription} />
				<span style={TEXT}>{t(quota.status)}</span>
			</span>
		);
	}
	const { fiveHour, week, at } = quota;
	const hint = t(
		"hint",
		name,
		resetsAt(fiveHour?.resets ?? ""),
		resetsAt(week?.resets ?? ""),
		new Date(at).toLocaleTimeString("en"),
	);
	return (
		<span data-quota style={STYLE} title={hint}>
			<Mark of={subscription} />
			<span style={TEXT}>
				{t(
					"quota",
					fiveHour === null ? null : Math.round(fiveHour.left),
					week === null ? null : Math.round(week.left),
				)}
			</span>
		</span>
	);
}
