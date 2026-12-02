@AGENTS.md

## Scope

- Unless explicitly asked, work ONLY on mobile (`apps/mobile`) and shared packages (game-core, contracts, API). Do NOT modify `apps/web` during audits, critiques or polish passes.

## Environment (Windows)

- This is a Windows machine. Prefer the Edit/Write tools over sed, heredocs or `cat` for file edits, since shell escaping often fails or hangs.
- Before starting dev servers, check and kill orphaned processes on ports 3001 (Next/API) and 8081 (Metro).
- Start the stack with `pnpm dev`. If the mobile app hangs on loading, first check that the API server is running.
- Windows Security or Smart App Control may block Node or unsigned binaries. If a process fails silently, ask me before retrying.

## Definition of done

- After code changes, run typecheck, lint and tests (and `bundle:check` for mobile) before reporting completion.
- Only run Prettier on files you changed, never on the whole repo or on skill folders.
- Commit each completed step of a multi-step plan immediately, so a usage limit can't leave work uncommitted.
- Clearly state when something has NOT been verified on a device or emulator.

## Skills to use

Invoke the matching skill before doing the task yourself:

| Need                                                    | Skill                                                                          |
| ------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Feature spec / PRD                                      | `product-management:write-spec`                                                |
| Product idea or strategy brainstorm                     | `product-management:product-brainstorming`                                     |
| Roadmap, sprint planning, stakeholder update            | `product-management:roadmap-update` / `sprint-planning` / `stakeholder-update` |
| Competitor analysis                                     | `product-management:competitive-brief`                                         |
| Mobile UI design, redesign, critique, polish, animation | `impeccable` (mobile only, Pixel Art identity of ADR 0027)                     |
| Accessibility check of a screen                         | `design:accessibility-review`                                                  |
| In-game text, labels, error messages                    | `design:ux-copy`                                                               |
| Bug review of a diff or branch                          | `code-review`                                                                  |
| Security review (auth, API, input validation)           | `security-audit`                                                               |
| Sprites and pixel art assets                            | PixelLab MCP tools (rules below)                                               |

- Brainstorms and specs must respect the launch strategy § 6 rules (no new game systems before the beta decision, never sell power).
- If several skills overlap, use the one in this table.

## Assets — PixelLab sprites

- PixelLab runs one job at a time, so queue generations sequentially.
- New stage-2 sprites must match the stage-1 palette and silhouette. Review each one before integrating it.
- Sprites live in `apps/mobile/assets/creatures/` (catalogue: 89 forms, ADR 0009). After integrating sprites, run `pnpm --filter @runmon/mobile sprites`, then the checks, and report the new count of illustrated creatures out of 89.
