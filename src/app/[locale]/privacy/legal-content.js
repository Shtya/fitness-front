export const LEGAL_META = {
	privacy: {
		en: {
			title: 'Privacy Policy | So7baFit',
			description:
				'How So7baFit collects, uses, stores, and protects personal and business data across our fitness coaching platform.',
		},
		ar: {
			title: 'سياسة الخصوصية | So7baFit',
			description:
				'كيف تجمع So7baFit البيانات الشخصية وبيانات الأعمال وتستخدمها وتخزّنها وتحميها عبر منصة التدريب والتغذية.',
		},
	},
	policy: {
		en: {
			title: 'Terms & Policy | So7baFit',
			description:
				'Terms of use and platform policy for So7baFit — the fitness coaching platform for gyms, coaches, and clients.',
		},
		ar: {
			title: 'الشروط والسياسة | So7baFit',
			description:
				'شروط الاستخدام وسياسة المنصة لـ So7baFit — منصة التدريب والتغذية للصالات والمدربين والعملاء.',
		},
	},
	deleteAccount: {
		en: {
			title: 'Delete your account | So7baFit',
			description: 'How to delete your So7baFit account and the data linked to it, from the app or by email.',
		},
		ar: {
			title: 'حذف حسابك | So7baFit',
			description: 'طريقة حذف حسابك في So7baFit والبيانات المرتبطة به، من التطبيق أو بالبريد الإلكتروني.',
		},
	},
};

export const PRIVACY_CONTENT = {
	en: {
		eyebrow: 'Legal',
		title: 'Privacy Policy',
		updated: 'Last updated: August 15, 2026',
		intro:
			'So7baFit (“we”, “us”, “our”) operates a fitness coaching platform for gyms, coaches, and clients. This Privacy Policy explains what data we collect, why we collect it, and how we protect it when you use so7bafit.com and related services (including WhatsApp integrations and optional Gmail / Email Memo).',
		sections: [
			{
				heading: '1. Who we are',
				body: [
					'So7baFit provides software for workout plans, nutrition tracking, client management, messaging (including Meta WhatsApp Cloud API and related channels), billing, and progress analytics.',
					'Contact: info@so7bafit.com',
				],
			},
			{
				heading: '2. Data we collect',
				body: [
					'Account data: name, email, phone, role (coach, client, admin), password hashes, and profile details.',
					'Business data: gym/brand settings, client lists, workout and nutrition plans, messages, forms, payments/subscription metadata, and usage logs.',
					'Technical data: IP address, device/browser info, cookies or similar identifiers, and approximate location derived from IP when needed for security.',
					'Communications: support emails, demo requests, and messages sent through integrated channels you connect (e.g. WhatsApp).',
					'Gmail (optional Email Memo): if you connect Gmail, we receive your Gmail address, OAuth tokens, and read-only access to email messages you receive, so we can generate memos and send WhatsApp summaries you enable. We do not send, delete, or modify Gmail messages.',
				],
			},
			{
				heading: '3. How we use data',
				body: [
					'Provide and improve the platform (plans, nutrition, CRM, billing, reports).',
					'Authenticate users, secure accounts, and prevent abuse.',
					'Send service notifications (reminders, updates, billing notices) you enable.',
					'Operate messaging features you configure (e.g. WhatsApp templates and inbox) on your behalf.',
					'Comply with legal obligations and enforce our Terms & Policy.',
				],
			},
			{
				heading: '4. WhatsApp, Gmail & third-party services',
				body: [
					'If you connect Meta WhatsApp or similar providers, message content and phone numbers are processed according to that provider’s terms and your configuration.',
					'Email Memo uses Google OAuth with the Gmail readonly scope. We read connected inbox messages only to summarize them with AI and, if you enabled it, forward a short memo to your WhatsApp. You can disconnect Gmail at any time in the Email Memo page; that stops new reads and we stop using that mailbox. You may also revoke access in your Google Account permissions.',
					'Gmail message content is used only to operate Email Memo. We do not sell it, use it for ads, or access Gmail accounts you did not connect.',
					'We do not sell your client message content. We process it to deliver the features you enable.',
					'Payment processors, hosting, email, Google, and analytics providers may process limited data as processors under their own policies.',
				],
			},
			{
				heading: '5. Sharing',
				body: [
					'We share data with service providers who help us run So7baFit (hosting, email, payments, messaging APIs), under confidentiality and processing limits.',
					'We may disclose information if required by law, or to protect rights, safety, and security.',
					'We do not sell personal data.',
				],
			},
			{
				heading: '6. Retention & security',
				body: [
					'We retain account and business data while your account is active and as needed for legal, billing, or security purposes.',
					'We use encryption in transit, access controls, and credential protection. No method is 100% secure; please use strong passwords and limit staff access.',
				],
			},
			{
				heading: '7. Your choices & rights',
				body: [
					'You may access, update, or request deletion of your account data by contacting info@so7bafit.com, subject to legal and operational limits (e.g. billing records).',
					'Coaches/admins are responsible for lawful collection of their clients’ data and for obtaining any required consents.',
					'You can disable optional cookies where we provide controls, and unsubscribe from non-essential marketing emails.',
				],
			},
			{
				heading: '8. Children',
				body: [
					'So7baFit is intended for adults and professional fitness businesses. We do not knowingly collect data from children under 16. Contact us if you believe a minor’s data was submitted.',
				],
			},
			{
				heading: '9. Changes',
				body: [
					'We may update this Privacy Policy. We will change the “Last updated” date and, when appropriate, notify account owners through the product or email.',
				],
			},
			{
				heading: '10. Contact',
				body: [
					'Privacy questions: info@so7bafit.com',
					'Website: https://so7bafit.com',
				],
			},
		],
		relatedLabel: 'Also see',
		relatedHref: '/policy',
		relatedName: 'Terms & Policy',
		home: 'Back to home',
	},
	ar: {
		eyebrow: 'قانوني',
		title: 'سياسة الخصوصية',
		updated: 'آخر تحديث: 15 أغسطس 2026',
		intro:
			'تشغّل So7baFit («نحن») منصة تدريب وتغذية للصالات والمدربين والعملاء. توضّح سياسة الخصوصية هذه البيانات التي نجمعها ولماذا وكيف نحميها عند استخدامك لـ so7bafit.com والخدمات المرتبطة (بما فيها تكاملات واتساب وميزة مذكرة البريد / Gmail الاختيارية).',
		sections: [
			{
				heading: '1. من نحن',
				body: [
					'توفّر So7baFit برمجيات لخطط التمارين والتغذية وإدارة العملاء والمراسلة (بما في ذلك Meta WhatsApp Cloud API والقنوات ذات الصلة) والفوترة وتحليلات التقدم.',
					'للتواصل: info@so7bafit.com',
				],
			},
			{
				heading: '2. البيانات التي نجمعها',
				body: [
					'بيانات الحساب: الاسم، البريد، الهاتف، الدور (مدرب، عميل، مسؤول)، كلمات المرور المشفّرة، وبيانات الملف الشخصي.',
					'بيانات الأعمال: إعدادات الصالة/العلامة، قوائم العملاء، خطط التمارين والتغذية، الرسائل، النماذج، بيانات الاشتراك/الدفع، وسجلات الاستخدام.',
					'بيانات تقنية: عنوان IP، معلومات الجهاز/المتصفح، ملفات تعريف الارتباط أو معرّفات مشابهة، وموقع تقريبي عند الحاجة للأمان.',
					'التواصل: رسائل الدعم وطلبات العرض التجريبي والرسائل عبر القنوات التي تربطها (مثل واتساب).',
					'Gmail (مذكرة البريد اختيارية): إذا ربطت Gmail نستلم عنوان بريدك ورموز OAuth وصلاحية قراءة الرسائل الواردة فقط، لإنشاء مذكرات وإرسال ملخص واتساب إذا فعّلت ذلك. لا نرسل ولا نحذف ولا نعدّل رسائل Gmail.',
				],
			},
			{
				heading: '3. كيف نستخدم البيانات',
				body: [
					'تقديم المنصة وتحسينها (الخطط، التغذية، إدارة العملاء، الفوترة، التقارير).',
					'المصادقة وتأمين الحسابات ومنع إساءة الاستخدام.',
					'إرسال إشعارات الخدمة التي تفعّلها (تذكيرات، تحديثات، فوترة).',
					'تشغيل ميزات المراسلة التي تضبطها (مثل قوالب واتساب وصندوق الوارد) نيابةً عنك.',
					'الامتثال للالتزامات القانونية وتطبيق الشروط والسياسة.',
				],
			},
			{
				heading: '4. واتساب وGmail وخدمات الطرف الثالث',
				body: [
					'عند ربط Meta WhatsApp أو مزوّدين مشابهين، تُعالَج محتوى الرسائل وأرقام الهواتف وفق شروط المزوّد وإعداداتك.',
					'مذكرة البريد تستخدم Google OAuth بنطاق قراءة Gmail فقط. نقرأ الرسائل في الصندوق المرتبط لتلخيصها بالذكاء الاصطناعي، وإذا فعّلت ذلك نرسل مذكرة قصيرة إلى واتساب. يمكنك فصل Gmail في أي وقت من صفحة مذكرة البريد؛ يتوقف حينها القراءة الجديدة. يمكنك أيضاً إلغاء الصلاحية من أذونات حساب Google.',
					'محتوى رسائل Gmail يُستخدم لتشغيل مذكرة البريد فقط. لا نبيعه ولا نستخدمه للإعلانات ولا نصل إلى حسابات Gmail التي لم تربطها.',
					'لا نبيع محتوى رسائل عملائك. نعالجه لتقديم الميزات التي تفعّلها.',
					'قد يعالج مزوّدو الدفع والاستضافة والبريد وGoogle والتحليلات بيانات محدودة كمعالجين وفق سياساتهم.',
				],
			},
			{
				heading: '5. المشاركة',
				body: [
					'نشارك البيانات مع مزوّدي خدمات يساعدوننا على تشغيل So7baFit (استضافة، بريد، مدفوعات، واجهات مراسلة) ضمن حدود السرية والمعالجة.',
					'قد نفصح عن معلومات إذا اقتضى القانون، أو لحماية الحقوق والسلامة والأمان.',
					'لا نبيع البيانات الشخصية.',
				],
			},
			{
				heading: '6. الاحتفاظ والأمان',
				body: [
					'نحتفظ ببيانات الحساب والأعمال طالما الحساب نشط، وحسب الحاجة لأغراض قانونية أو فوترة أو أمان.',
					'نستخدم التشفير أثناء النقل وضوابط الوصول وحماية بيانات الاعتماد. لا توجد وسيلة آمنة بنسبة 100٪؛ استخدم كلمات مرور قوية وقيّد صلاحيات الفريق.',
				],
			},
			{
				heading: '7. خياراتك وحقوقك',
				body: [
					'يمكنك طلب الوصول إلى بيانات حسابك أو تحديثها أو حذفها عبر info@so7bafit.com، مع مراعاة الحدود القانونية والتشغيلية (مثل سجلات الفوترة).',
					'المدربون/المسؤولون مسؤولون عن جمع بيانات عملائهم بشكل قانوني والحصول على أي موافقات مطلوبة.',
					'يمكنك تعطيل ملفات تعريف الارتباط الاختيارية حيث نوفر عناصر تحكم، وإلغاء الاشتراك من رسائل التسويق غير الأساسية.',
				],
			},
			{
				heading: '8. الأطفال',
				body: [
					'So7baFit موجّهة للبالغين وأعمال اللياقة المهنية. لا نجمع عن قصد بيانات لمن هم دون 16 عامًا. تواصل معنا إذا اعتقدت أن بيانات قاصر قد أُرسلت.',
				],
			},
			{
				heading: '9. التغييرات',
				body: [
					'قد نحدّث سياسة الخصوصية. سنغيّر تاريخ «آخر تحديث» وعند الحاجة نُشعر مالكي الحسابات عبر المنتج أو البريد.',
				],
			},
			{
				heading: '10. التواصل',
				body: [
					'أسئلة الخصوصية: info@so7bafit.com',
					'الموقع: https://so7bafit.com',
				],
			},
		],
		relatedLabel: 'انظر أيضًا',
		relatedHref: '/policy',
		relatedName: 'الشروط والسياسة',
		home: 'العودة للرئيسية',
	},
};

export const POLICY_CONTENT = {
	en: {
		eyebrow: 'Legal',
		title: 'Terms & Policy',
		updated: 'Last updated: July 30, 2026',
		intro:
			'These Terms & Policy (“Terms”) govern access to and use of So7baFit’s websites, apps, and services. By creating an account or using So7baFit, you agree to these Terms.',
		sections: [
			{
				heading: '1. The service',
				body: [
					'So7baFit is a software platform for fitness businesses and coaches to manage clients, workouts, nutrition, messaging, forms, reports, and billing.',
					'Features may change as we improve the product. Some capabilities (e.g. WhatsApp) depend on third-party platforms and your own credentials/approvals.',
				],
			},
			{
				heading: '2. Accounts & eligibility',
				body: [
					'You must provide accurate registration information and keep credentials confidential.',
					'Account owners are responsible for activity under their workspace, including staff and invited users.',
					'You must be legally able to enter a contract and use the service for lawful fitness-business purposes.',
				],
			},
			{
				heading: '3. Acceptable use',
				body: [
					'Do not misuse the platform: no spam, harassment, illegal content, scraping, reverse engineering, or attempts to breach security.',
					'Do not use messaging integrations to send unlawful, deceptive, or unsolicited bulk messages in violation of Meta/WhatsApp or local telecom rules.',
					'Do not upload malware or content that infringes others’ rights.',
				],
			},
			{
				heading: '4. Client & health content',
				body: [
					'Workout and nutrition plans are tools for professionals and clients; So7baFit is not a medical provider and does not give medical advice.',
					'Users are responsible for the accuracy and suitability of plans, advice, and messages they create or send.',
					'Obtain any consents required to store and message client personal data.',
				],
			},
			{
				heading: '5. Subscriptions & payments',
				body: [
					'Paid plans are billed according to the pricing and cycle shown at purchase. Fees are generally non-refundable except where required by law or stated otherwise.',
					'We may suspend access for failed payments or policy violations after notice when reasonable.',
				],
			},
			{
				heading: '6. Intellectual property',
				body: [
					'So7baFit and its branding, software, and documentation remain our property (or our licensors’).',
					'You retain rights to content you upload (plans, media, client records you own). You grant us a limited license to host and process that content to operate the service.',
				],
			},
			{
				heading: '7. Third-party services',
				body: [
					'Integrations (WhatsApp/Meta, Google Gmail OAuth, payment gateways, etc.) are subject to those providers’ terms. Outages or policy changes by them are outside our full control.',
					'You are responsible for configuring tokens, webhooks, and template compliance correctly.',
				],
			},
			{
				heading: '8. Disclaimers & liability',
				body: [
					'The service is provided “as is” to the fullest extent permitted by law.',
					'We are not liable for indirect, incidental, or consequential damages, or for fitness outcomes, messaging delivery failures by third parties, or data loss beyond reasonable backups.',
					'Our aggregate liability for claims relating to the service is limited to fees you paid us for the three months before the claim, where legally allowed.',
				],
			},
			{
				heading: '9. Termination',
				body: [
					'You may stop using So7baFit and request account closure.',
					'We may suspend or terminate access for material breach, abuse, or legal risk. We will try to provide notice when practical.',
					'After termination, we may delete or anonymize data per our Privacy Policy, except records we must retain.',
				],
			},
			{
				heading: '10. Changes & contact',
				body: [
					'We may update these Terms. Continued use after the updated date means you accept the changes, unless applicable law requires otherwise.',
					'Questions: info@so7bafit.com · https://so7bafit.com',
				],
			},
		],
		relatedLabel: 'Also see',
		relatedHref: '/privacy',
		relatedName: 'Privacy Policy',
		home: 'Back to home',
	},
	ar: {
		eyebrow: 'قانوني',
		title: 'الشروط والسياسة',
		updated: 'آخر تحديث: 30 يوليو 2026',
		intro:
			'تحكم هذه الشروط والسياسة («الشروط») الوصول إلى مواقع وتطبيقات وخدمات So7baFit واستخدامها. بإنشاء حساب أو استخدام So7baFit فإنك توافق على هذه الشروط.',
		sections: [
			{
				heading: '1. الخدمة',
				body: [
					'So7baFit منصة برمجية لأعمال اللياقة والمدربين لإدارة العملاء والتمارين والتغذية والمراسلة والنماذج والتقارير والفوترة.',
					'قد تتغير الميزات مع تطوير المنتج. بعض القدرات (مثل واتساب) تعتمد على منصات طرف ثالث وبيانات الاعتماد/الموافقات الخاصة بك.',
				],
			},
			{
				heading: '2. الحسابات والأهلية',
				body: [
					'يجب تقديم معلومات تسجيل دقيقة والحفاظ على سرية بيانات الدخول.',
					'مالكو الحسابات مسؤولون عن النشاط داخل مساحة عملهم، بما في ذلك الموظفون والمدعوون.',
					'يجب أن تكون قادرًا قانونًا على التعاقد واستخدام الخدمة لأغراض أعمال لياقة مشروعة.',
				],
			},
			{
				heading: '3. الاستخدام المقبول',
				body: [
					'لا تُسئ استخدام المنصة: لا رسائل مزعجة ولا مضايقة ولا محتوى غير قانوني ولا استخراج بيانات ولا هندسة عكسية ولا محاولات اختراق.',
					'لا تستخدم تكاملات المراسلة لإرسال رسائل غير قانونية أو مضللة أو جماعية غير مرغوبة بما يخالف قواعد Meta/واتساب أو قوانين الاتصالات المحلية.',
					'لا ترفع برمجيات خبيثة أو محتوى ينتهك حقوق الغير.',
				],
			},
			{
				heading: '4. محتوى العملاء والصحة',
				body: [
					'خطط التمارين والتغذية أدوات للمحترفين والعملاء؛ So7baFit ليست مقدّم رعاية طبية ولا تقدّم استشارة طبية.',
					'المستخدمون مسؤولون عن دقة وملاءمة الخطط والنصائح والرسائل التي ينشئونها أو يرسلونها.',
					'احصل على أي موافقات مطلوبة لتخزين بيانات العملاء ومراسلتهم.',
				],
			},
			{
				heading: '5. الاشتراكات والمدفوعات',
				body: [
					'تُفوتر الخطط المدفوعة وفق التسعير والدورة الظاهرة عند الشراء. الرسوم عامةً غير قابلة للاسترداد إلا حيث يقتضي القانون أو يُنص على خلاف ذلك.',
					'قد نعلّق الوصول عند فشل الدفع أو مخالفة السياسة بعد إشعار معقول عند الإمكان.',
				],
			},
			{
				heading: '6. الملكية الفكرية',
				body: [
					'تظل So7baFit وعلامتها وبرمجياتها ووثائقها ملكًا لنا (أو لمرخّصينا).',
					'تحتفظ بحقوق المحتوى الذي ترفعه (الخطط، الوسائط، سجلات العملاء التي تملكها). وتمنحنا ترخيصًا محدودًا لاستضافة هذا المحتوى ومعالجته لتشغيل الخدمة.',
				],
			},
			{
				heading: '7. خدمات الطرف الثالث',
				body: [
					'التكاملات (واتساب/Meta، Google Gmail OAuth، بوابات الدفع، وغيرها) تخضع لشروط هؤلاء المزوّدين. انقطاعاتهم أو تغيير سياساتهم خارج سيطرتنا الكاملة.',
					'أنت مسؤول عن ضبط الرموز والـ Webhooks والامتثال للقوالب بشكل صحيح.',
				],
			},
			{
				heading: '8. إخلاء المسؤولية والمسؤولية',
				body: [
					'تُقدَّم الخدمة «كما هي» إلى أقصى حد يسمح به القانون.',
					'لسنا مسؤولين عن الأضرار غير المباشرة أو العرضية أو التبعية، أو عن نتائج اللياقة، أو فشل تسليم الرسائل من أطراف ثالثة، أو فقدان البيانات بما يتجاوز النسخ الاحتياطي المعقول.',
					'تقتصر مسؤوليتنا الإجمالية المتعلقة بالخدمة على الرسوم التي دفعتها لنا خلال الثلاثة أشهر السابقة للمطالبة، حيث يسمح القانون.',
				],
			},
			{
				heading: '9. الإنهاء',
				body: [
					'يمكنك التوقف عن استخدام So7baFit وطلب إغلاق الحساب.',
					'قد نعلّق أو ننهي الوصول عند مخالفة جوهرية أو إساءة استخدام أو مخاطر قانونية. سنحاول الإشعار عند الإمكان.',
					'بعد الإنهاء قد نحذف البيانات أو نجهّلها وفق سياسة الخصوصية، باستثناء السجلات الواجب الاحتفاظ بها.',
				],
			},
			{
				heading: '10. التغييرات والتواصل',
				body: [
					'قد نحدّث هذه الشروط. استمرار الاستخدام بعد تاريخ التحديث يعني قبولك للتغييرات، ما لم يقتضِ القانون خلاف ذلك.',
					'للاستفسار: info@so7bafit.com · https://so7bafit.com',
				],
			},
		],
		relatedLabel: 'انظر أيضًا',
		relatedHref: '/privacy',
		relatedName: 'سياسة الخصوصية',
		home: 'العودة للرئيسية',
	},
};

export const DELETE_ACCOUNT_CONTENT = {
	en: {
		eyebrow: 'Account',
		title: 'Delete your So7baFit account',
		updated: 'Last updated: December 16, 2026',
		intro:
			'You can delete your So7baFit account at any time. Deleting it is permanent: the account and the data linked to it are removed from our servers and cannot be recovered.',
		sections: [
			{
				heading: '1. Delete it in the app',
				body: [
					'Open the So7baFit app and sign in.',
					'Go to Profile, scroll to “Privacy & legal”, and tap “Delete my account”.',
					'Confirm with “Delete forever”. Your account is deleted straight away and you are signed out.',
				],
			},
			{
				heading: '2. No access to the app?',
				body: [
					'Email info@so7bafit.com from the address you use to sign in, with the subject “Delete my account”.',
					'We confirm that the request comes from the account owner, then delete the account within 30 days and reply to tell you it is done.',
				],
			},
			{
				heading: '3. What is deleted',
				body: [
					'Your account and profile: name, email, phone, password, and settings.',
					'Your fitness data: body measurements, progress photos, meal logs, nutrition stats, weekly reports, reminders, and favourite recipes.',
					'Messages you sent in chat, and your subscription and payment records in the app.',
				],
			},
			{
				heading: '4. What is kept',
				body: [
					'Conversations stay with your coach, without your messages.',
					'Support reports you sent us are kept without your name or account attached, so we can keep improving the service.',
					'Plans, recipes, and content your gym or coach created remain theirs.',
				],
			},
		],
		relatedLabel: 'Also see',
		relatedHref: '/privacy',
		relatedName: 'Privacy Policy',
		home: 'Back to home',
	},
	ar: {
		eyebrow: 'الحساب',
		title: 'حذف حسابك في So7baFit',
		updated: 'آخر تحديث: 16 ديسمبر 2026',
		intro:
			'تقدر تحذف حسابك في So7baFit في أي وقت. الحذف نهائي: الحساب والبيانات المرتبطة به بتتمسح من خوادمنا ومش ممكن نرجّعها.',
		sections: [
			{
				heading: '1. الحذف من التطبيق',
				body: [
					'افتح تطبيق So7baFit وسجّل دخولك.',
					'روح للملف الشخصي، انزل لقسم «الخصوصية والقانون»، واضغط «حذف حسابي».',
					'أكّد بـ «حذف نهائي». الحساب بيتحذف فورًا وبيتم تسجيل خروجك.',
				],
			},
			{
				heading: '2. مش قادر تدخل التطبيق؟',
				body: [
					'ابعت إيميل لـ info@so7bafit.com من نفس البريد اللي بتسجّل بيه، وعنوانه «حذف حسابي».',
					'بنتأكد إن الطلب من صاحب الحساب، وبعدها بنحذف الحساب خلال 30 يوم ونرد عليك نأكد إنه اتحذف.',
				],
			},
			{
				heading: '3. إيه اللي بيتحذف',
				body: [
					'حسابك وملفك الشخصي: الاسم والبريد والتليفون وكلمة المرور والإعدادات.',
					'بياناتك الرياضية: القياسات وصور التقدّم وسجل الوجبات وإحصائيات التغذية والتقارير الأسبوعية والتذكيرات والوصفات المفضّلة.',
					'الرسائل اللي بعتّها في الشات، وسجلات اشتراكك ومدفوعاتك في التطبيق.',
				],
			},
			{
				heading: '4. إيه اللي بيفضل',
				body: [
					'المحادثة بتفضل عند المدرب، من غير رسايلك.',
					'البلاغات اللي بعتّها للدعم بتفضل من غير اسمك أو حسابك، علشان نحسّن الخدمة.',
					'الخطط والوصفات والمحتوى اللي عمله الجيم أو المدرب بيفضل ملكهم.',
				],
			},
		],
		relatedLabel: 'انظر أيضًا',
		relatedHref: '/privacy',
		relatedName: 'سياسة الخصوصية',
		home: 'العودة للرئيسية',
	},
};
