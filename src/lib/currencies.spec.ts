import { describe, expect, it } from 'vitest';
import { currencyOptions, isSupportedCurrency, regionCurrency } from './currencies.ts';

describe('isSupportedCurrency', () => {
	it('takes ISO codes written with two decimals', () => {
		expect(isSupportedCurrency('EUR')).toBe(true);
		expect(isSupportedCurrency('GBP')).toBe(true);
		expect(isSupportedCurrency('USD')).toBe(true);
	});

	it('refuses currencies with no or three decimals, and anything that is not a code', () => {
		expect(isSupportedCurrency('JPY')).toBe(false);
		expect(isSupportedCurrency('KWD')).toBe(false);
		expect(isSupportedCurrency('eur')).toBe(false);
		expect(isSupportedCurrency('EURO')).toBe(false);
		expect(isSupportedCurrency('')).toBe(false);
	});
});

describe('currencyOptions', () => {
	it('lists only the offered currencies, by name in the phone language', () => {
		const list = currencyOptions('en-GB');
		expect(list.map(({ code }) => code).sort()).toEqual(['AUD', 'EUR', 'GBP', 'GHS', 'JMD', 'USD']);
		expect(list).toContainEqual({ code: 'EUR', name: 'Euro' });
		const names = list.map(({ name }) => name);
		expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'en-GB')));
		expect(currencyOptions('de-DE')).toContainEqual({ code: 'GBP', name: 'Britisches Pfund' });
	});

	it('keeps a currency already chosen that is no longer offered', () => {
		const list = currencyOptions('en-GB', 'SEK');
		expect(list).toHaveLength(7);
		expect(list).toContainEqual({ code: 'SEK', name: 'Swedish Krona' });
		// Not twice, and nothing unsupported.
		expect(currencyOptions('en-GB', 'GBP')).toHaveLength(6);
		expect(currencyOptions('en-GB', 'JPY')).toHaveLength(6);
		expect(currencyOptions('en-GB', '')).toHaveLength(6);
	});
});

describe('regionCurrency', () => {
	it("guesses from the phone's region", () => {
		expect(regionCurrency('en-GB')).toBe('GBP');
		expect(regionCurrency('de-DE')).toBe('EUR');
		expect(regionCurrency('en-AU')).toBe('AUD');
		expect(regionCurrency('en-GH')).toBe('GHS');
		expect(regionCurrency('en-JM')).toBe('JMD');
		expect(regionCurrency('en-US')).toBe('USD');
		// No region given: the likeliest one for the language.
		expect(regionCurrency('de')).toBe('EUR');
	});

	it('makes no guess for regions it does not know, or whose currency is not offered', () => {
		expect(regionCurrency('ja-JP')).toBeUndefined();
		expect(regionCurrency('en-001')).toBeUndefined();
		expect(regionCurrency('fr-CA')).toBeUndefined();
		expect(regionCurrency('sv-SE')).toBeUndefined();
	});
});
