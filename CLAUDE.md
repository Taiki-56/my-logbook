# MyLogbook: Project Rules for Claude

These rules apply to every implementation and every review in this repository.

## Coding and documentation rules

The full coding standards live in a single source of truth that GitHub Copilot also reads.
Follow all of them (comment language, TSDoc scope, Better Comments syntax, Next.js and TypeScript standards, refactoring rules):

@.github/copilot-instructions.md

## Architecture

- `actions/`: Server Actions. Thin entry points called from the frontend.
- `services/`: Business logic (DB operations, external API calls).
- `schemas/`: Zod validation schemas.
- `prompts/`: Gemini AI prompts.
- `messages/`: next-intl JSON files. Every key must exist in all four locales: `ja`, `en`, `fr`, `es`.
- `components/`: Presentation layer (`admin`, `public`, `ui`, `common`, `emails`).

## Communication

- Explain things to the user in Japanese.
- Code comments, docstrings, and commit messages are written in English.
- GitHub issues and pull requests (titles, bodies, comments) are written in English.

## Commits, branches, and PRs

- Use Conventional Commits (`feat:`, `fix:`, `chore:`, `docs:`, ...).
- Split commits per implementation unit so each one is easy to review. Do not squash everything into one commit.
- Branch names look like `feat/...`, `fix/...`, `chore/...`.
- Branch flow: create every work branch from the latest `dev`, and open its PR against `dev`. Never branch from or merge a work branch directly into `main`.
- `main` is production. Merge `dev` into `main` only when a release is ready and the user asks for it.
- `dev` is the GitHub default branch, so `Closes #<issue>` takes effect when the PR is merged into `dev`.
- PR descriptions include `Closes #<issue>`. List any new environment variables and how to register them on Vercel.

## Safety rules

- NEVER commit `.env` or any file containing secrets. `.env.example` is the only env file that may be committed.
- NEVER run `pnpm build` while `pnpm dev` is running. Both write to `.next` and corrupt the dev server. Stop dev first.
- `pnpm prisma db seed` deletes ALL data (posts, tags, users). Never run it without explicit confirmation.
- `ADMIN_EMAIL` is only the admin login used by the seed script. Contact form notifications go to `CONTACT_TO_EMAIL`.
- Only stop processes you started yourself.

## Verification commands

CI only runs `prisma validate`, `tsc --noEmit`, and `lint`. It does NOT run a build or tests, so run the build locally.

```bash
pnpm lint
pnpm exec tsc --noEmit
pnpm build   # only when no dev server is running
```

## Review

Use the `/my-review` skill (`.claude/skills/my-review/SKILL.md`) to review changes against these rules.
