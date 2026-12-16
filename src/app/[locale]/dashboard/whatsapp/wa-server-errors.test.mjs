import assert from 'node:assert/strict';
import test from 'node:test';
import { localizeWhatsAppError, translateWhatsAppServerError } from './wa-server-errors.js';

test('known WhatsApp server errors read in Arabic on the Arabic page', () => {
	assert.equal(
		translateWhatsAppServerError('WhatsApp account is not connected', 'ar'),
		'حساب واتساب مش متصل دلوقتي. افتح الإعدادات واربطه تاني.',
	);
	assert.equal(
		translateWhatsAppServerError('WhatsApp account permission denied: canAssign', 'ar'),
		'مش مسموح لك تعمل ده على حساب الواتساب ده.',
	);
	assert.equal(translateWhatsAppServerError('timeout of 30000ms exceeded', 'ar'), 'السيرفر اتأخر في الرد. جرّب تاني.');
});

test('English page and unknown texts are left as they are', () => {
	assert.equal(translateWhatsAppServerError('WhatsApp account is not connected', 'en'), 'WhatsApp account is not connected');
	assert.equal(translateWhatsAppServerError('Something new', 'ar'), 'Something new');
	assert.equal(translateWhatsAppServerError(undefined, 'ar'), undefined);
});

test('only WhatsApp requests are rewritten, in place', () => {
	const error = {
		message: 'Request failed with status code 400',
		config: { url: '/whatsapp/conversations/x/messages' },
		response: { data: { message: 'WhatsApp account is not connected' } },
	};
	localizeWhatsAppError(error, 'ar');
	assert.equal(error.response.data.message, 'حساب واتساب مش متصل دلوقتي. افتح الإعدادات واربطه تاني.');

	const other = { config: { url: '/billing/plans' }, response: { data: { message: 'Message text is required' } } };
	localizeWhatsAppError(other, 'ar');
	assert.equal(other.response.data.message, 'Message text is required');

	const list = { config: { url: '/whatsapp/x' }, response: { data: { message: ['Select at least one message'] } } };
	localizeWhatsAppError(list, 'ar');
	assert.deepEqual(list.response.data.message, ['اختار رسالة واحدة على الأقل.']);
});
