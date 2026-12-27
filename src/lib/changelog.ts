import { appLocale } from './locale.ts';
import released from './changelog.json' with { type: 'json' };

// What changed in each release, for shoppers: shown once after an update (WhatsNew.svelte) and
// in Settings › About › What's new. How a change gets here: see docs/changelog.md.

export interface ChangelogEntry {
	/**
	 * The release's short version, as About shows it: "2026.11.07". A later release the same day,
	 * once that day's entry has reached phones, adds a number: "2026.11.07-2".
	 */
	version: string;
	added?: string[];
	changed?: string[];
	removed?: string[];
	fixed?: string[];
}

export const SECTIONS = [
	{ key: 'added', title: 'Added' },
	{ key: 'changed', title: 'Changed' },
	{ key: 'removed', title: 'Removed' },
	{ key: 'fixed', title: 'Fixed' }
] as const;

/**
 * Every release, newest first. Written by the release script (scripts/release.ts) from the files
 * in changes/; never edited by hand. See docs/changelog.md.
 */
export const CHANGELOG: ChangelogEntry[] = released;

/** The version shoppers know this build by: its newest release, e.g. "2026.11.07-2". */
export const RELEASE: string = CHANGELOG[0]?.version ?? 'dev';

const VERSION = /^(\d{4}\.\d{2}\.\d{2})(?:-(\d+))?$/;

/**
 * Orders two versions, oldest first: by day, then by the day's release number, where a plain day
 * is its first release. So "2026.11.07" < "2026.11.07-2" < "2026.11.07-10" < "2026.11.08".
 */
export function compareVersions(a: string, b: string): number {
	const x = VERSION.exec(a);
	const y = VERSION.exec(b);
	// Anything else, such as "dev", sorts as text.
	if (!x || !y) return a < b ? -1 : a > b ? 1 : 0;
	if (x[1] !== y[1]) return x[1] < y[1] ? -1 : 1;
	return Number(x[2] ?? 1) - Number(y[2] ?? 1);
}

/** The entries released after `seen` (a short version), newest first. */
export function entriesAfter(
	seen: string,
	entries: ChangelogEntry[] = CHANGELOG
): ChangelogEntry[] {
	return entries.filter((entry) => compareVersions(entry.version, seen) > 0);
}

/**
 * What to show this phone, given the newest entry it has seen: nothing on a phone that has never
 * been used (a first install sees the guide instead), and the newest entry on one that was in use
 * before this was kept.
 */
export function unseen(
	seen: string | null,
	used: boolean,
	entries: ChangelogEntry[] = CHANGELOG
): ChangelogEntry[] {
	if (seen === null) return used ? entries.slice(0, 1) : [];
	return entriesAfter(seen, entries);
}

const formats = new Map<string, Intl.DateTimeFormat>();

/** "7 November 2026" for "2026.11.07" (or "2026.11.07-2"), in the phone's language. */
export function releaseDate(version: string, locale = appLocale()): string {
	const parts = /^(\d{4})\.(\d{2})\.(\d{2})(?:-\d+)?$/.exec(version);
	if (!parts) return version;
	let format = formats.get(locale);
	if (!format) {
		format = new Intl.DateTimeFormat(locale, {
			day: 'numeric',
			month: 'long',
			year: 'numeric',
			timeZone: 'UTC'
		});
		formats.set(locale, format);
	}
	return format.format(Date.UTC(+parts[1], +parts[2] - 1, +parts[3]));
}
