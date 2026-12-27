import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { entryFrom, nextVersion, notes, parseChange, readChanges, today } from './release.ts';

const file = (kind: string, body: string) => `---\nkind: ${kind}\n---\n\n${body}\n`;

describe('parseChange', () => {
	it('reads the kind and one line per line of the body', () => {
		expect(parseChange('a.md', file('fixed', 'Backups work again.\n\nAnd faster.'))).toEqual({
			file: 'a.md',
			kind: 'fixed',
			lines: ['Backups work again.', 'And faster.']
		});
	});

	it('refuses a file without a header, an unknown kind, or nothing to say', () => {
		expect(() => parseChange('a.md', 'Backups work again.')).toThrow(/header/);
		expect(() => parseChange('a.md', file('improved', 'Faster.'))).toThrow(/kind must be/);
		expect(() => parseChange('a.md', file('fixed', ''))).toThrow(/say what changed/);
	});

	it('refuses issue and PR numbers, and list items', () => {
		expect(() => parseChange('a.md', file('fixed', 'Backups work (SIL-123).'))).toThrow(/issue/);
		expect(() => parseChange('a.md', file('fixed', 'Backups work, see #114.'))).toThrow(/issue/);
		expect(() => parseChange('a.md', file('fixed', '- Backups work.'))).toThrow(/sentence/);
		// A price with a hash or a hyphenated word is fine.
		expect(parseChange('a.md', file('added', 'A built-in guide.')).lines).toHaveLength(1);
	});
});

describe('readChanges', () => {
	it('reads every change file in name order, leaving out the README', () => {
		const dir = mkdtempSync(join(tmpdir(), 'changes-'));
		writeFileSync(join(dir, 'b.md'), file('added', 'Second.'));
		writeFileSync(join(dir, 'a.md'), file('fixed', 'First.'));
		writeFileSync(join(dir, 'README.md'), '# Changes\n');
		writeFileSync(join(dir, 'notes.txt'), 'not a change');
		expect(readChanges(dir).map((change) => change.file)).toEqual(['a.md', 'b.md']);
	});

	it('finds nothing when there is no folder', () => {
		expect(readChanges(join(tmpdir(), 'no-such-changes-folder'))).toEqual([]);
	});
});

describe('nextVersion', () => {
	it("is the day when no release has it, the next number when one has, by the newest's day", () => {
		expect(nextVersion('2026.11.06', '2026.11.07')).toBe('2026.11.07');
		expect(nextVersion('2026.11.07', '2026.11.07')).toBe('2026.11.07-2');
		expect(nextVersion('2026.11.07-2', '2026.11.07')).toBe('2026.11.07-3');
		expect(nextVersion('2026.11.07-9', '2026.11.07')).toBe('2026.11.07-10');
		// A release dated later than today: number on from it, so it still sorts newest.
		expect(nextVersion('2026.11.08', '2026.11.07')).toBe('2026.11.08-2');
		expect(nextVersion(undefined, '2026.11.07')).toBe('2026.11.07');
	});

	it('takes only a plain day', () => {
		expect(() => nextVersion(undefined, '2026-11-07')).toThrow();
		expect(() => nextVersion(undefined, '2026.11.07-2')).toThrow();
	});

	it("uses today's date in UTC", () => {
		expect(today(new Date(Date.UTC(2026, 10, 7, 23, 59)))).toBe('2026.11.07');
	});
});

describe('entryFrom and notes', () => {
	const changes = [
		parseChange('b.md', file('fixed', 'Backups work again.')),
		parseChange('a.md', file('added', 'Undo after deleting a trip.')),
		parseChange('c.md', file('added', 'A short list of currencies.'))
	];

	it("groups the lines by kind, in What's new's order, leaving out empty kinds", () => {
		const entry = entryFrom('2026.11.07', changes);
		expect(entry).toEqual({
			version: '2026.11.07',
			added: ['Undo after deleting a trip.', 'A short list of currencies.'],
			fixed: ['Backups work again.']
		});
		expect(Object.keys(entry)).toEqual(['version', 'added', 'fixed']);
	});

	it('writes them as Markdown sections', () => {
		expect(notes(entryFrom('2026.11.07', changes))).toBe(
			'### Added\n\n- Undo after deleting a trip.\n- A short list of currencies.\n\n### Fixed\n\n- Backups work again.'
		);
	});
});
