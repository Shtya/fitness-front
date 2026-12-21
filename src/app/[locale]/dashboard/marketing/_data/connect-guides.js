/** Checked against the official pages on 21 Dec 2026. Button names we could not read there are not quoted. */
export const REVIEWED = '21 ديسمبر 2026';

export const GUIDES = {
	meta: {
		name: 'ميتا (فيسبوك وإنستجرام)',
		can: ['نقرا أرقام الحملات', 'نعمل حملات متوقفة لو فعّلت التعديل', 'ننشر بوست إنستجرام لما تأكد', 'نبعت أحداث القياس لو معاك موافقة الزائر'],
		cannot: ['نشغل حملة أو نزود ميزانية من غير موافقتك', 'نغير طريقة الدفع', 'نعدي سقف الصرف اللي حددته'],
		need: ['حساب إعلانات في محفظة أعمال', 'صفحة فيسبوك لو هتعمل إعلانات', 'صلاحية إدارة على المحفظة'],
		steps: [
			{ text: 'افتح لوحة المطورين واعمل تطبيق من نوع أعمال، واربطه بمحفظة الأعمال بتاعتك.', link: 'https://developers.facebook.com/apps/' },
			{ text: 'من التطبيق: Use cases، بعدها Add use cases، بعدها Ads and monetization، واختار حالة الاستخدام الخاصة بإدارة الإعلانات، واحفظ.', link: 'https://developers.facebook.com/documentation/ads-commerce/ads-ai-connectors/ads-mcp-server/ads-mcp-server-overview' },
			{ text: 'من إعدادات محفظة الأعمال اعمل "مستخدم نظام"، واديله حساب الإعلانات والصفحة.', link: 'https://business.facebook.com/settings/system-users' },
			{ text: 'اعمل مفتاح لمستخدم النظام ده على تطبيقك، بصلاحية ads_read بس في البداية. لإنشاء الحملات زوّد ads_management بعدين.', link: 'https://developers.facebook.com/docs/business-management-apis/system-users/install-apps-and-generate-tokens/' },
			{ text: 'انسخ المفتاح والصقه تحت، ومعاه رقم حساب الإعلانات. المفتاح المؤقت بيخلص بعد 60 يوم.' },
		],
		fields: [
			{ key: 'accessToken', label: 'المفتاح (Access token)', secret: true, required: true, what: 'كلمة سر طويلة بتسمح للسيرفر يقرا حسابك.', where: 'من الخطوة 4.' },
			{ key: 'accountId', label: 'رقم حساب الإعلانات', required: true, what: 'رقم الحساب اللي هنقرا منه، زي act_123.', where: 'من مدير الإعلانات، في رابط الصفحة بعد act=.' },
			{ key: 'appSecret', label: 'App secret (اختياري، أأمن)', secret: true, what: 'بيأكد إن الطلب جاي من تطبيقك.', where: 'من الإعدادات الأساسية للتطبيق.' },
			{ key: 'pageId', label: 'رقم صفحة فيسبوك', what: 'الإعلان بينزل باسمها.', where: 'من بيانات الصفحة.' },
			{ key: 'pixelId', label: 'رقم الـ Pixel', what: 'محتاجه لو البيع على موقع.', where: 'من Events Manager.' },
			{ key: 'igUserId', label: 'رقم حساب إنستجرام الاحترافي', what: 'محتاجه للنشر من هنا.', where: 'من أصول محفظة الأعمال. المفتاح محتاج صلاحية النشر على إنستجرام كمان.' },
			{ key: 'whatsappDatasetId', label: 'رقم Dataset بتاع واتساب', what: 'عشان بيعة واتساب توصل لميتا.', where: 'بيتعمل مرة واحدة على حساب واتساب بيزنس.', link: 'https://developers.facebook.com/documentation/ads-commerce/conversions-api/business-messaging' },
			{ key: 'testEventCode', label: 'كود تجربة الأحداث', what: 'بيخلي الأحداث التجريبية تظهر في التجربة بس.', where: 'من Test events في Events Manager.' },
			{ key: 'version', label: 'نسخة Graph API', what: 'سيبها فاضية وهنستخدم v27.0.', where: 'من سجل التغييرات عند ميتا.' },
		],
	},
	google: {
		name: 'إعلانات جوجل', readOnly: true,
		can: ['نقرا أرقام الحملات كل يوم'], cannot: ['ننشئ أو نعدل أي حملة. الربط ده قراءة بس في كودنا'],
		need: ['حساب Google Ads', 'مشروع Google Cloud'],
		steps: [
			{ text: 'اعمل مشروع في Google Cloud وفعّل Google Ads API. الـ developer token القديم اتلغى في سبتمبر 2026، فلو شرح طلبه منك اتجاهله.', link: 'https://developers.google.com/google-ads/api/docs/api-policy/access-levels' },
			{ text: 'اعمل بيانات دخول OAuth وهات منها Client ID وClient secret.', link: 'https://console.cloud.google.com/apis/credentials' },
			{ text: 'هات Refresh token للحساب اللي بيشوف الإعلانات، بصلاحية adwords.', link: 'https://developers.google.com/google-ads/api/docs/oauth/overview' },
		],
		fields: [
			{ key: 'clientId', label: 'Client ID', required: true, what: 'اسم تطبيقك عند جوجل.', where: 'من بيانات الدخول في Google Cloud.' },
			{ key: 'clientSecret', label: 'Client secret', secret: true, required: true, what: 'كلمة سر التطبيق.', where: 'نفس المكان.' },
			{ key: 'refreshToken', label: 'Refresh token', secret: true, required: true, what: 'بيجدد الدخول لوحده.', where: 'من الخطوة 3.' },
			{ key: 'customerId', label: 'رقم العميل', required: true, what: '10 أرقام، زي 123-456-7890.', where: 'فوق في صفحة Google Ads.' },
			{ key: 'loginCustomerId', label: 'رقم حساب المدير (لو فيه)', what: 'لو حسابك تحت حساب مدير.', where: 'فوق في صفحة حساب المدير.' },
		],
	},
	tiktok: {
		name: 'إعلانات تيك توك', readOnly: true, unverified: 'صفحات تيك توك الرسمية ما اتفتحتش معانا، فالربط ده مكتوب من غير مراجعة ومحتاج تجربة على حساب حقيقي.',
		can: ['نقرا أرقام الحملات كل يوم'], cannot: ['ننشئ أو نعدل أي حملة'],
		need: ['حساب TikTok for Business', 'تطبيق على بوابة المطورين'],
		steps: [{ text: 'اعمل تطبيق على بوابة تيك توك بصلاحية قراءة التقارير، وهات المفتاح ورقم المعلن.', link: 'https://business-api.tiktok.com/portal/docs' }],
		fields: [
			{ key: 'accessToken', label: 'المفتاح (Access token)', secret: true, required: true, what: 'بيسمح للسيرفر يقرا الأرقام.', where: 'من تطبيقك على البوابة.' },
			{ key: 'advertiserId', label: 'رقم المعلن', required: true, what: 'رقم حساب الإعلانات.', where: 'من مدير إعلانات تيك توك.' },
		],
	},
};

export const SETTINGS = [
	{ key: 'dailyCapMinor', label: 'سقف الصرف اليومي', money: true, main: true, what: 'أقصى مبلغ لكل الحملات في اليوم. المنصة ممكن تصرف أعلى من ميزانية اليوم بـ25%، وإحنا بنحسبها.' },
	{ key: 'monthlyCapMinor', label: 'سقف الصرف الشهري', money: true, main: true, what: 'أقصى مبلغ في الشهر كله.' },
	{ key: 'currency', label: 'العملة', main: true, options: ['EGP', 'SAR', 'AED', 'QAR', 'MAD', 'USD', 'EUR', 'GBP'], what: 'لازم تبقى نفس عملة حساب الإعلانات.' },
	{ key: 'cpaSharePct', label: 'نسبة المكسب اللي تقبل تصرفها على الإعلان', unit: '%', main: true, what: 'لو مكسبك 100 والنسبة 50، يبقى أقصى تكلفة للبيعة 50.' },
	{ key: 'aiMonthlyCapUsd', label: 'سقف المساعد في الشهر', unit: 'دولار', main: true, what: 'المساعد بيقف لما يوصل للرقم ده.' },
	{ key: 'approvalMinutes', label: 'صلاحية الموافقة', unit: 'دقيقة', what: 'بعد المدة دي لازم تراجع من جديد.' },
	{ key: 'maxBudgetRaisePct', label: 'أقصى زيادة للميزانية في المرة', unit: '%', what: 'الزيادة الكبيرة بترجع الحملة للتعلم.' },
	{ key: 'learningDays', label: 'فترة التعلم', unit: 'يوم', what: 'مفيش زيادة قبلها.' },
	{ key: 'eventsPerAdSetWeek', label: 'نتايج مطلوبة لكل مجموعة في الأسبوع', what: 'ميتا بتقول حوالي 50.' },
	{ key: 'minDaysForVerdict', label: 'أقل عدد أيام قبل الحكم', unit: 'يوم', what: 'قبلها التوصية "استنى".' },
	{ key: 'minClicksForVerdict', label: 'أقل عدد ضغطات قبل الحكم', what: 'قبلها التوصية "استنى".' },
	{ key: 'minImpressionsForVerdict', label: 'أقل عدد ظهور قبل الحكم', what: 'قبلها التوصية "استنى".' },
	{ key: 'lowCtrPct', label: 'نسبة ضغط ضعيفة', unit: '%', what: 'أقل منها بنقولك غيّر الإعلان.' },
	{ key: 'lowLandingRatePct', label: 'نسبة وصول للصفحة ضعيفة', unit: '%', what: 'أقل منها بنقولك الصفحة بطيئة.' },
	{ key: 'lowConversionPct', label: 'نسبة شراء ضعيفة', unit: '%', what: 'أقل منها بنقولك الصفحة مش مقنعة.' },
	{ key: 'platformOverspendPct', label: 'زيادة المنصة المحتملة في اليوم', unit: '%', what: 'ميتا بتقول لحد 25%.' },
];
