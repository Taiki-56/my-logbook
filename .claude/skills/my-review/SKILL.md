---
name: my-review
description: Review the current branch against this project's own rules (CLAUDE.md and .github/copilot-instructions.md). Mechanical rule violations are fixed automatically and reported; judgment calls are reported only. Also summarizes each commit and file. Use when the user asks for /my-review or a project-specific review.
---

# my-review: Project-specific code review

Intended timing: run this AFTER the work is committed and BEFORE opening the PR.
The branch normally has several commits already, so any fix you make shows up as an uncommitted change on top of them.

Review the changes on the current branch against this project's rules.
Write the whole report in Japanese. Keep code comments you add in English.

## 0. Preparation

1. Read `CLAUDE.md` and `.github/copilot-instructions.md`. Those are the rules to enforce.
2. Determine the scope:
   - Commits: `git log --oneline main..HEAD`
   - Changed files: `git diff --stat main...HEAD` plus uncommitted changes from `git status --short`
3. Check whether a dev server is running (`ps aux | grep "next dev"`). If it is, do NOT run `pnpm build`; say so in the report.

## 1. Review viewpoints

Check each of these against the changed files.

**A. Project rules**
1. Layering: Zod schemas in `schemas/`, DB and external API logic in `services/`, `actions/` kept thin.
2. Comments: English only; TSDoc (`/** */`) only for the file header and the main exported function, `//` elsewhere; Better Comments prefixes (`// *`, `// !`, `// ?`, `// TODO:`); no prefixes inside JSX `{/* */}`; TSDoc placed one blank line below `"use client"` / `"use server"`.
3. Existing logic removed without reason; unused imports; leftover `console.log`.

**B. i18n**
4. Every translation key exists in `ja`, `en`, `fr`, `es`; no hardcoded user-facing strings.
5. Punctuation and typography per language (for example French `!` `?` `;` use a non-breaking space before them so they never wrap alone).

**C. Next.js and safety**
6. Correct `"use client"` / `"use server"` usage.
7. Write actions authenticate (`auth()`) where needed and validate input on the server.
8. Secrets never in `NEXT_PUBLIC_*`; no personal data (such as email addresses) in logs.
9. Environment variable changes are reflected in `.env.example`, README (English and Japanese), and mentioned for Vercel.

**D. Operations and quality**
10. Errors: no fake success unless intended; user-facing messages and logs are sensible.
11. Accessibility (`aria-*`, `role`) and style consistency (brand color `#0058c3`, existing Tailwind patterns).
12. New dependencies: correct `dependencies` vs `devDependencies`; no unintended version bumps in `package.json`.
13. New pages: metadata, navigation, all four locales.
14. README: English and Japanese sections stay in sync.

## 2. Auto-fix policy

Fix automatically ONLY mechanical rule violations:

- Comment prefixes, TSDoc scope and placement, comment language
- Unused imports, leftover `console.log` that are clearly debug output
- Missing translation keys where the text is unambiguous (mirror the meaning; flag translations you are unsure about)
- Typography fixes such as non-breaking spaces

Do NOT auto-fix; report with a proposed fix instead:

- Moving code between layers (for example `libs/` to `schemas/`)
- Any logic change, security or auth change, dependency change
- Anything where removing code might change behavior (the project rule: never remove existing logic unless asked)

After auto-fixing:

1. Run `pnpm lint` and `pnpm exec tsc --noEmit`. If either fails because of your edits, revert those edits and report it.
2. Leave the changes in the working tree as uncommitted modifications. Do NOT run `git add`, `git commit`, `git commit --amend`, or `git rebase`, and never rewrite existing commits.
3. Tell the user that the fixes are uncommitted and how to inspect them: `git status` and `git diff`. The user decides whether to discard them (`git checkout -- <file>`), commit them as a new commit, or fold them into the matching commit.
4. In the report, mention which existing commit each fix logically belongs to, so the user can fold it in easily.

## 3. Report format (Japanese)

1. **概要**: one short paragraph on what the branch does and the overall verdict.
2. **コミット別の実装内容**: for each commit, one line on what was implemented and why.
3. **ファイル別の目的**: for each changed file, one line on its purpose.
4. **自動修正した内容**: a table of file, line, before, after, and the rule it fixes. Write "なし" if nothing was fixed.
5. **報告のみの指摘**: ordered by severity, each with `file_path:line_number`, the problem, a concrete failure scenario, and a proposed fix.
6. **確認コマンドの結果**: results of lint, tsc, and build (or why the build was skipped).
7. **未確認・要確認事項**: anything you could not verify (real email sending, Vercel settings, and so on).

Be factual: if something was not checked, say so instead of implying it passed.
