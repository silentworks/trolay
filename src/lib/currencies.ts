import { appLocale, phoneRegion } from './locale.ts';

// The currencies a store can be set to. Amounts are kept in hundredths, so only currencies
// written with two decimals are offered: yen (none) or dinar (three) would show wrong amounts.

export interface CurrencyOption {
	/** ISO 4217 code, e.g. "EUR". */
	code: string;
	/** In the phone's language, e.g. "Euro". */
	name: string;
}

function hasTwoDecimals(code: string): boolean {
	try {
		const options = new Intl.NumberFormat('en', {
			style: 'currency',
			currency: code
		}).resolvedOptions();
		return options.maximumFractionDigits === 2;
	} catch {
		return false;
	}
}

/** A code Trolay can show amounts in: ISO 4217, written with two decimals. */
export function isSupportedCurrency(code: string): boolean {
	return /^[A-Z]{3}$/.test(code) && hasTwoDecimals(code);
}

/**
 * The currencies offered when choosing one. A store may still have another supported currency,
 * set before the list was cut down, or synced from elsewhere: it keeps it.
 */
export const OFFERED_CURRENCIES: readonly string[] = ['USD', 'GBP', 'AUD', 'GHS', 'JMD', 'EUR'];

let names: { locale: string; of: Intl.DisplayNames } | undefined;

function currencyName(code: string, locale: string): string {
	if (names?.locale !== locale) {
		names = { locale, of: new Intl.DisplayNames(locale, { type: 'currency' }) };
	}
	return names.of.of(code) ?? code;
}

/**
 * The currencies to choose from, by name in the phone's language. `keep` is the one already
 * chosen: listed too if it isn't offered, so a store set to it shows it rather than nothing.
 */
export function currencyOptions(locale = appLocale(), keep?: string): CurrencyOption[] {
	const codes = [...OFFERED_CURRENCIES];
	if (keep && !codes.includes(keep) && isSupportedCurrency(keep)) codes.push(keep);
	return codes
		.map((code) => ({ code, name: currencyName(code, locale) }))
		.sort((a, b) => a.name.localeCompare(b.name, locale));
}

// Each region's everyday currency, for the offered currencies. Intl has no lookup for this. A
// region not here gets no guess.
const EURO = 'AT BE BG CY DE EE ES FI FR GR HR IE IT LT LU LV MT NL PT SI SK';
const REGION_CURRENCY: Record<string, string> = {
	...Object.fromEntries(EURO.split(' ').map((region) => [region, 'EUR'])),
	AU: 'AUD',
	GB: 'GBP',
	GH: 'GHS',
	JM: 'JMD',
	US: 'USD'
};

/**
 * The currency of the phone's region, e.g. "EUR" for de-DE, if it is one of those offered;
 * undefined otherwise.
 */
export function regionCurrency(locale = appLocale()): string | undefined {
	const region = phoneRegion(locale);
	const code = region ? REGION_CURRENCY[region] : undefined;
	return code && OFFERED_CURRENCIES.includes(code) ? code : undefined;
}
