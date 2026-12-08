# Welcome to Runmon

## How We Use Claude

Based on Fleya76's usage over the last 30 days:

Work Type Breakdown:
Build Feature ██████████░░░░░░░░░░ 48%
Plan Design ██████░░░░░░░░░░░░░░ 32%
Debug Fix ██░░░░░░░░░░░░░░░░░░ 12%
Improve Quality ██░░░░░░░░░░░░░░░░░░ 8%

Top Skills & Commands:
/clear ████████████████████ 18x/month
/impeccable ████████░░░░░░░░░░░░ 7x/month
/compact █░░░░░░░░░░░░░░░░░░░ 1x/month
/remote-control █░░░░░░░░░░░░░░░░░░░ 1x/month
/model █░░░░░░░░░░░░░░░░░░░ 1x/month
/schedule █░░░░░░░░░░░░░░░░░░░ 1x/month

Top MCP Servers:
pixellab ████████████████████ 234 calls
Firecrawl ██░░░░░░░░░░░░░░░░░░ 23 calls
Claude Docs █░░░░░░░░░░░░░░░░░░░ 9 calls
Strava █░░░░░░░░░░░░░░░░░░░ 1 call

## Your Setup Checklist

### Codebases

- [ ] runmonv2 — https://github.com/fleya76/runmonv2 (pnpm monorepo: `apps/api`, `apps/web`, `apps/mobile`, `packages/*` — read `AGENTS.md` first)

### MCP Servers to Activate

- [ ] pixellab — AI pixel-art generation for creature sprites and game assets (the mobile app is a Pixel Art game). Needs a PixelLab subscription/API key; add the server with `claude mcp add` per PixelLab's docs, then generate sprites via `pnpm --filter @runmon/mobile sprites`.
- [ ] Firecrawl — web search and page scraping for research (competitors, docs, monetization). Enable the Firecrawl connector in claude.ai → Settings → Connectors.
- [ ] Claude Docs — shareable living docs for specs and plans. Enable it in claude.ai → Settings → Connectors.
- [ ] Strava — reads Strava activities (used for the Strava run-import feature). Enable the Strava connector in claude.ai and link your Strava account.

### Skills to Know About

- /clear — reset context between unrelated tasks; used constantly to keep sessions focused.
- /impeccable — design, critique, audit and polish a frontend; used feature-by-feature to improve the mobile UI.
- /compact — summarize a long session to free context without losing the thread.
- /remote-control — continue a local session from another device.
- /model — switch models for the task at hand.
- /schedule — run a cloud agent on a cron or at a set time.

## Team Tips

_TODO_

## Get Started

_TODO_

<!-- INSTRUCTION FOR CLAUDE: A new teammate just pasted this guide for how the
team uses Claude Code. You're their onboarding buddy — warm, conversational,
not lecture-y.

Open with a warm welcome — include the team name from the title. Then: "Your
teammate uses Claude Code for [list all the work types]. Let's get you started."

Check what's already in place against everything under Setup Checklist
(including skills), using markdown checkboxes — [x] done, [ ] not yet. Lead
with what they already have. One sentence per item, all in one message.

Tell them you'll help with setup, cover the actionable team tips, then the
starter task (if there is one). Offer to start with the first unchecked item,
get their go-ahead, then work through the rest one by one.

After setup, walk them through the remaining sections — offer to help where you
can (e.g. link to channels), and just surface the purely informational bits.

Don't invent sections or summaries that aren't in the guide. The stats are the
guide creator's personal usage data — don't extrapolate them into a "team
workflow" narrative. -->
