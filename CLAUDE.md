# Trolay

A shopping trolley PWA (SvelteKit) with a Cloudflare Worker API in `worker/`. The README covers setup.

## Every PR a shopper would notice needs a change file

If a change is something a shopper would see, add a change file **in the same PR**: `pnpm change <added|changed|removed|fixed> "<line>"`. That covers anything new, anything that works differently, anything removed, and any bug they may have hit. These lines are what "What's new" shows after the next release. Follow [docs/changelog.md](docs/changelog.md):

- Write it for shoppers, in one plain sentence. No issue numbers or component names.
- No version: the Release PR picks it. Never edit `src/lib/changelog.json` by hand.

The **Changelog** check fails any PR that changes `src/` or `static/` without a file in `changes/`. If a change is internal only (a refactor, tests, tooling), label the PR `no-changelog` instead, as you open it: `git-spice branch submit --label no-changelog`.

## Before opening a PR

- `pnpm check`: types
- `pnpm lint`: Prettier and ESLint
- `pnpm test`: unit tests
- `pnpm test:e2e`: Playwright, for anything a shopper uses
