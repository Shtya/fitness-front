import { L } from '../_lib/i18n';

/** Checked against the official pages on 21 Dec 2026. Button names we could not read there are not quoted. */
export const reviewed = () => L('21 ديسمبر 2026', '21 December 2026');

export const guides = () => ({
	meta: {
		name: L('ميتا (فيسبوك وإنستجرام)', 'Meta (Facebook and Instagram)'),
		can: [L('نقرا أرقام الحملات', 'Read campaign numbers'), L('نعمل حملات متوقفة لو فعّلت التعديل', 'Create paused campaigns if you turn on editing'), L('ننشر بوست إنستجرام لما تأكد', 'Publish an Instagram post when you confirm'), L('نبعت أحداث القياس لو معاك موافقة الزائر', 'Send tracking events when the visitor agreed')],
		cannot: [L('نشغل حملة أو نزود ميزانية من غير موافقتك', 'Start a campaign or raise a budget without your approval'), L('نغير طريقة الدفع', 'Change the payment method'), L('نعدي سقف الصرف اللي حددته', 'Go over the spending cap you set')],
		need: [L('حساب إعلانات في محفظة أعمال', 'An ad account in a business portfolio'), L('صفحة فيسبوك لو هتعمل إعلانات', 'A Facebook Page if you will run ads'), L('صلاحية إدارة على المحفظة', 'Admin access to the portfolio')],
		steps: [
			{ text: L('افتح لوحة المطورين واعمل تطبيق من نوع أعمال، واربطه بمحفظة الأعمال بتاعتك.', 'Open the developer dashboard, create a Business type app, and link it to your business portfolio.'), link: 'https://developers.facebook.com/apps/' },
			{ text: L('من التطبيق: Use cases، بعدها Add use cases، بعدها Ads and monetization، واختار حالة الاستخدام الخاصة بإدارة الإعلانات، واحفظ.', 'In the app: Use cases, then Add use cases, then Ads and monetization; choose the use case for managing ads, and save.'), link: 'https://developers.facebook.com/documentation/ads-commerce/ads-ai-connectors/ads-mcp-server/ads-mcp-server-overview' },
			{ text: L('من إعدادات محفظة الأعمال اعمل "مستخدم نظام"، واديله حساب الإعلانات والصفحة.', 'In the business portfolio settings create a "system user" and give it the ad account and the Page.'), link: 'https://business.facebook.com/settings/system-users' },
			{ text: L('اعمل مفتاح لمستخدم النظام ده على تطبيقك، بصلاحية ads_read بس في البداية. لإنشاء الحملات زوّد ads_management بعدين.', 'Generate a token for that system user on your app, with ads_read only at first. Add ads_management later to create campaigns.'), link: 'https://developers.facebook.com/docs/business-management-apis/system-users/install-apps-and-generate-tokens/' },
			{ text: L('انسخ المفتاح والصقه تحت، ومعاه رقم حساب الإعلانات. المفتاح المؤقت بيخلص بعد 60 يوم.', 'Copy the token and paste it below with the ad account ID. A temporary token expires after 60 days.') },
		],
		fields: [
			{ key: 'accessToken', label: L('المفتاح (Access token)', 'Access token'), secret: true, required: true, what: L('كلمة سر طويلة بتسمح للسيرفر يقرا حسابك.', 'A long secret that lets the server read your account.'), where: L('من الخطوة 4.', 'From step 4.') },
			{ key: 'accountId', label: L('رقم حساب الإعلانات', 'Ad account ID'), required: true, what: L('رقم الحساب اللي هنقرا منه، زي act_123.', 'The account we read from, like act_123.'), where: L('من مدير الإعلانات، في رابط الصفحة بعد act=.', 'In Ads Manager, in the page address after act=.') },
			{ key: 'appSecret', label: L('App secret (اختياري، أأمن)', 'App secret (optional, safer)'), secret: true, what: L('بيأكد إن الطلب جاي من تطبيقك.', 'Proves the request comes from your app.'), where: L('من الإعدادات الأساسية للتطبيق.', 'In the app\'s basic settings.') },
			{ key: 'pageId', label: L('رقم صفحة فيسبوك', 'Facebook Page ID'), what: L('الإعلان بينزل باسمها.', 'The ad runs under its name.'), where: L('من بيانات الصفحة.', 'In the Page details.') },
			{ key: 'pixelId', label: L('رقم الـ Pixel', 'Pixel ID'), what: L('محتاجه لو البيع على موقع.', 'Needed if you sell on a website.'), where: L('من Events Manager.', 'In Events Manager.') },
			{ key: 'igUserId', label: L('رقم حساب إنستجرام الاحترافي', 'Instagram professional account ID'), what: L('محتاجه للنشر من هنا.', 'Needed to publish from here.'), where: L('من أصول محفظة الأعمال. المفتاح محتاج صلاحية النشر على إنستجرام كمان.', 'In the business portfolio assets. The token also needs Instagram publishing permission.') },
			{ key: 'whatsappDatasetId', label: L('رقم Dataset بتاع واتساب', 'WhatsApp dataset ID'), what: L('عشان بيعة واتساب توصل لميتا.', 'So WhatsApp sales reach Meta.'), where: L('بيتعمل مرة واحدة على حساب واتساب بيزنس.', 'Created once on the WhatsApp Business account.'), link: 'https://developers.facebook.com/documentation/ads-commerce/conversions-api/business-messaging' },
			{ key: 'testEventCode', label: L('كود تجربة الأحداث', 'Test event code'), what: L('بيخلي الأحداث التجريبية تظهر في التجربة بس.', 'Makes test events appear only in testing.'), where: L('من Test events في Events Manager.', 'In Test events in Events Manager.') },
			{ key: 'version', label: L('نسخة Graph API', 'Graph API version'), what: L('سيبها فاضية وهنستخدم v27.0.', 'Leave it empty and we use v27.0.'), where: L('من سجل التغييرات عند ميتا.', 'In Meta\'s changelog.') },
		],
	},
	google: {
		name: L('إعلانات جوجل', 'Google Ads'), readOnly: true,
		can: [L('نقرا أرقام الحملات كل يوم', 'Read campaign numbers every day')], cannot: [L('ننشئ أو نعدل أي حملة. الربط ده قراءة بس في كودنا', 'Create or change any campaign. This connection is read-only in our code')],
		need: [L('حساب Google Ads', 'A Google Ads account'), L('مشروع Google Cloud', 'A Google Cloud project')],
		steps: [
			{ text: L('اعمل مشروع في Google Cloud وفعّل Google Ads API. الـ developer token القديم اتلغى في سبتمبر 2026، فلو شرح طلبه منك اتجاهله.', 'Create a Google Cloud project and enable the Google Ads API. The old developer token was retired in September 2026, so ignore any guide that asks for one.'), link: 'https://developers.google.com/google-ads/api/docs/api-policy/access-levels' },
			{ text: L('اعمل بيانات دخول OAuth وهات منها Client ID وClient secret.', 'Create OAuth credentials and take the Client ID and Client secret.'), link: 'https://console.cloud.google.com/apis/credentials' },
			{ text: L('هات Refresh token للحساب اللي بيشوف الإعلانات، بصلاحية adwords.', 'Get a refresh token for the account that sees the ads, with the adwords scope.'), link: 'https://developers.google.com/google-ads/api/docs/oauth/overview' },
		],
		fields: [
			{ key: 'clientId', label: 'Client ID', required: true, what: L('اسم تطبيقك عند جوجل.', 'Your app\'s name at Google.'), where: L('من بيانات الدخول في Google Cloud.', 'In the credentials page of Google Cloud.') },
			{ key: 'clientSecret', label: 'Client secret', secret: true, required: true, what: L('كلمة سر التطبيق.', 'The app\'s secret.'), where: L('نفس المكان.', 'Same place.') },
			{ key: 'refreshToken', label: 'Refresh token', secret: true, required: true, what: L('بيجدد الدخول لوحده.', 'Renews access on its own.'), where: L('من الخطوة 3.', 'From step 3.') },
			{ key: 'customerId', label: L('رقم العميل', 'Customer ID'), required: true, what: L('10 أرقام، زي 123-456-7890.', '10 digits, like 123-456-7890.'), where: L('فوق في صفحة Google Ads.', 'At the top of the Google Ads page.') },
			{ key: 'loginCustomerId', label: L('رقم حساب المدير (لو فيه)', 'Manager account ID (if any)'), what: L('لو حسابك تحت حساب مدير.', 'If your account sits under a manager account.'), where: L('فوق في صفحة حساب المدير.', 'At the top of the manager account page.') },
		],
	},
	tiktok: {
		name: L('إعلانات تيك توك', 'TikTok Ads'), readOnly: true, unverified: L('صفحات تيك توك الرسمية ما اتفتحتش معانا، فالربط ده مكتوب من غير مراجعة ومحتاج تجربة على حساب حقيقي.', 'TikTok\'s official pages did not open for us, so this connection was written without review and needs testing on a real account.'),
		can: [L('نقرا أرقام الحملات كل يوم', 'Read campaign numbers every day')], cannot: [L('ننشئ أو نعدل أي حملة', 'Create or change any campaign')],
		need: [L('حساب TikTok for Business', 'A TikTok for Business account'), L('تطبيق على بوابة المطورين', 'An app on the developer portal')],
		steps: [{ text: L('اعمل تطبيق على بوابة تيك توك بصلاحية قراءة التقارير، وهات المفتاح ورقم المعلن.', 'Create an app on the TikTok portal with report-reading permission, and get the token and advertiser ID.'), link: 'https://business-api.tiktok.com/portal/docs' }],
		fields: [
			{ key: 'accessToken', label: L('المفتاح (Access token)', 'Access token'), secret: true, required: true, what: L('بيسمح للسيرفر يقرا الأرقام.', 'Lets the server read the numbers.'), where: L('من تطبيقك على البوابة.', 'From your app on the portal.') },
			{ key: 'advertiserId', label: L('رقم المعلن', 'Advertiser ID'), required: true, what: L('رقم حساب الإعلانات.', 'The ad account number.'), where: L('من مدير إعلانات تيك توك.', 'In TikTok Ads Manager.') },
		],
	},
});

export const settingsFields = () => [
	{ key: 'dailyCapMinor', label: L('سقف الصرف اليومي', 'Daily spending cap'), money: true, main: true, what: L('أقصى مبلغ لكل الحملات في اليوم. المنصة ممكن تصرف أعلى من ميزانية اليوم بـ25%، وإحنا بنحسبها.', 'The most all campaigns may spend in a day. A platform may spend up to 25% over a day\'s budget, and we count that in.') },
	{ key: 'monthlyCapMinor', label: L('سقف الصرف الشهري', 'Monthly spending cap'), money: true, main: true, what: L('أقصى مبلغ في الشهر كله.', 'The most for the whole month.') },
	{ key: 'currency', label: L('العملة', 'Currency'), main: true, options: ['EGP', 'SAR', 'AED', 'QAR', 'MAD', 'USD', 'EUR', 'GBP'], what: L('لازم تبقى نفس عملة حساب الإعلانات.', 'Must match the ad account\'s currency.') },
	{ key: 'cpaSharePct', label: L('نسبة المكسب اللي تقبل تصرفها على الإعلان', 'Share of profit you accept to spend on ads'), unit: '%', main: true, what: L('لو مكسبك 100 والنسبة 50، يبقى أقصى تكلفة للبيعة 50.', 'If your profit is 100 and the share is 50, the most a sale may cost is 50.') },
	{ key: 'aiMonthlyCapUsd', label: L('سقف المساعد في الشهر', 'Monthly assistant cap'), unit: L('دولار', 'USD'), main: true, what: L('المساعد بيقف لما يوصل للرقم ده.', 'The assistant stops when it reaches this amount.') },
	{ key: 'approvalMinutes', label: L('صلاحية الموافقة', 'Approval valid for'), unit: L('دقيقة', 'minutes'), what: L('بعد المدة دي لازم تراجع من جديد.', 'After this time you must review again.') },
	{ key: 'maxBudgetRaisePct', label: L('أقصى زيادة للميزانية في المرة', 'Largest budget raise at once'), unit: '%', what: L('الزيادة الكبيرة بترجع الحملة للتعلم.', 'A big raise sends the campaign back to learning.') },
	{ key: 'learningDays', label: L('فترة التعلم', 'Learning period'), unit: L('يوم', 'days'), what: L('مفيش زيادة قبلها.', 'No raise before it ends.') },
	{ key: 'eventsPerAdSetWeek', label: L('نتايج مطلوبة لكل مجموعة في الأسبوع', 'Results needed per ad set per week'), what: L('ميتا بتقول حوالي 50.', 'Meta says about 50.') },
	{ key: 'minDaysForVerdict', label: L('أقل عدد أيام قبل الحكم', 'Fewest days before a verdict'), unit: L('يوم', 'days'), what: L('قبلها التوصية "استنى".', 'Before that the advice is "wait".') },
	{ key: 'minClicksForVerdict', label: L('أقل عدد ضغطات قبل الحكم', 'Fewest clicks before a verdict'), what: L('قبلها التوصية "استنى".', 'Before that the advice is "wait".') },
	{ key: 'minImpressionsForVerdict', label: L('أقل عدد ظهور قبل الحكم', 'Fewest impressions before a verdict'), what: L('قبلها التوصية "استنى".', 'Before that the advice is "wait".') },
	{ key: 'lowCtrPct', label: L('نسبة ضغط ضعيفة', 'Low click rate'), unit: '%', what: L('أقل منها بنقولك غيّر الإعلان.', 'Below it we tell you to change the ad.') },
	{ key: 'lowLandingRatePct', label: L('نسبة وصول للصفحة ضعيفة', 'Low landing rate'), unit: '%', what: L('أقل منها بنقولك الصفحة بطيئة.', 'Below it we tell you the page is slow.') },
	{ key: 'lowConversionPct', label: L('نسبة شراء ضعيفة', 'Low purchase rate'), unit: '%', what: L('أقل منها بنقولك الصفحة مش مقنعة.', 'Below it we tell you the page does not convince.') },
	{ key: 'platformOverspendPct', label: L('زيادة المنصة المحتملة في اليوم', 'Possible daily platform overspend'), unit: '%', what: L('ميتا بتقول لحد 25%.', 'Meta says up to 25%.') },
];
