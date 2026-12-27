# Changes waiting for release

Each file here is one change shoppers will see in the next release's **What's new**. A PR adds
its own file; the Release PR gathers them all into `src/lib/changelog.json` and deletes them.

```sh
pnpm change fixed "Downloading a backup on an iPhone works again."
```

How to write one, and how releases work: [docs/changelog.md](../docs/changelog.md).
