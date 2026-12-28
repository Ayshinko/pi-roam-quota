import assert from "node:assert/strict";
import { test } from "node:test";
import { accountOf, claudeQuota, codexQuota } from "../usage.ts";

test("reads Claude's answer", () => {
	const quota = claudeQuota({ five_hour: { utilization: 4, resets_at: "x" }, seven_day: null }, 7);
	assert.deepEqual(quota, { status: "ok", fiveHour: { left: 96, resets: "x" }, week: null, at: 7 });
});

test("tells Codex's windows apart by their length", () => {
	const quota = codexQuota(
		{
			rate_limit: {
				primary_window: { used_percent: 30, limit_window_seconds: 604_800, reset_at: 0 },
				secondary_window: { used_percent: 10, limit_window_seconds: 18_000 },
			},
		},
		7,
	);
	assert.equal(quota.fiveHour?.left, 90);
	assert.equal(quota.week?.left, 70);
});

test("reads the account a Codex token names", () => {
	const claims = { "https://api.openai.com/auth": { chatgpt_account_id: "acc" } };
	const token = `x.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.y`;
	assert.equal(accountOf(token), "acc");
	assert.equal(accountOf("nonsense"), undefined);
});
