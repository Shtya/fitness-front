import { MONTHS, PLANS, money } from '../../../../components/pages/home/plans.js';

const TEXT = {
	ar: { title: 'أسعار So7baFit', after: 'بعد فترة الخصم بيرجع السعر المشطوب.', more: 'التفاصيل كاملة واحسب باقتك:' },
	en: { title: 'So7baFit prices', after: 'After the offer, the crossed-out price applies.', more: 'Full details and plan calculator:' },
};

/** The landing page's pricing section as one WhatsApp message. `price` is home.page.price in messages/*.json. */
export function buildPriceReply(price, locale, plans = PLANS) {
	const text = TEXT[locale];
	const cost = (plan, cycle) =>
		plan.offer
			? `*${money(plan.offer[cycle])}* ${price.insteadOf} ~${money(plan.price[cycle])}~ ${price.currency}`
			: `*${money(plan.price[cycle])}* ${price.currency}`;
	const hasOffer = plans.some(plan => plan.offer);
	const blocks = [
		`*${text.title}* 💪\n${price.lead}`,
		...plans.map(plan =>
			[
				`🏷️ *${plan.name}* (${price.upTo.replace('{count}', plan.clients)})`,
				`${cost(plan, 'month')} ${price.perMonth}`,
				...price.plans[plan.id].map(feature => `- ${feature}`),
			].join('\n'),
		),
		...(hasOffer ? [`🎁 *${price.offer.month}*\n${text.after}`] : []),
		...Object.keys(MONTHS)
			.filter(cycle => cycle !== 'month')
			.map(cycle =>
				[
					`🗓️ *${price.cycles[cycle]}*${hasOffer && price.offer[cycle] !== price.offer.month ? ` (${price.offer[cycle]})` : ''}`,
					...plans.map(plan => `- ${plan.name}: ${cost(plan, cycle)}`),
				].join('\n'),
			),
		price.extras.map(([title, detail]) => `- *${title}:* ${detail}`).join('\n'),
		`${text.more}\nhttps://so7bafit.com/${locale}#pricing-section`,
	];
	return blocks.join('\n\n');
}

/** Both languages, whatever the dashboard's: the customer's language is what matters. */
export async function loadPriceReplies(first) {
	const [ar, en] = await Promise.all([
		import('../../../../../messages/ar.json'),
		import('../../../../../messages/en.json'),
	]);
	const replies = [
		{ id: 'price-ar', lang: 'ar', body: buildPriceReply((ar.default || ar).home.page.price, 'ar') },
		{ id: 'price-en', lang: 'en', body: buildPriceReply((en.default || en).home.page.price, 'en') },
	];
	return first === 'en' ? replies.reverse() : replies;
}
