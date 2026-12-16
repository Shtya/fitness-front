'use client';

import { useLocale } from 'next-intl';
import LegalShell from '../privacy/LegalShell';
import { DELETE_ACCOUNT_CONTENT } from '../privacy/legal-content';

/** Public page that explains how to delete a So7baFit account (linked from Google Play's Data safety form). */
export default function DeleteAccountPage() {
	const locale = useLocale();
	const content = DELETE_ACCOUNT_CONTENT[locale] || DELETE_ACCOUNT_CONTENT.en;
	return <LegalShell content={content} />;
}
