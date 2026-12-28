// The two subscriptions' usage endpoints (neither a documented public API), read into a `Quota`. A token is sent to its
// own provider only.
import type { Quota, Subscription } from "./contract.ts";

type Read = Extract<Quota, { status: "ok" }>;
type Window = Read["fiveHour"];

const left = (used: number) => Math.min(100, Math.max(0, 100 - used));

type ClaudeLimit = { utilization?: unknown; resets_at?: unknown } | null | undefined;

function claudeWindow(limit: ClaudeLimit): Window {
	if (typeof limit?.utilization !== "number") return null;
	return { left: left(limit.utilization), resets: typeof limit.resets_at === "string" ? limit.resets_at : "" };
}

export function claudeQuota(body: unknown, at: number): Read {
	const answer = (body ?? {}) as { five_hour?: ClaudeLimit; seven_day?: ClaudeLimit };
	return { status: "ok", fiveHour: claudeWindow(answer.five_hour), week: claudeWindow(answer.seven_day), at };
}

type CodexLimit = { used_percent?: unknown; reset_at?: unknown; limit_window_seconds?: unknown } | null | undefined;

/** Codex names its windows by length: up to 6 hours is the 5 hour one, anything longer the weekly one. */
export function codexQuota(body: unknown, at: number): Read {
	const limits = (body as { rate_limit?: { primary_window?: CodexLimit; secondary_window?: CodexLimit } } | null)
		?.rate_limit;
	const quota: Read = { status: "ok", fiveHour: null, week: null, at };
	for (const limit of [limits?.primary_window, limits?.secondary_window]) {
		if (typeof limit?.used_percent !== "number") continue;
		const resets = typeof limit.reset_at === "number" ? new Date(limit.reset_at * 1000).toISOString() : "";
		const window = { left: left(limit.used_percent), resets };
		if (Number(limit.limit_window_seconds ?? 0) <= 21_600) quota.fiveHour = window;
		else quota.week = window;
	}
	return quota;
}

/** The ChatGPT account a Codex access token names, which the endpoint asks for beside the token. */
export function accountOf(token: string): string | undefined {
	try {
		const claims = JSON.parse(Buffer.from(token.split(".")[1] ?? "", "base64url").toString("utf8"));
		const id = claims["https://api.openai.com/auth"]?.chatgpt_account_id;
		return typeof id === "string" ? id : undefined;
	} catch {
		return undefined;
	}
}

async function get(url: string, headers: Record<string, string>): Promise<unknown> {
	const response = await fetch(url, { headers, signal: AbortSignal.timeout(10_000) });
	if (!response.ok) throw new Error(`usage endpoint answered ${response.status}`);
	return response.json();
}

export async function readUsage(subscription: Subscription, token: string): Promise<Read> {
	const authorization = `Bearer ${token}`;
	if (subscription === "claude") {
		const body = await get("https://api.anthropic.com/api/oauth/usage", {
			authorization,
			"anthropic-beta": "oauth-2025-04-20",
		});
		return claudeQuota(body, Date.now());
	}
	const account = accountOf(token);
	const body = await get("https://chatgpt.com/backend-api/wham/usage", {
		authorization,
		accept: "application/json",
		...(account === undefined ? {} : { "chatgpt-account-id": account }),
	});
	return codexQuota(body, Date.now());
}
