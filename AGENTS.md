<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Eduvive conventions

- This project's Baseline target is Baseline Widely available.
- UI copy is Indonesian. Primary color is red (shadcn tokens in `src/app/globals.css`); no gradients, no sparkle icons, icons from lucide-react only.
- Every free-text column marked `[enc]` in `supabase/migrations` is encrypted with `src/lib/crypto.ts` before it is written and decrypted after it is read. Never write plaintext to those columns.
- `createAdminClient()` (service role) is only for the Auth Admin API and the partner report. Admin pages read data through the `admin_*` SQL functions, never content tables.


## Skill Usage Policy

Skills directory: `.agents/skills/`

Before performing a task:
- Identify relevant skills.
- Read the corresponding SKILL.md files.
- Follow their instructions and workflows.
- Combine multiple skills when necessary.

### UI/UX Rules

UI/UX work MUST use relevant skills from `.agents/skills/`.

Relevant skills include:
- apple-design
- mobile-native
- modern-web-guidance
- pick-ui-library
- learn-taste
- emil-design-eng
- animate
- animation-performance
- animation-vocabulary
- choreograph
- gestures
- improve-animations
- review-animations
- fix-layout-shift
- break-ui
- prototype
- ui-research

These are examples, not an exhaustive list.
Discover and use other relevant skills when appropriate.
