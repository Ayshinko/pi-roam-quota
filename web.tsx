// The quota in the row below the session composer, and the command that chooses whose it is.
import { defineFacet, type SessionId, Translations } from "@earendil-works/pi-roam/v1";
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
	fontSize: "12px",
	whiteSpace: "nowrap",
} as const;

const TEXT = { opacity: 0.65 } as const;

const NAMES: Record<Subscription, string> = { claude: "Claude", codex: "Codex" };

function Footer({ where }: ComposerButtonProps) {
	useCommand(ChooseSubscription, () => ({ page: <ChoicePage /> }));
	return where.session === undefined ? null : <Figure session={where.session} />;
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
