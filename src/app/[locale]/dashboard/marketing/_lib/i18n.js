'use client';

import { useLocale } from 'next-intl';

/**
 * The page speaks the dashboard's language (Arabic or English). Every sentence is written in both,
 * next to each other, the way the WhatsApp page does it: L('عربي', 'English').
 * The page sets the language once per render (useLang), so helpers outside components can use L too.
 */
let current = 'ar';

export const setLang = locale => {
	current = String(locale || '').toLowerCase().startsWith('en') ? 'en' : 'ar';
	return current;
};
export const isAr = () => current === 'ar';
export const L = (ar, en) => (current === 'ar' ? ar : en);
/** Locale for dates and numbers. Latin digits in both, so prices read the same everywhere. */
export const intlLocale = () => (current === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB');

export function useLang() {
	const lang = setLang(useLocale());
	return { lang, ar: lang === 'ar', dir: lang === 'ar' ? 'rtl' : 'ltr', L };
}

/** Pick the language's half of an { ar, en } value; plain values pass through. */
export const pick = value => (value && typeof value === 'object' && 'ar' in value && 'en' in value ? value[current] : value);
