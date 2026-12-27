// Turns the change files in changes/ into a release in src/lib/changelog.json. See
// docs/changelog.md for the whole flow.
//
//   node scripts/release.ts new <kind> "<line>"   add a change file for this branch
//   node scripts/release.ts check                 check every change file; fails on a bad one
//   node scripts/release.ts version [YYYY.MM.DD]  release them: prints the new version
//   node scripts/release.ts current               the newest released version
//   node scripts/release.ts notes [version]       a release's lines as Markdown (default: newest)

import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';

export const KINDS = ['added', 'changed', 'removed', 'fixed'] as const;
export type Kind = (typeof KINDS)[number];

const TITLES: Record<Kind, string> = {
	added: 'Added',
	changed: 'Changed',
	removed: 'Removed',
	fixed: 'Fixed'
};

export interface Change {
	/** The file it came from, e.g. "short-currency-list.md". */
	file: string;
	kind: Kind;
	lines: string[];
}

export type Entry = { version: string } & Partial<Record<Kind, string[]>>;

const ROOT = new URL('..', import.meta.url).pathname;
export const CHANGES_DIR = join(ROOT, 'changes');
export const CHANGELOG_FILE = join(ROOT, 'src/lib/changelog.json');

/** Files in changes/ that aren't changes. */
const NOT_CHANGES = new Set(['README.md']);

/**
 * Reads one change file:
 *
 *     ---
 *     kind: fixed
 *     ---
 *
 *     One sentence for shoppers.
 *
 * Each line of the body is one line in What's new. Throws, saying what is wrong.
 */
export function parseChange(file: string, text: string): Change {
	const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(text);
	if (!match) throw new Error(`${file}: start with a "kind:" header between --- lines.`);
	const kind = /^kind:\s*(\S+)\s*$/m.exec(match[1])?.[1];
	if (!kind || !(KINDS as readonly string[]).includes(kind)) {
		throw new Error(`${file}: kind must be one of ${KINDS.join(', ')}.`);
	}
	const lines = match[2]
		.split(/\r?\n/)
		.map((line) => line.trim())
		.filter(Boolean);
	if (!lines.length) throw new Error(`${file}: say what changed, under the header.`);
	for (const line of lines) {
		// Written for shoppers: no issue or PR numbers.
		if (/\b[A-Z]{2,}-\d+\b|(^|\s)#\d+\b/.test(line)) {
			throw new Error(`${file}: leave out issue and PR numbers ("${line}").`);
		}
		if (/^[-*]\s/.test(line)) {
			throw new Error(`${file}: write each line as a sentence, not a list item ("${line}").`);
		}
	}
	return { file, kind: kind as Kind, lines };
}

/** Every change file in `dir`, in name order. */
export function readChanges(dir = CHANGES_DIR): Change[] {
	if (!existsSync(dir)) return [];
	return readdirSync(dir)
		.filter((name) => name.endsWith('.md') && !NOT_CHANGES.has(name))
		.sort()
		.map((name) => parseChange(name, readFileSync(join(dir, name), 'utf8')));
}

const VERSION = /^(\d{4}\.\d{2}\.\d{2})(?:-(\d+))?$/;

/** Today's date in UTC, as a version: "2026.11.07". */
export function today(now = new Date()): string {
	return now.toISOString().slice(0, 10).replaceAll('-', '.');
}

/**
 * The version for a release made on `day`, after `newest`: the day itself, unless a release
 * already has that day or a later one, in which case the next number after the newest
 * ("2026.11.07" is followed by "2026.11.07-2"). A version must sort after every one phones have
 * seen, or What's new would never show it.
 */
export function nextVersion(newest: string | undefined, day: string): string {
	if (!VERSION.test(day) || day.includes('-')) throw new Error(`Not a day: ${day}`);
	const top = newest ? VERSION.exec(newest) : null;
	if (!top || top[1] < day) return day;
	return `${top[1]}-${Number(top[2] ?? 1) + 1}`;
}

/** One release entry from the changes, sections in What's new's order. */
export function entryFrom(version: string, changes: Change[]): Entry {
	const entry: Entry = { version };
	for (const kind of KINDS) {
		const lines = changes.filter((change) => change.kind === kind).flatMap((c) => c.lines);
		if (lines.length) entry[kind] = lines;
	}
	return entry;
}

/** A release's lines as Markdown, for the Release PR and the GitHub Release. */
export function notes(entry: Entry): string {
	return KINDS.filter((kind) => entry[kind]?.length)
		.map((kind) => `### ${TITLES[kind]}\n\n${entry[kind]!.map((l) => `- ${l}`).join('\n')}`)
		.join('\n\n');
}

function readChangelog(): Entry[] {
	return JSON.parse(readFileSync(CHANGELOG_FILE, 'utf8')) as Entry[];
}

async function writeChangelog(entries: Entry[]): Promise<void> {
	// Formatted as Prettier would, so the lint check passes on the Release PR.
	const prettier = await import('prettier');
	const options = (await prettier.resolveConfig(CHANGELOG_FILE)) ?? {};
	const text = await prettier.format(JSON.stringify(entries, null, '\t'), {
		...options,
		filepath: CHANGELOG_FILE
	});
	writeFileSync(CHANGELOG_FILE, text);
}

/** A file name for a new change: the branch's name, so two branches never share one. */
function newChangeName(): string {
	let branch = 'change';
	try {
		branch = execFileSync('git', ['branch', '--show-current'], { encoding: 'utf8' }).trim();
	} catch {
		// Not in a git checkout: the plain name will do.
	}
	const slug =
		branch
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, '-')
			.replace(/^-|-$/g, '') || 'change';
	let name = `${slug}.md`;
	for (let n = 2; existsSync(join(CHANGES_DIR, name)); n++) name = `${slug}-${n}.md`;
	return name;
}

async function main(args: string[]): Promise<void> {
	const [command, ...rest] = args;
	switch (command) {
		case 'new': {
			const [kind, ...words] = rest;
			const line = words.join(' ').trim();
			const text = `---\nkind: ${kind}\n---\n\n${line}\n`;
			const name = newChangeName();
			parseChange(name, text);
			writeFileSync(join(CHANGES_DIR, name), text);
			console.log(`changes/${name}`);
			return;
		}
		case 'check': {
			const changes = readChanges();
			console.log(`${changes.length} change file(s), all well formed.`);
			return;
		}
		case 'version': {
			const changes = readChanges();
			if (!changes.length) throw new Error('Nothing to release: changes/ is empty.');
			const entries = readChangelog();
			const version = nextVersion(entries[0]?.version, rest[0] ?? today());
			await writeChangelog([entryFrom(version, changes), ...entries]);
			for (const change of changes) rmSync(join(CHANGES_DIR, change.file));
			console.log(version);
			return;
		}
		case 'current': {
			console.log(readChangelog()[0]?.version ?? '');
			return;
		}
		case 'notes': {
			const entries = readChangelog();
			const entry = rest[0] ? entries.find((e) => e.version === rest[0]) : entries[0];
			if (!entry) throw new Error(`No release ${rest[0]}.`);
			console.log(notes(entry));
			return;
		}
		default:
			throw new Error('Usage: node scripts/release.ts new|check|version|current|notes');
	}
}

if (process.argv[1] && basename(process.argv[1]) === 'release.ts') {
	main(process.argv.slice(2)).catch((error: Error) => {
		console.error(error.message);
		process.exit(1);
	});
}
