import { BarChart3, BookOpen, ClipboardList, Home, Lightbulb, Megaphone, PenLine, PlugZap, Users } from 'lucide-react';
import { L } from '../_lib/i18n';

/**
 * Every tab, in journey order. `what` says what the tab is for, `todo` what to do there now,
 * `terms` the words it uses and `lesson` the short lesson that goes with it.
 */
export const TAB_IDS = ['home', 'project', 'plan', 'content', 'campaigns', 'results', 'leads', 'connect', 'learn'];

export const tabs = () => [
	{
		id: 'home', icon: Home, name: L('الرئيسية', 'Overview'), short: L('صرفت كام وتعمل إيه النهارده', 'Spend today and what to do next'),
		what: L('ملخص يومك: صرفت كام، جالك كام عميل، وفي إيه محتاج انتباهك.', 'Your day at a glance: what you spent, how many leads came in, and what needs your attention.'),
		todo: [L('ابدأ بالزرار الكبير "خطوتك الجاية".', 'Start with the big "Your next step" button.'), L('لو في تنبيه أحمر أو أصفر، اضغط عليه وصلّحه الأول.', 'If there is a red or yellow alert, open it and fix it first.')],
		terms: ['budgetCap', 'CPL'], lesson: 'what-is-marketing',
	},
	{
		id: 'project', icon: Lightbulb, name: L('المشروع والبحث', 'Project & research'), short: L('منتجك وعملاؤك ومنافسينك', 'Your product, buyers and competitors'),
		what: L('هنا بتعرّف التطبيق بمنتجك: بتبيع إيه، لمين، بكام، والبيع بيحصل فين. كل الخطوات اللي بعد كده بتتبني على الإجابات دي.', 'Tell the app about your product: what you sell, to whom, for how much, and where the sale happens. Every later step is built on these answers.'),
		todo: [L('جاوب على الأسئلة بالترتيب واحفظ.', 'Answer the questions in order and save.'), L('أهم رقمين: السعر والتكلفة. منهم بنحسب أقصى مبلغ تدفعه في البيعة.', 'The two key numbers are price and cost. From them we work out the most you can pay for a sale.'), L('ضيف 3 معلومات على الأقل عن المنافسين ومشاكل العملاء.', 'Add at least 3 notes about competitors and customer problems.')],
		terms: ['maxCpa', 'CPA'], lesson: 'ideal-customer',
	},
	{
		id: 'plan', icon: ClipboardList, name: L('الخطة', 'Plan'), short: L('خطة 30 يوم: لمين وتقول إيه', '30-day plan: who and what to say'),
		what: L('خطة تسويق لـ30 يوم: تكلم مين، تقول إيه، في أنهي قناة، وتقسم الميزانية إزاي، ومهمة صغيرة لكل يوم.', 'A 30-day marketing plan: who to talk to, what to say, on which channel, how to split the budget, and a small task for every day.'),
		todo: [L('اقرا كل جزء، وعدّل اللي مش مناسب ليك.', 'Read every part and edit whatever does not fit you.'), L('كل تعديل بيتحفظ كنسخة، وتقدر ترجع لأي نسخة قديمة.', 'Every change is saved as a version, and you can go back to any older one.')],
		terms: ['offer', 'funnel'], lesson: 'offer',
	},
	{
		id: 'content', icon: PenLine, name: L('المحتوى', 'Content'), short: L('البوستات ونصوص الإعلانات', 'Posts and ad copy'),
		what: L('كل الكلام اللي هيتنشر: بوستات، نصوص إعلانات، رسايل واتساب وإيميل. كل قطعة بتتفحص وبتستنى موافقتك.', 'Everything that will be published: posts, ad copy, WhatsApp messages and emails. Each piece is checked and waits for your approval.'),
		todo: [L('اكتب قطعة جديدة أو افتح واحدة موجودة.', 'Write a new piece or open an existing one.'), L('راجع التحذيرات، وبعدها وافق عليها عشان تقدر تستخدمها في حملة أو تنشرها.', 'Review the warnings, then approve it so it can be used in a campaign or published.')],
		terms: ['hook', 'CTR'], lesson: 'test-ads',
	},
	{
		id: 'campaigns', icon: Megaphone, name: L('الحملات', 'Campaigns'), short: L('إعلانات مدفوعة بموافقتك', 'Paid ads, only with your approval'),
		what: L('الإعلانات المدفوعة على ميتا. الحملة بتتعمل متوقفة ومش بتصرف حاجة، والتشغيل محتاج موافقة منفصلة منك.', 'Paid ads on Meta. A campaign is created paused and spends nothing; starting it needs a separate approval from you.'),
		todo: [L('اعمل حملة من المعالج خطوة بخطوة.', 'Create a campaign with the step-by-step wizard.'), L('شغّل الفحوصات، وبعدها اعمل الحملة متوقفة على ميتا.', 'Run the checks, then create the campaign paused on Meta.'), L('لما تبقى جاهز، اطلب التشغيل وراجع أقصى صرف قبل ما توافق.', 'When ready, ask to start it and review the most it can spend before you approve.')],
		terms: ['paused', 'learning', 'adset', 'audience'], lesson: 'budget',
	},
	{
		id: 'results', icon: BarChart3, name: L('النتائج', 'Results'), short: L('كسبان ولا خسران؟', 'Winning or losing?'),
		what: L('أرقام إعلاناتك الحقيقية من المنصات المتوصلة، والتوصيات المبنية عليها.', 'Your real ad numbers from the connected platforms, and the recommendations built on them.'),
		todo: [L('بص على الأربع أرقام اللي فوق الأول.', 'Look at the four numbers at the top first.'), L('كل توصية معاها الدليل وحجم البيانات. وافق أو ارفض، والقرار بتاعك.', 'Every recommendation shows its evidence and how much data is behind it. Accept or decline; the decision is yours.'), L('سجّل اللي اتعلمته تحت عشان ترجعله.', 'Note what you learned at the bottom so you can come back to it.')],
		terms: ['CPA', 'ROAS', 'CTR', 'CPC'], lesson: 'read-numbers',
	},
	{
		id: 'leads', icon: Users, name: L('العملاء', 'Leads'), short: L('الناس اللي كلمتك ومرحلة كل واحد', 'People who contacted you, by stage'),
		what: L('لوحة بكل الناس اللي كلموك، مقسومة على مراحل من "جديد" لحد "اشترى".', 'A board with everyone who contacted you, split into stages from "New" to "Bought".'),
		todo: [L('ضيف أي حد سألك، أو هات عملاء واتساب الرسمي.', 'Add anyone who asked you, or bring in contacts from official WhatsApp.'), L('حرّك كل عميل لما يتقدم، وحدد ميعاد متابعة.', 'Move each lead as they progress, and set a follow-up date.'), L('لما حد يشتري، سجّل قيمة البيعة عشان النتايج تتحسب صح.', 'When someone buys, enter the sale value so results are calculated correctly.')],
		terms: ['lead', 'consent', 'ctwa'], lesson: 'follow-up',
	},
	{
		id: 'connect', icon: PlugZap, name: L('الربط والإعدادات', 'Connect & settings'), short: L('سقف الصرف وربط الحسابات', 'Spending caps and accounts'),
		what: L('سقف الصرف، وربط حسابات الإعلانات، وكود القياس لموقعك، وفحص صفحة لجوجل، وسجل كل اللي حصل.', 'Spending caps, ad account connections, the tracking code for your website, a Google page check, and a log of everything that happened.'),
		todo: [L('حدد سقف الصرف اليومي والشهري الأول.', 'Set the daily and monthly spending caps first.'), L('وصّل ميتا للقراءة بس. صلاحية التعديل خطوة لوحدها بعدين.', 'Connect Meta read-only. Edit permission is a separate step later.'), L('المفاتيح بتتشفر على السيرفر ومحدش بيشوفها تاني.', 'Keys are encrypted on the server and never shown again.')],
		terms: ['pixel', 'capi', 'budgetCap', 'utm'], lesson: 'measurement',
	},
	{
		id: 'learn', icon: BookOpen, name: L('اتعلم', 'Learn'), short: L('دروس قصيرة وقاموس', 'Short lessons and a glossary'),
		what: L('دروس من 2 لـ4 دقايق، كل درس فيه مثال من مشروعك وتمرين صغير، وقاموس لكل كلمة في الصفحة.', 'Lessons of 2 to 4 minutes, each with an example from your project and a small exercise, plus a glossary of every term on the page.'),
		todo: [L('ابدأ بالدرس المناسب لخطوتك دلوقتي.', 'Start with the lesson that fits your current step.'), L('اكتب إجابة التمرين وخلّص الدرس.', 'Write your answer to the exercise and finish the lesson.')],
		terms: ['funnel', 'CTR'], lesson: 'what-is-marketing',
	},
];

export const tabName = id => tabs().find(t => t.id === id)?.name || id;
