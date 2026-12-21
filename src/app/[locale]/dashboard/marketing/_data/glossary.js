/** Two-line explanations. Any term on the page can open its own. Each entry: { ar: [title, text], en: [title, text] }. */
export const GLOSSARY = {
	CTR: {
		ar: ['نسبة الضغط (CTR)', 'من كل 100 مرة الإعلان ظهر فيها، كام واحد ضغط. لو قليلة، أول جملة أو الصورة مش شداهم.'],
		en: ['Click rate (CTR)', 'Out of every 100 times the ad was shown, how many people clicked. If it is low, the first line or the picture is not catching them.'],
	},
	CPC: {
		ar: ['تكلفة الضغطة (CPC)', 'دفعت كام في كل ضغطة. رقم مساعد بس، لأن الضغطة مش بيعة.'],
		en: ['Cost per click (CPC)', 'What you paid for each click. A helper number only, because a click is not a sale.'],
	},
	CPM: {
		ar: ['تكلفة ألف ظهور (CPM)', 'دفعت كام عشان الإعلان يظهر 1,000 مرة. بتزيد لما المنافسة على نفس الناس تزيد.'],
		en: ['Cost per 1,000 views (CPM)', 'What you paid for the ad to be shown 1,000 times. It goes up when more advertisers want the same people.'],
	},
	CPA: {
		ar: ['تكلفة البيعة (CPA)', 'كل اللي صرفته على الإعلانات مقسوم على عدد المبيعات. قارنها بأقصى تكلفة مسموحة عندك.'],
		en: ['Cost per sale (CPA)', 'Everything you spent on ads divided by the number of sales. Compare it with the most a sale may cost you.'],
	},
	CPL: {
		ar: ['تكلفة العميل المحتمل', 'اللي صرفته مقسوم على عدد الناس اللي كلمتك. العميل المحتمل لسه ما اشتراش.'],
		en: ['Cost per lead', 'What you spent divided by the number of people who contacted you. A lead has not bought yet.'],
	},
	ROAS: {
		ar: ['العائد على الإعلان (ROAS)', 'كل جنيه إعلانات رجّع كام جنيه مبيعات. 3 معناها 3 جنيه مبيعات، مش 3 جنيه مكسب.'],
		en: ['Return on ad spend (ROAS)', 'How much in sales each unit of ad money brought back. 3 means 3 in sales, not 3 in profit.'],
	},
	pixel: {
		ar: ['Pixel', 'كود صغير في موقعك بيقول لميتا مين زار ومين اشترى، عشان تعرف الإعلان جاب إيه.'],
		en: ['Pixel', 'A small piece of code on your website that tells Meta who visited and who bought, so you know what the ad brought in.'],
	},
	capi: {
		ar: ['Conversions API', 'نفس معلومات الـ Pixel، بس من السيرفر. بتوصل حتى لو المتصفح منع الكود.'],
		en: ['Conversions API', 'The same information as the Pixel, sent from the server. It arrives even when the browser blocks the code.'],
	},
	utm: {
		ar: ['UTM', 'كلمات بتتزاد على اللينك عشان تعرف الزيارة جت من أنهي إعلان. بنضيفها لوحدنا.'],
		en: ['UTM', 'Words added to a link so you know which ad a visit came from. We add them for you.'],
	},
	consent: {
		ar: ['الموافقة', 'العميل قالك بوضوح إنه موافق يستقبل رسايل منك. من غيرها ممكن رقمك يتقفل.'],
		en: ['Consent', 'The customer clearly told you they agree to get messages from you. Without it your number can be blocked.'],
	},
	learning: {
		ar: ['فترة التعلم', 'أول أيام الحملة. ميتا بتجرب توصل لمين. أي تعديل كبير بيبدأها من الأول.'],
		en: ['Learning phase', 'The first days of a campaign, while Meta tries out who to reach. Any big change starts it over.'],
	},
	adset: {
		ar: ['المجموعة الإعلانية', 'جزء من الحملة بيحدد الإعلان يظهر لمين. ابدأ بواحدة.'],
		en: ['Ad set', 'The part of a campaign that decides who sees the ad. Start with one.'],
	},
	paused: {
		ar: ['متوقفة', 'الحملة موجودة على المنصة بس مش بتظهر لحد ومش بتصرف ولا مليم.'],
		en: ['Paused', 'The campaign exists on the platform but is shown to no one and spends nothing.'],
	},
	funnel: {
		ar: ['المسار', 'رحلة العميل: يشوف، يهتم، يتواصل، يشتري، ويرجع. بنشوف الناس بتقف فين.'],
		en: ['Funnel', 'The customer journey: sees, gets interested, gets in touch, buys, comes back. We look at where people stop.'],
	},
	offer: {
		ar: ['العرض', 'اللي العميل هياخده بالظبط، بكام، وإيه اللي بيطمنه.'],
		en: ['Offer', 'Exactly what the customer gets, for how much, and what reassures them.'],
	},
	lead: {
		ar: ['عميل محتمل', 'حد اتواصل معاك أو ساب بياناته، ولسه ما اشتراش.'],
		en: ['Lead', 'Someone who contacted you or left their details and has not bought yet.'],
	},
	budgetCap: {
		ar: ['سقف الصرف', 'أقصى مبلغ مسموح في اليوم والشهر. السيرفر بيرفض أي حملة تعديه.'],
		en: ['Spending cap', 'The most that may be spent per day and per month. The server refuses any campaign that would go over it.'],
	},
	maxCpa: {
		ar: ['أقصى تكلفة للبيعة', 'المكسب من البيعة مضروب في النسبة اللي تقبل تصرفها على الإعلانات. فوق الرقم ده بتقرب من الخسارة.'],
		en: ['Highest cost per sale', 'The profit from a sale times the share you accept to spend on ads. Above this number you head towards a loss.'],
	},
	ctwa: {
		ar: ['إعلان واتساب', 'إعلان زراره بيفتح محادثة واتساب معاك، بدل صفحة موقع.'],
		en: ['WhatsApp ad', 'An ad whose button opens a WhatsApp chat with you instead of a web page.'],
	},
	audience: {
		ar: ['الجمهور', 'الناس اللي ميتا هتعرض عليهم الإعلان: بلد وسن. كل ما يضيق أوي، السعر بيزيد.'],
		en: ['Audience', 'The people Meta will show the ad to: country and age. The narrower it gets, the higher the price.'],
	},
	hook: {
		ar: ['أول جملة', 'أول 3 ثواني أو أول سطر. لو ما شدتش، الباقي محدش هيقراه.'],
		en: ['Hook', 'The first 3 seconds or the first line. If it does not grab people, nobody reads the rest.'],
	},
	seo: {
		ar: ['SEO', 'تظبيط موقعك عشان يظهر في بحث جوجل من غير إعلانات. بياخد شهور مش أيام.'],
		en: ['SEO', 'Setting up your website so it shows in Google search without ads. It takes months, not days.'],
	},
};
