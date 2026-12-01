# Interface Polish Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task by task.

**Goal:** Simplify Venility's interface while making its presentation code easier to read.

**Architecture:** Edit existing CSS rules in place. Keep one small SVG icon component and the current React component boundaries; leave services, authentication, and booking logic unchanged.

**Tech Stack:** React, plain CSS, Vite, existing Vitest and Playwright tooling. No new dependencies.

**Spec:** The audit approved in chat on December 1, 2026.

## Global Constraints

- Keep the current palette and fonts.
- Keep the existing `Hello, {firstName}` greeting and its punctuation.
- Prefer concise sentence-case labels and remove repeated promotional copy.
- Focus heavily on code readability: grouped CSS, explicit names, no override layers or unnecessary abstractions.
- Preserve accessible form labels, navigation targets, statuses, and workflow actions.

## Review Focus

- Mobile navigation and cards must remain usable at 320px and 390px.
- Long names, organization labels, and event titles must wrap without page overflow.
- Icons must not alter button accessible names or keyboard focus.
- Student overview has two distinct statistics; officer/admin retain pending requests.
- Empty and loading states must remain clear, with readable contrast and reduced-motion support.

## Task 1: Simplify presentation components

- [x] Add `src/components/Icon.jsx`: a small, consistent outline icon set using SVG primitives, with decorative icons hidden from assistive technology.
- [x] Update `Navigation.jsx` to map existing section labels to named icons.
- [x] Simplify `OverviewSection.jsx`, `DashboardLayout.jsx`, and `LoginPage.jsx`: preserve the greeting, shorten copy, remove repeated slogans and the decorative overview arches, consolidate duplicate student statistics.
- [x] Shorten feature subtitles, search placeholders, loading text, and empty states; retain important booking guidance and accessible labels.

## Task 2: Simplify CSS in place

- [x] Organize `src/styles/global.css` into base, typography, controls, login, dashboard, overview, records, and responsive sections.
- [x] Keep palette values; simplify font weights, small-label tracking, spacing, and corner radii.
- [x] Remove rules for deleted markup and support aligned icons, wrapping names, and stacked mobile statistics.
- [x] Keep existing focus treatment, status colors, table scrolling, and reduced-motion behavior.

## Task 3: Verify and review

- [x] Run existing tests before and after changes, then `npm.cmd run build` and Prettier on changed files.
- [x] Use browser previews to inspect login, overview, icons, mobile wrapping, navigation, and page errors. Use only demo data, never live Firebase writes.
- [x] Review the final diff against the constraints, including palette values and greeting markup.

## Execution notes

- The user approved the audit and explicitly requested proceeding with code changes in the current workspace. Implement inline without another planning approval.
- Presentation edits are reversible and low impact; use existing behavioral tests and browser checks instead of tests that merely duplicate labels or CSS declarations.
- Baseline test attempt was blocked by sandbox access while loading Vite; rerunning with the required approval.

## Verification results

- Baseline and final unit suites: 14 tests passed in 5 files
- Production build: passed
- Prettier and git diff whitespace checks: passed
- Existing emulator browser workflow: passed for officer, admin, and student; desktop and 390px screenshots saved
- Additional 320px check: login, long names and labels, navigation, profile, and sign-out passed without page errors or horizontal overflow
- Original root palette values and greeting markup: preserved
- Independent code review: no blocking findings
- Changes left uncommitted for review
