# Releases and the in-app changelog

Trolay tells shoppers what changed after an update: a **What's new** sheet opens once, and the full list is in **Settings › About › What's new**. Released entries live in [`src/lib/changelog.json`](../src/lib/changelog.json), which only the release script writes.

In short: **each PR adds a change file; a Release PR gathers them into a version; merging it releases.**

## 1. Each PR: add a change file

Any change a shopper would notice gets a file in [`changes/`](../changes/) in the same PR: something new, something that works differently, something taken away, or a bug they may have hit. Internal changes (refactors, tests, tooling, security hardening with no visible effect) don't need one.

```sh
pnpm change fixed "Downloading a backup on an iPhone works again."
```

That writes `changes/<branch-name>.md`:

```md
---
kind: fixed
---

Downloading a backup on an iPhone works again.
```

- `kind` is `added`, `changed`, `removed` or `fixed`.
- Each line under the header is one line in What's new. For two kinds, add two files (`pnpm change` numbers the second).
- Write for shoppers, not developers: one short sentence, in plain words, saying what they'll see or can do. No issue or PR numbers, component names or jargon.
  - Good: "Undo after deleting a store or a trip."
  - Not: "Add undo toast to deleteStore (SIL-300)."
- **No version anywhere.** Each PR has its own file, so PRs never clash and never need stacking.
- To fix a line before release, edit its file on `main` in any PR. Once released, a line is history: say what changed in a new file.

The **Changelog** check on each PR ([`.github/workflows/changelog.yml`](../.github/workflows/changelog.yml)):

- fails when the PR changes `src/` or `static/` (unit tests aside) without adding or changing a file in `changes/`. For an internal change, label the PR `no-changelog` (`git-spice branch submit --label no-changelog`, or `gh pr create --label no-changelog`). A label added later starts a new run that passes, and re-running an earlier failed run passes too;
- fails when a change file is malformed (`node scripts/release.ts check` runs the same check locally);
- fails when a PR edits `src/lib/changelog.json`. Only the Release PR may.

## 2. The Release PR

While `changes/` holds change files, the **Release** workflow ([`.github/workflows/release.yml`](../.github/workflows/release.yml)) keeps a PR titled "Release <version>" open from the `release` branch. It runs on every push to `main` and daily, and each time it rebuilds the PR from `main`:

- every change file becomes one entry at the top of `src/lib/changelog.json`, its lines grouped by kind;
- the change files are deleted;
- the version is worked out by [`scripts/release.ts`](../scripts/release.ts): today's UTC date, `YYYY.MM.DD`, or, if the newest release already has that date (or a later one), its date with the next number: `2026.11.13` is followed by `2026.11.13-2`. A phone only shows entries newer than the last it saw, so a version must always sort after every released one. What's new shows the date alone, "13 November 2026".

Don't edit the Release PR: it's rebuilt from `main`. Fix the change file on `main` instead.

## 3. Releasing

Merge the Release PR when you want shoppers to get what's on `main`. The Release workflow then:

- tags the merge commit `v<version>` and creates a GitHub Release with the same lines;
- moves the `production` branch to it (fast-forward only).

Cloudflare Workers Builds deploys production from the `production` branch, and every other branch, `main` included, as a preview (README, "Deploy"). So merging to `main` doesn't reach shoppers; releasing does. Database migrations run as part of that deploy.

About shows the release (`2026.11.13-2`), the newest entry in the build's changelog, with the build's own number (the time it was built) under it. Feedback sends both.

### Setup, once

- Repository settings › Actions › General: allow GitHub Actions to create and approve pull requests.
- Optional: a `RELEASE_TOKEN` secret, a fine-grained token with contents and pull-requests write on this repository. PRs opened with the default token don't start other workflows, so without it the checks don't run on the Release PR. It only touches the changelog, so that's safe to merge.
- In the Worker's Workers Builds settings, set the production branch to `production`.

### By hand

```sh
node scripts/release.ts version   # release changes/ now: prints the version
node scripts/release.ts notes     # the newest release's lines as Markdown
node scripts/release.ts current   # the newest released version
```

## How it's shown

- **After an update**, the first time the app opens: the entries newer than the last one this phone saw. A first install shows nothing (it gets the getting started guide instead).
- **In the update banner**: the waiting version is asked for its changelog (a `CHANGELOG` message to the service worker). If it has newer entries, the banner offers **See what's new** before the shopper refreshes.
- `src/lib/changelog.spec.ts` checks the released list is newest first, with one entry per version, versions shaped `YYYY.MM.DD` or `YYYY.MM.DD-N`, and no empty entries.
