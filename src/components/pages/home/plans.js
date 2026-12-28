/**
 * Coach price list, in EGP. Plans differ by how many active clients a coach has.
 * Quarterly is 3 months less ~7%; yearly is 10 months for 12.
 * `offer` is what a new coach pays at first: a third off for 6 months, or for the first year
 * when paying yearly. To end the offer, delete the `offer` entries.
 * The landing page and the "prices" quick reply in Meta WhatsApp both read it.
 */
export const PLANS = [
	{ id: "starter", name: "Starter", clients: 15, price: { month: 750, quarter: 2100, year: 7500 }, offer: { month: 500, quarter: 1400, year: 5000 } },
	{ id: "pro", name: "Pro", clients: 40, price: { month: 1500, quarter: 4200, year: 15000 }, offer: { month: 1000, quarter: 2800, year: 10000 } },
	{ id: "elite", name: "Elite", clients: 100, price: { month: 2800, quarter: 7800, year: 28000 }, offer: { month: 1870, quarter: 5200, year: 18670 } },
];
export const MONTHS = { month: 1, quarter: 3, year: 12 };
export const money = value => new Intl.NumberFormat("en-US").format(Math.round(value));
