import { Link2, MessageCircle, Phone } from 'lucide-react';

export function initials(name = '') {
	const parts = String(name).trim().split(/\s+/).filter(Boolean);
	if (!parts.length) return '?';
	return (parts[0][0] + (parts[1]?.[0] || '')).toUpperCase();
}

export function formatTime(value, locale) {
	if (!value) return '';
	try {
		return new Date(value).toLocaleTimeString(locale === 'ar' ? 'ar' : 'en', {
			hour: '2-digit',
			minute: '2-digit',
		});
	} catch {
		return '';
	}
}

export const CUSTOMER_CARE_WINDOW_MS = 24 * 60 * 60 * 1000;

/** Newest sane message timestamp in ms. Handles unix-seconds mistakes. */
export function bestMessageTimestampMs(...values) {
	let best = 0;
	for (const value of values) {
		if (value == null || value === '') continue;
		let ms = new Date(value).getTime();
		if (!Number.isFinite(ms)) continue;
		if (ms > 0 && ms < 1e11) ms *= 1000;
		if (ms < 1e12) continue;
		if (ms > best) best = ms;
	}
	return best;
}

export function isOutboundMessage(m) {
	return String(m?.direction || '').toLowerCase() === 'outbound';
}

/**
 * 24h window = time since the customer's latest message (not ours).
 * Matches left-side bubbles: anything that is not outbound counts as client-side.
 */
export function hasOpenCustomerCareWindow(messages, active) {
	if (active?.canSendFreeform === true || active?.withinCustomerCareWindow === true) return true;

	const now = Date.now();
	let latestClientTs = bestMessageTimestampMs(active?.lastInboundAt);

	for (const m of messages || []) {
		if (isOutboundMessage(m)) continue;
		const ts = bestMessageTimestampMs(m.createdAt, m.providerTimestamp);
		if (ts > latestClientTs) latestClientTs = ts;
	}

	return Boolean(latestClientTs && now - latestClientTs <= CUSTOMER_CARE_WINDOW_MS);
}

export function normalizeMessagesPayload(raw) {
	if (Array.isArray(raw)) {
		return { messages: raw, care: null };
	}
	if (raw && typeof raw === 'object') {
		const messages = Array.isArray(raw.messages) ? raw.messages : [];
		return {
			messages,
			care: {
				canSendFreeform: Boolean(raw.canSendFreeform ?? raw.withinCustomerCareWindow),
				withinCustomerCareWindow: Boolean(raw.withinCustomerCareWindow ?? raw.canSendFreeform),
				requiresTemplate: Boolean(raw.requiresTemplate ?? !(raw.canSendFreeform ?? raw.withinCustomerCareWindow)),
				lastInboundAt: raw.lastInboundAt || null,
				customerCareRemainingMs: Number(raw.customerCareRemainingMs) || 0,
			},
		};
	}
	return { messages: [], care: null };
}

export function mergeConversationCare(conv, care, messages) {
	const open =
		care?.canSendFreeform === true ||
		hasOpenCustomerCareWindow(messages, conv);
	if (!conv) return conv;
	return {
		...conv,
		...(care?.lastInboundAt ? { lastInboundAt: care.lastInboundAt } : {}),
		canSendFreeform: open,
		withinCustomerCareWindow: open,
		requiresTemplate: !open,
		customerCareRemainingMs:
			care?.customerCareRemainingMs ?? conv.customerCareRemainingMs,
	};
}

export function randomVerifyToken() {
	const alphabet = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
	let out = 'so7ba_';
	for (let i = 0; i < 28; i += 1) out += alphabet[Math.floor(Math.random() * alphabet.length)];
	return out;
}

/** Match backend normalizeWaId — E.164 digits without +. */
export function normalizeWaPhone(phone) {
	if (!phone) return null;
	let digits = String(phone).trim().replace(/\D/g, '');
	if (!digits) return null;
	if (digits.startsWith('00')) digits = digits.slice(2);
	if (/^01[0125]\d{8}$/.test(digits)) digits = `20${digits.slice(1)}`;
	if (digits.startsWith('0')) return null;
	if (digits.length < 10 || digits.length > 15) return null;
	return digits;
}

export function parsePlaceholdersInText(text, component) {
	if (!text) return [];
	const named = [...String(text).matchAll(/\{\{\s*([a-zA-Z_][\w]*)\s*\}\}/g)];
	if (named.length) {
		const seen = new Set();
		return named
			.map(m => m[1])
			.filter(k => {
				if (seen.has(k)) return false;
				seen.add(k);
				return true;
			})
			.map(key => ({
				component,
				format: 'named',
				key,
				id: `${component}:named:${key}`,
				label: `${component} · ${key}`,
			}));
	}
	const nums = [
		...new Set(
			[...String(text).matchAll(/\{\{\s*(\d+)\s*\}\}/g)].map(m => Number(m[1])),
		),
	].sort((a, b) => a - b);
	return nums.map(n => ({
		component,
		format: 'positional',
		key: String(n),
		index: n,
		id: `${component}:pos:${n}`,
		label: `${component} · {{${n}}}`,
	}));
}

export function extractTemplatePlaceholders(components = []) {
	const out = [];
	for (const c of components || []) {
		const type = String(c.type || '').toUpperCase();
		if (type === 'BODY' || type === 'HEADER') {
			out.push(...parsePlaceholdersInText(c.text, type));
		}
		if (type === 'BUTTONS' && Array.isArray(c.buttons)) {
			c.buttons.forEach((btn, index) => {
				if (String(btn.type || '').toUpperCase() !== 'URL') return;
				const vars = parsePlaceholdersInText(btn.url, 'BUTTON');
				vars.forEach(v => {
					out.push({
						...v,
						component: 'BUTTON',
						buttonIndex: index,
						urlTemplate: String(btn.url || ''),
						id: `BUTTON:${index}:${v.key}`,
						label: `Button ${index + 1} URL · {{${v.key}}}`,
					});
				});
			});
		}
	}
	return out;
}

/** Meta #132018: dynamic URL button suffix must form a valid https URL. */
export const URL_BUTTON_PARAM_SAFE = /^[A-Za-z0-9\-._~:/?#[\]@!$&'()*+,;=%]+$/;

export function isValidUrlButtonParam(value, urlTemplate = '') {
	const param = String(value || '').trim();
	if (!param) return false;
	if (/\s/.test(param)) return false;
	if (/[^\x00-\x7F]/.test(param)) return false; // no Arabic / emoji / non-ASCII
	if (!URL_BUTTON_PARAM_SAFE.test(param)) return false;
	if (!urlTemplate) return true;
	const filled = String(urlTemplate).replace(/\{\{\s*[\w]+\s*\}\}/g, () => param);
	try {
		const u = new URL(filled);
		return /^https?:$/i.test(u.protocol);
	} catch {
		return false;
	}
}

export function validateTemplateSendValues(placeholders, values, t) {
	const fieldErrors = {};
	for (const p of placeholders || []) {
		const text = String(values[p.id] || '').trim();
		if (!text) {
			fieldErrors[p.id] = t.templateVarRequired;
			continue;
		}
		if (p.component === 'BUTTON' && !isValidUrlButtonParam(text, p.urlTemplate)) {
			fieldErrors[p.id] = t.templateUrlParamInvalid;
		}
	}
	return fieldErrors;
}

export function buildTemplateSendComponents(placeholders, values) {
	if (!placeholders.length) return undefined;
	const bodyParams = [];
	const headerParams = [];
	const buttonGroups = {};

	for (const p of placeholders) {
		const text = String(values[p.id] || '').trim();
		if (!text) continue;
		if (p.component === 'BODY') {
			bodyParams.push(
				p.format === 'named'
					? { type: 'text', parameter_name: p.key, text, _index: p.index || 0 }
					: { type: 'text', text, _index: p.index || 0 },
			);
		} else if (p.component === 'HEADER') {
			headerParams.push(
				p.format === 'named'
					? { type: 'text', parameter_name: p.key, text, _index: p.index || 0 }
					: { type: 'text', text, _index: p.index || 0 },
			);
		} else if (p.component === 'BUTTON') {
			const idx = String(p.buttonIndex ?? 0);
			if (!buttonGroups[idx]) buttonGroups[idx] = [];
			buttonGroups[idx].push({ type: 'text', text });
		}
	}

	const components = [];
	if (headerParams.length) {
		headerParams.sort((a, b) => (a._index || 0) - (b._index || 0));
		components.push({
			type: 'header',
			parameters: headerParams.map(({ type, text, parameter_name }) =>
				parameter_name ? { type, text, parameter_name } : { type, text },
			),
		});
	}
	if (bodyParams.length) {
		bodyParams.sort((a, b) => (a._index || 0) - (b._index || 0));
		components.push({
			type: 'body',
			parameters: bodyParams.map(({ type, text, parameter_name }) =>
				parameter_name ? { type, text, parameter_name } : { type, text },
			),
		});
	}
	Object.keys(buttonGroups)
		.sort((a, b) => Number(a) - Number(b))
		.forEach(index => {
			components.push({
				type: 'button',
				sub_type: 'url',
				index,
				parameters: buttonGroups[index],
			});
		});
	return components.length ? components : undefined;
}

export function templatePreviewText(components = []) {
	const body = (components || []).find(c => String(c.type || '').toUpperCase() === 'BODY');
	return body?.text || '';
}

export function templateHeaderText(components = []) {
	const header = (components || []).find(c => String(c.type || '').toUpperCase() === 'HEADER');
	return header?.text || '';
}

export function templateHeaderFormat(components = []) {
	const header = (components || []).find(c => String(c.type || '').toUpperCase() === 'HEADER');
	return String(header?.format || (header?.text ? 'TEXT' : '')).toUpperCase();
}

export function templateFooterText(components = []) {
	const footer = (components || []).find(c => String(c.type || '').toUpperCase() === 'FOOTER');
	return footer?.text || '';
}

export function templateButtons(components = []) {
	const block = (components || []).find(c => String(c.type || '').toUpperCase() === 'BUTTONS');
	return Array.isArray(block?.buttons) ? block.buttons : [];
}

export function templateHeaderComponent(components = []) {
	return (components || []).find(c => String(c.type || '').toUpperCase() === 'HEADER') || null;
}

export function canEditMetaTemplate(tpl) {
	const status = String(tpl?.status || '').toUpperCase();
	return ['APPROVED', 'REJECTED', 'PAUSED'].includes(status) && Boolean(tpl?.id);
}

export function formFromMetaTemplate(tpl, isAr) {
	const headerFormat = templateHeaderFormat(tpl?.components) || 'NONE';
	const buttons = templateButtons(tpl?.components).map(b => ({
		id: nextButtonId(),
		type: String(b.type || 'QUICK_REPLY').toUpperCase(),
		text: String(b.text || ''),
		url: String(b.url || ''),
		phone_number: String(b.phone_number || ''),
	}));
	return {
		name: String(tpl?.name || ''),
		language: String(tpl?.language || (isAr ? 'ar' : 'en_US')),
		category: String(tpl?.category || 'UTILITY').toUpperCase(),
		headerFormat: ['NONE', 'TEXT', 'IMAGE', 'VIDEO', 'DOCUMENT'].includes(headerFormat)
			? headerFormat
			: 'NONE',
		headerText: templateHeaderText(tpl?.components),
		bodyText: templatePreviewText(tpl?.components),
		footerText: templateFooterText(tpl?.components),
		buttons,
	};
}

export function emptyCreateTemplateForm(isAr) {
	return {
		name: '',
		language: isAr ? 'ar' : 'en_US',
		category: 'UTILITY',
		headerFormat: 'NONE',
		headerText: '',
		bodyText: '',
		footerText: '',
		buttons: [],
	};
}

export function nextButtonId() {
	return `btn_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function assertNumberedVars(text, fieldKey, errors, t) {
	const matches = [...String(text || '').matchAll(/\{\{\s*([^{}]+?)\s*\}\}/g)];
	if (!matches.length) return;
	for (const m of matches) {
		if (!/^\d+$/.test(String(m[1]).trim())) {
			errors[fieldKey] = t.templateVarsMustBeNumbered;
			return;
		}
	}
	const positional = matches.map(m => Number(m[1]));
	const unique = [...new Set(positional)].sort((a, b) => a - b);
	for (let i = 0; i < unique.length; i += 1) {
		if (unique[i] !== i + 1) {
			errors[fieldKey] = t.templateVarsSequential;
			return;
		}
	}
}

export function fillTemplatePlaceholders(text, sendComponents, componentType = 'body') {
	if (!text) return '';
	const list = unwrapTemplateSendComponents(sendComponents);
	const send = list.find(
		c => String(c.type || '').toLowerCase() === componentType.toLowerCase(),
	);
	const params = send?.parameters || [];
	return String(text)
		.replace(/\{\{\s*(\d+)\s*\}\}/g, (_m, n) => {
			const idx = Number(n) - 1;
			return params[idx]?.text != null ? String(params[idx].text) : `{{${n}}}`;
		})
		.replace(/\{\{\s*([a-zA-Z_][\w]*)\s*\}\}/g, (_m, name) => {
			const hit = params.find(p => p?.parameter_name === name);
			return hit?.text != null ? String(hit.text) : `{{${name}}}`;
		});
}

export function unwrapTemplateSendComponents(stored) {
	if (Array.isArray(stored)) return stored;
	if (stored && Array.isArray(stored.send)) return stored.send;
	if (stored && Array.isArray(stored.parameters)) return stored.parameters;
	return [];
}

export function unwrapStoredTemplateButtons(stored) {
	if (stored && Array.isArray(stored.buttons)) return stored.buttons;
	return [];
}

export function resolveTemplateButtons(defComponents, sendComponents) {
	const buttons = templateButtons(defComponents);
	if (!buttons.length) return [];
	const send = unwrapTemplateSendComponents(sendComponents);
	const urlSends = send.filter(
		c =>
			String(c?.type || '').toLowerCase() === 'button' &&
			String(c?.sub_type || '').toLowerCase() === 'url',
	);
	return buttons.map((btn, index) => {
		const type = String(btn?.type || 'QUICK_REPLY').toUpperCase();
		const text = String(btn?.text || '').trim();
		let url = String(btn?.url || '').trim();
		const phone_number = String(btn?.phone_number || '').trim();
		if (type === 'URL' && url.includes('{{')) {
			const sendBtn =
				urlSends.find(s => Number(s.index ?? -1) === index) || urlSends[0];
			const param = String(sendBtn?.parameters?.[0]?.text || '').trim();
			if (param) url = url.replace(/\{\{\s*[\w]+\s*\}\}/g, () => param);
		}
		return { type, text, url, phone_number };
	});
}

export const URL_IN_TEXT_RE =
	/((?:https?:\/\/|www\.)[^\s<]+[^\s<.,:;!?"')\]\}])/gi;

/** Candidate phone-like spans (normalized later). */
export const PHONE_IN_TEXT_RE = /(?:\+?\d[\d\s\-().]{6,22}\d)/g;

export function splitTextWithRichParts(text) {
	const raw = String(text || '');
	if (!raw) return [];

	const hits = [];

	const urlRe = new RegExp(URL_IN_TEXT_RE.source, 'gi');
	let match;
	while ((match = urlRe.exec(raw)) !== null) {
		const value = match[0];
		const href = /^www\./i.test(value) ? `https://${value}` : value;
		hits.push({ type: 'link', value, href, start: match.index, end: match.index + value.length });
	}

	const phoneRe = new RegExp(PHONE_IN_TEXT_RE.source, 'g');
	while ((match = phoneRe.exec(raw)) !== null) {
		const value = match[0];
		const waId = normalizeWaPhone(value);
		if (!waId) continue;
		hits.push({
			type: 'phone',
			value,
			waId,
			start: match.index,
			end: match.index + value.length,
		});
	}

	hits.sort((a, b) => a.start - b.start || b.end - a.start - (a.end - a.start));
	const picked = [];
	let cursor = 0;
	for (const hit of hits) {
		if (hit.start < cursor) continue;
		picked.push(hit);
		cursor = hit.end;
	}

	const parts = [];
	let last = 0;
	for (const hit of picked) {
		if (hit.start > last) parts.push({ type: 'text', value: raw.slice(last, hit.start) });
		parts.push(hit);
		last = hit.end;
	}
	if (last < raw.length) parts.push({ type: 'text', value: raw.slice(last) });
	return parts.length ? parts : [{ type: 'text', value: raw }];
}

const STYLE_TAGS = { '*': 'strong', _: 'em', '~': 'del' };

/** WhatsApp's own marks: *bold*, _italic_, ~crossed out~. */
function whatsAppStyles(text) {
	return text.split(/((?<![\p{L}\p{N}])([*_~])(?=\S)[^\n]*?\S\2(?![\p{L}\p{N}]))/u).reduce((out, part, i) => {
		// split() yields: plain, styled, its mark, plain, …
		if (i % 3 === 0) out.push(part);
		else if (i % 3 === 1) {
			const Tag = STYLE_TAGS[part[0]];
			out.push(<Tag key={i}>{part.slice(1, -1)}</Tag>);
		}
		return out;
	}, []);
}

export function RichMessageText({ text, className = '', onPhoneClick }) {
	const parts = splitTextWithRichParts(text);
	return (
		<span className={className}>
			{parts.map((p, i) => {
				if (p.type === 'link') {
					return (
						<a
							key={`l-${i}`}
							href={p.href}
							target="_blank"
							rel="noopener noreferrer"
							className="break-all font-semibold underline underline-offset-2"
							style={{ color: 'var(--mw-link)' }}
							onClick={e => e.stopPropagation()}
						>
							{p.value}
						</a>
					);
				}
				if (p.type === 'phone') {
					return (
						<button
							key={`p-${i}`}
							type="button"
							className="inline break-all font-semibold underline underline-offset-2"
							style={{ color: 'var(--mw-link)' }}
							title={p.waId}
							onClick={e => {
								e.preventDefault();
								e.stopPropagation();
								onPhoneClick?.(p.waId, p.value);
							}}
						>
							{p.value}
						</button>
					);
				}
				return <span key={`t-${i}`}>{whatsAppStyles(p.value)}</span>;
			})}
		</span>
	);
}

export function resolveTemplateMessageParts(message, templates = []) {
	if (!message) return { header: '', body: '', footer: '', buttons: [] };
	const send = unwrapTemplateSendComponents(message.templateComponents);
	const storedButtons = unwrapStoredTemplateButtons(message.templateComponents);
	const tpl =
		templates.find(
			t =>
				t.name === message.templateName &&
				(!message.templateLanguage || t.language === message.templateLanguage),
		) || templates.find(t => t.name === message.templateName);

	let header = '';
	let body = '';
	let footer = '';
	if (tpl?.components?.length) {
		header = fillTemplatePlaceholders(
			templateHeaderText(tpl.components),
			send,
			'header',
		);
		body = fillTemplatePlaceholders(templatePreviewText(tpl.components), send, 'body');
		footer = templateFooterText(tpl.components);
	}

	const raw = String(message.body || '');
	if (!body) {
		if (raw && !raw.startsWith('[template:')) body = raw;
		else body = message.templateName || raw.replace(/^\[template:(.*)\]$/, '$1');
	} else if (!header && !footer && raw && !raw.startsWith('[template:') && raw !== body) {
		// Prefer structured body; keep raw only when structure missing
	}

	const buttons = storedButtons.length
		? storedButtons
		: resolveTemplateButtons(tpl?.components, send);

	return { header, body, footer, buttons };
}

export function renderTemplateMessageDisplay(message, templates = []) {
	if (!message) return '';
	if (message.messageType !== 'template') return message.body || '';
	const parts = resolveTemplateMessageParts(message, templates);
	return [parts.header, parts.body, parts.footer].filter(Boolean).join('\n');
}

export function TemplateActionButtons({ buttons }) {
	const list = Array.isArray(buttons) ? buttons.filter(b => b?.text) : [];
	if (!list.length) return null;
	return (
		<div className="mt-1 overflow-hidden rounded-b-[10px] border-t" style={{ borderColor: 'var(--mw-hairline)' }}>
			{list.map((btn, i) => {
				const type = String(btn.type || '').toUpperCase();
				const text = String(btn.text || 'Button');
				const url = String(btn.url || '').trim();
				const phone = String(btn.phone_number || '').trim();
				const className =
					'flex w-full items-center justify-center gap-1.5 border-t px-3 py-2.5 text-[13px] font-semibold transition hover:bg-black/[0.03]';
				const style = {
					borderColor: i === 0 ? 'transparent' : 'var(--mw-hairline)',
					color: 'var(--mw-link)',
				};
				const icon =
					type === 'URL' ? (
						<Link2 className="h-3.5 w-3.5 shrink-0" />
					) : type === 'PHONE_NUMBER' ? (
						<Phone className="h-3.5 w-3.5 shrink-0" />
					) : type === 'QUICK_REPLY' ? (
						<MessageCircle className="h-3.5 w-3.5 shrink-0" />
					) : null;

				if (type === 'URL' && url) {
					return (
						<a
							key={`${text}-${i}`}
							href={url}
							target="_blank"
							rel="noopener noreferrer"
							className={className}
							style={style}
							onClick={e => e.stopPropagation()}
						>
							{icon}
							<span className="truncate">{text}</span>
						</a>
					);
				}
				if (type === 'PHONE_NUMBER' && phone) {
					return (
						<a
							key={`${text}-${i}`}
							href={`tel:${phone.replace(/\s+/g, '')}`}
							className={className}
							style={style}
							onClick={e => e.stopPropagation()}
						>
							{icon}
							<span className="truncate">{text}</span>
						</a>
					);
				}
				return (
					<div key={`${text}-${i}`} className={className} style={style}>
						{icon}
						<span className="truncate">{text}</span>
					</div>
				);
			})}
		</div>
	);
}

export function exampleParamsFromText(text) {
	const nums = [
		...new Set(
			[...String(text || '').matchAll(/\{\{\s*(\d+)\s*\}\}/g)].map(m => Number(m[1])),
		),
	].sort((a, b) => a - b);
	const samples = ['Ahmed', 'Cairo', 'So7baFit', '12345', 'today'];
	if (nums.length) return nums.map(n => samples[(n - 1) % samples.length]);
	return [];
}

export const META_TEMPLATE_LANGUAGES = [
	'en_US',
	'en',
	'ar',
	'ar_AR',
	'fr',
	'es',
	'pt_BR',
	'hi',
	'id',
	'tr',
];

export function validateCreateTemplateForm(form, t, opts = {}) {
	const errors = {};
	const name = String(form.name || '').trim().toLowerCase();
	if (!name) errors.name = t.templateNameRequired;
	else if (!/^[a-z0-9_]{3,512}$/.test(name)) errors.name = t.templateNameInvalid;
	else if (/__/.test(name) || name.startsWith('_') || name.endsWith('_')) {
		errors.name = t.templateNameInvalid;
	}

	const language = String(form.language || '').trim();
	if (!language) errors.language = t.templateLangRequired;
	else if (!/^[a-z]{2}(_[A-Z]{2})?$/.test(language) && !/^[a-z]{2}$/.test(language)) {
		errors.language = t.templateLangInvalid;
	}

	const body = String(form.bodyText || '').trim();
	if (!body) errors.bodyText = t.templateBodyRequired;
	else if (body.length > 1024) errors.bodyText = t.templateBodyTooLong;
	else assertNumberedVars(body, 'bodyText', errors, t);

	const headerFormat = String(form.headerFormat || 'NONE').toUpperCase();
	if (headerFormat === 'TEXT') {
		const header = String(form.headerText || '').trim();
		if (header.length > 60) errors.headerText = t.templateHeaderTooLong;
		else assertNumberedVars(header, 'headerText', errors, t);
	} else if (['IMAGE', 'VIDEO', 'DOCUMENT'].includes(headerFormat)) {
		if (!opts.hasHeaderSample && !form.headerHandle) {
			errors.headerSample = t.headerSampleRequired;
		}
	}

	const footer = String(form.footerText || '').trim();
	if (footer.length > 60) errors.footerText = t.templateFooterTooLong;

	const buttons = Array.isArray(form.buttons) ? form.buttons : [];
	if (buttons.length > 10) errors.buttons = t.buttonMax;
	buttons.forEach((btn, idx) => {
		const text = String(btn.text || '').trim();
		if (!text || text.length > 25) {
			errors[`button_${idx}_text`] = t.buttonTextRequired;
		}
		const type = String(btn.type || '').toUpperCase();
		if (type === 'URL' && !String(btn.url || '').trim()) {
			errors[`button_${idx}_url`] = t.buttonUrlRequired;
		}
		if (type === 'PHONE_NUMBER' && !String(btn.phone_number || '').trim()) {
			errors[`button_${idx}_phone`] = t.buttonPhoneRequired;
		}
		if (type === 'URL' && btn.url) {
			assertNumberedVars(btn.url, `button_${idx}_url`, errors, t);
		}
	});

	return errors;
}

export function resolveWebhookUrl(status) {
	const fromApi = status?.webhookCallbackUrl || status?.webhookUrlHint || status?.webhookPath;
	if (!fromApi) return '';
	if (/^https?:\/\//i.test(fromApi)) return fromApi;
	const base = (process.env.NEXT_PUBLIC_BASE_URL || '').replace(/\/$/, '');
	if (base) return `${base}${fromApi.startsWith('/') ? fromApi : `/${fromApi}`}`;
	if (typeof window !== 'undefined') {
		return `${window.location.protocol}//${window.location.hostname}:3030${
			fromApi.startsWith('/') ? fromApi : `/${fromApi}`
		}`;
	}
	return fromApi;
}

export function emptyConfigForm() {
	return {
		accessToken: '',
		phoneNumberId: '',
		wabaId: '',
		verifyToken: '',
		appSecret: '',
	};
}

export function formFromServerStatus(server) {
	return {
		accessToken: server?.accessToken || '',
		appSecret: server?.appSecret || '',
		phoneNumberId: server?.phoneNumberId || '',
		wabaId: server?.wabaId || '',
		verifyToken: server?.verifyToken || '',
	};
}

export function isMediaPlaceholderBody(body) {
	return /^\[(image|video|audio|voice|sticker|document|unsupported)\]$/i.test(
		String(body || '').trim(),
	);
}

export function messageCaption(message) {
	const body = String(message?.body || '').trim();
	if (!body || isMediaPlaceholderBody(body)) return '';
	return body;
}

export function getMessageTranslateText(message, templates = []) {
	if (!message) return '';
	const type = String(message.messageType || '').toLowerCase();
	if (type === 'template') {
		return String(renderTemplateMessageDisplay(message, templates) || '').trim();
	}
	if (type === 'button' || type === 'interactive') {
		return String(messageCaption(message) || message.body || '')
			.replace(/^\[button\]\s*/i, '')
			.trim();
	}
	const caption = messageCaption(message);
	if (caption) return caption;
	if (type === 'text' && message.body && !isMediaPlaceholderBody(message.body)) {
		return String(message.body).trim();
	}
	return '';
}

export function detectTranslateTarget(text) {
	return /[\u0600-\u06FF]/.test(String(text || '')) ? 'en' : 'ar';
}

export function buildChatRows(messages = []) {
	const rows = [];
	let i = 0;
	while (i < messages.length) {
		const m = messages[i];
		if (m?.messageType === 'image' && m.hasMedia) {
			const group = [m];
			let j = i + 1;
			while (j < messages.length) {
				const n = messages[j];
				if (n?.messageType === 'image' && n.hasMedia && n.direction === m.direction) {
					group.push(n);
					j += 1;
				} else break;
			}
			if (group.length >= 2) {
				rows.push({
					kind: 'image_grid',
					key: `grid_${group.map(x => x.id).join('_')}`,
					messages: group,
					direction: m.direction,
				});
				i = j;
				continue;
			}
		}
		rows.push({ kind: 'single', key: m.id, message: m });
		i += 1;
	}
	return rows;
}

export function formatAudioClock(sec) {
	if (!Number.isFinite(sec) || sec < 0) return '0:00';
	const s = Math.floor(sec);
	const m = Math.floor(s / 60);
	const r = s % 60;
	return `${m}:${String(r).padStart(2, '0')}`;
}

export function formatMoneyUsd(value) {
	const n = Number(value || 0);
	return `$${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatMoneyEgp(value) {
	const n = Number(value || 0);
	return `${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} EGP`;
}

/** Per-message rate card amounts (need more precision than invoice totals). */
export function formatRateUsd(value) {
	const n = Number(value || 0);
	return `$${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 })}`;
}

export function formatRateEgp(value) {
	const n = Number(value || 0);
	return `${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 })} EGP`;
}

const DAY_MS = 24 * 60 * 60 * 1000;
// Arabic text with the same Latin digits formatTime() shows.
const dateLocale = locale => (locale === 'ar' ? 'ar-u-nu-latn' : 'en');

function daysAgo(date) {
	const midnight = d => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
	return Math.round((midnight(new Date()) - midnight(date)) / DAY_MS);
}

/** "Today" / "Yesterday" / weekday / date. */
export function formatDay(value, locale, t) {
	const date = new Date(value);
	if (!value || Number.isNaN(date.getTime())) return '';
	const ago = daysAgo(date);
	if (ago === 0) return t.today;
	if (ago === 1) return t.yesterday;
	if (ago > 1 && ago < 7) return date.toLocaleDateString(dateLocale(locale), { weekday: 'long' });
	return date.toLocaleDateString(dateLocale(locale), {
		day: 'numeric',
		month: 'long',
		...(date.getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}),
	});
}

/** Conversation list stamp: the time for today, the day for anything older. */
export function formatListStamp(value, locale, t) {
	const date = new Date(value);
	if (!value || Number.isNaN(date.getTime())) return '';
	const ago = daysAgo(date);
	if (ago <= 0) return formatTime(value, locale);
	if (ago < 7) return formatDay(value, locale, t);
	return date.toLocaleDateString(dateLocale(locale), { day: 'numeric', month: 'numeric' });
}

/** Milliseconds left in the 24h free-reply window (0 when it is closed). */
export function careWindowLeftMs(lastInboundAt) {
	const ts = bestMessageTimestampMs(lastInboundAt);
	if (!ts) return 0;
	return Math.min(CUSTOMER_CARE_WINDOW_MS, Math.max(0, CUSTOMER_CARE_WINDOW_MS - (Date.now() - ts)));
}

export function formatWindowLeft(ms, t) {
	const minutes = Math.max(1, Math.floor(ms / 60000));
	const h = Math.floor(minutes / 60);
	const m = minutes % 60;
	return h ? `${h} ${t.hourShort} ${m} ${t.minuteShort}` : `${m} ${t.minuteShort}`;
}

/** Puts a day marker before the first message of each day, and flags bubbles that continue a run. */
export function withDayMarkers(rows, locale, t) {
	const out = [];
	let day = '';
	let direction = '';
	for (const row of rows) {
		const first = row.message || row.messages[0];
		const label = formatDay(first.createdAt || first.providerTimestamp, locale, t);
		if (label && label !== day) {
			out.push({ kind: 'day', key: `day_${row.key}`, label });
			day = label;
			direction = '';
		}
		out.push({ ...row, continued: first.direction === direction });
		direction = first.direction;
	}
	return out;
}

const META_IMAGE_LIMIT = 5 * 1024 * 1024;

/**
 * Meta accepts JPEG/PNG images up to 5 MB. A pasted screenshot can be larger, and a copied
 * web image can be WebP, so those are re-encoded as JPEG first.
 */
export async function toSendableImage(file) {
	const type = String(file?.type || '');
	if (!type.startsWith('image/') || type === 'image/gif' || type === 'image/svg+xml') return file;
	if (/^image\/(jpeg|png)$/.test(type) && file.size <= META_IMAGE_LIMIT) return file;
	try {
		const bitmap = await createImageBitmap(file);
		const scale = Math.min(1, 2560 / Math.max(bitmap.width, bitmap.height));
		const canvas = document.createElement('canvas');
		canvas.width = Math.round(bitmap.width * scale);
		canvas.height = Math.round(bitmap.height * scale);
		const ctx = canvas.getContext('2d');
		ctx.fillStyle = '#fff';
		ctx.fillRect(0, 0, canvas.width, canvas.height);
		ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
		bitmap.close?.();
		const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.9));
		if (!blob) return file;
		return new File([blob], `${file.name.replace(/\.\w+$/, '') || 'image'}.jpg`, { type: 'image/jpeg' });
	} catch {
		return file;
	}
}

/** Splits "Title — detail" messages so the toast can lead with the title. */
export function describeFlash(message, isError, t) {
	const text = String(message || '').trim();
	const sep = [' — ', ' - ', ': '].find(s => text.includes(s));
	const at = sep ? text.indexOf(sep) : -1;
	const title = at > 0 ? text.slice(0, at).trim() : text;
	const detail = at > 0 ? text.slice(at + sep.length).trim() : '';
	let hint = '';
	if (isError) {
		if (/invalid parameter/i.test(text) && !/button input|library buttons|hsm_id requires name/i.test(text)) {
			hint = t.metaInvalidParamHint;
		} else if (/131058|hello world templates can only be sent/i.test(text)) {
			hint = t.helloWorldTestOnlyHint;
		}
	}
	return {
		title: isError && /invalid parameter/i.test(title) ? `${t.metaErrorTitle}: ${title}` : title,
		detail,
		hint,
	};
}

export function isSuccessFlash(flash, t) {
	return (
		[
			t.saveOk,
			t.validateOk,
			t.templateCreateOk,
			t.templateEditOk,
			t.verifySendOk,
			t.libraryAdded,
			t.templateDeleted,
			t.templateCopied,
			t.favoriteUpdated,
			t.copied,
			t.sentToMany,
			t.fastReplySaved,
			t.fastReplyDeleted,
			t.openPhoneFromChat,
		].includes(flash)
	);
}

/** Everything the server and Meta said about a failed request, on one line. */
export function readApiError(err, fallback) {
	const data = err?.response?.data;
	const status = err?.response?.status;
	const parts = [];

	const push = value => {
		const s = String(value || '').trim();
		if (s && !parts.includes(s)) parts.push(s);
	};

	const walk = value => {
		if (value == null) return;
		if (typeof value === 'string') {
			push(value);
			return;
		}
		if (Array.isArray(value)) {
			value.forEach(walk);
			return;
		}
		if (typeof value === 'object') {
			walk(value.message);
			walk(value.details);
			walk(value.error_user_msg);
			walk(value.error_user_title);
			walk(value.error);
			if (value.error_data) walk(value.error_data.details);
		}
	};

	walk(data?.message);
	walk(data?.error);
	walk(data?.details);
	if (!parts.length) walk(data);

	if (!parts.length) return fallback;
	const joined = parts.join(' — ');
	if (status && status !== 400 && !joined.includes(String(status))) {
		return `${joined} (HTTP ${status})`;
	}
	return joined;
}
