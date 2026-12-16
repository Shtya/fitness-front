/**
 * The WhatsApp API answers errors in English. On the Arabic page those texts reached the user
 * as-is ("WhatsApp account is not connected"), so this maps the common ones to Arabic.
 * Unknown texts are left untouched.
 */

const EXACT_AR = new Map([
	['WhatsApp account is not connected', 'حساب واتساب مش متصل دلوقتي. افتح الإعدادات واربطه تاني.'],
	['WhatsApp is not connected right now', 'واتساب مش متصل دلوقتي. جرّب تاني بعد شوية.'],
	['WhatsApp is not connected', 'واتساب مش متصل دلوقتي. جرّب تاني بعد شوية.'],
	['Too many messages. Please wait a moment before sending again.', 'رسايل كتير ورا بعض. استنى لحظة وابعت تاني.'],
	['WhatsApp send access denied', 'مش مسموح لك تبعت من الحساب ده.'],
	['WhatsApp send/sync access denied', 'مش مسموح لك تبعت أو تحدّث من الحساب ده.'],
	['WhatsApp account access denied', 'مش مسموح لك تفتح حساب الواتساب ده.'],
	['WhatsApp access denied', 'مش مسموح لك تعمل ده.'],
	['WhatsApp conversation access denied', 'مش مسموح لك تفتح المحادثة دي.'],
	['WhatsApp reaction access denied', 'مش مسموح لك تتفاعل على الرسايل هنا.'],
	['WhatsApp message action access denied', 'مش مسموح لك تعمل ده على الرسالة.'],
	['WhatsApp forwarding access denied', 'مش مسموح لك تعيد توجيه الرسايل.'],
	['WhatsApp delete access denied', 'مش مسموح لك تمسح الرسايل.'],
	['WhatsApp conversation not found', 'المحادثة دي مش موجودة.'],
	['WhatsApp message not found', 'الرسالة دي مش موجودة.'],
	['WhatsApp attachment not found', 'الملف ده مش موجود.'],
	['WhatsApp media is not available', 'الملف ده مش متاح دلوقتي.'],
	['WhatsApp account not found', 'حساب الواتساب ده مش موجود.'],
	['WhatsApp group not found', 'الجروب ده مش موجود.'],
	['WhatsApp status not found', 'الحالة دي مش موجودة.'],
	['Message text is required', 'اكتب رسالة الأول.'],
	['Media fileId is required', 'الملف ما اترفعش. جرّب تاني.'],
	['Invalid media fileId', 'الملف ما اترفعش صح. جرّب تاني.'],
	['Some selected messages were not found in this chat', 'شوية من الرسايل اللي اخترتها مش موجودة في المحادثة دي.'],
	['Select at least one message', 'اختار رسالة واحدة على الأقل.'],
	['You can share at most 40 messages at once', 'تقدر تشارك 40 رسالة بالكتير مرة واحدة.'],
	['Scheduled time must be at least 1 minute in the future', 'وقت الجدولة لازم يكون بعد دقيقة على الأقل من دلوقتي.'],
	['Original message not found', 'الرسالة الأصلية مش موجودة.'],
	['Original message is not available to forward', 'الرسالة الأصلية مش متاحة لإعادة التوجيه.'],
	['Message is unavailable for reactions', 'مينفعش تتفاعل على الرسالة دي.'],
	['No phone number is known for this chat', 'مفيش رقم تليفون معروف للمحادثة دي.'],
	['Not a phone number', 'ده مش رقم تليفون.'],
	['Unsupported audio format', 'نوع الصوت ده مش مدعوم.'],
	['A group with this name already exists in this chat', 'فيه مجموعة بنفس الاسم في المحادثة دي.'],
	['Message failed', 'الرسالة ما اتبعتتش.'],
	['Network Error', 'مفيش اتصال بالإنترنت.'],
]);

/** "WhatsApp account permission denied: canAssign" and similar. */
const PREFIX_AR = [
	['WhatsApp account permission denied', 'مش مسموح لك تعمل ده على حساب الواتساب ده.'],
	['timeout of ', 'السيرفر اتأخر في الرد. جرّب تاني.'],
];

export function translateWhatsAppServerError(message, locale) {
	if (locale !== 'ar' || typeof message !== 'string') return message;
	const text = message.trim();
	if (!text) return message;
	const exact = EXACT_AR.get(text);
	if (exact) return exact;
	for (const [prefix, arabic] of PREFIX_AR) {
		if (text.startsWith(prefix)) return arabic;
	}
	return message;
}

/**
 * Rewrites `error.response.data.message` (string or list) and `error.message` in place on
 * WhatsApp requests, so every toast that shows the server text shows it in Arabic.
 */
export function localizeWhatsAppError(error, locale) {
	if (locale !== 'ar' || !error) return error;
	const url = String(error.config?.url || '');
	if (!url.includes('/whatsapp')) return error;
	const data = error.response?.data;
	if (data && typeof data === 'object') {
		if (Array.isArray(data.message)) {
			data.message = data.message.map(item => translateWhatsAppServerError(item, locale));
		} else if (typeof data.message === 'string') {
			data.message = translateWhatsAppServerError(data.message, locale);
		}
	}
	if (typeof error.message === 'string') {
		const translated = translateWhatsAppServerError(error.message, locale);
		if (translated !== error.message) {
			try {
				error.message = translated;
			} catch {
				/* read-only message */
			}
		}
	}
	return error;
}
