# Quota

Your Claude or Codex subscription quota, 5 hour and weekly, in the row below Pi Roam's session composer.

`[Claude mark] 5h 96% · W 43%` (percent left)

Only chats whose model runs on Anthropic or OpenAI Codex show it.

## Install

```sh
pi-roam plugin install git:github.com/Ayshinko/pi-roam-quota
```

## Choose Claude or Codex

Open the command menu (Ctrl+K, Cmd+K on macOS) in a session, run **Quota: choose Claude or Codex** and pick one. The
choice is yours and applies on all of your pages; Claude is the default.

## Where the figures come from

The session's agents' subscription sign-in in Pi Roam (Claude Pro/Max, or OpenAI Codex with ChatGPT Plus/Pro); without
one the row says "not signed in". While a page shows the quota, the session's worker asks the provider every 5 minutes
(`api.anthropic.com/api/oauth/usage`, `chatgpt.com/backend-api/wham/usage`). The access token is sent to its own
provider only and never stored by the plugin. Neither endpoint is a documented public API; both may change. Everyone who
can read the session sees the percentages.

MIT
