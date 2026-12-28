import { useEffect, useId } from 'react';
import { CircleAlert, CircleCheck, FileText, Image as ImageIcon, Link2, LoaderCircle, Phone, Video, X } from 'lucide-react';
import { CUSTOMER_CARE_WINDOW_MS, RichMessageText, initials } from './mw-helpers';

export function IconBtn({ label, className = '', children, ...props }) {
	return (
		<button type="button" title={label} aria-label={label} className={`mw-icon-btn ${className}`} {...props}>
			{children}
		</button>
	);
}

export function Btn({ busy, icon: Icon, className = '', children, disabled, type = 'button', ...props }) {
	return (
		<button type={type} className={`mw-btn ${className}`} disabled={disabled || busy} {...props}>
			{busy ? <LoaderCircle className="animate-spin" /> : Icon ? <Icon strokeWidth={1.9} /> : null}
			{children != null ? <span>{children}</span> : null}
		</button>
	);
}

export function Spinner() {
	return <LoaderCircle className="h-6 w-6 animate-spin" style={{ color: 'var(--mw-accent)' }} />;
}

export function Empty({ icon: Icon, title, children }) {
	return (
		<div className="mw-empty">
			{Icon ? (
				<span className="mw-empty__icon">
					<Icon />
				</span>
			) : null}
			{title ? <h3>{title}</h3> : null}
			{children ? <p>{children}</p> : null}
		</div>
	);
}

const LOW_WINDOW_MS = 3 * 60 * 60 * 1000;

/** The ring shows how much of the 24h free-reply window is left; there is none once it closed. */
export function Avatar({ name, size = 48, leftMs = 0 }) {
	const hue = [...String(name || '')].reduce((sum, ch) => (sum * 31 + ch.codePointAt(0)) % 360, 160);
	const radius = size / 2 - 2;
	const length = 2 * Math.PI * radius;
	return (
		<span
			className={`mw-avatar ${leftMs > 0 && leftMs < LOW_WINDOW_MS ? 'is-low' : ''}`}
			style={{ width: size, height: size, '--h': hue, fontSize: Math.round(size * 0.29) }}
			aria-hidden
		>
			{leftMs > 0 ? (
				<svg viewBox={`0 0 ${size} ${size}`}>
					<circle className="is-track" cx={size / 2} cy={size / 2} r={radius} />
					<circle
						className="is-left"
						cx={size / 2}
						cy={size / 2}
						r={radius}
						strokeDasharray={`${(leftMs / CUSTOMER_CARE_WINDOW_MS) * length} ${length}`}
					/>
				</svg>
			) : null}
			<span className="mw-avatar__face">{initials(name)}</span>
		</span>
	);
}

export function Dialog({ title, hint, onClose, closeLabel, wide = false, onSubmit, footer, children }) {
	const titleId = useId();
	useEffect(() => {
		const onKey = e => {
			if (e.key === 'Escape') onClose();
		};
		window.addEventListener('keydown', onKey);
		return () => window.removeEventListener('keydown', onKey);
	}, [onClose]);
	const Box = onSubmit ? 'form' : 'div';
	return (
		<div className="mw-veil" onMouseDown={e => e.target === e.currentTarget && onClose()}>
			<Box
				className={`mw-dialog ${wide ? 'is-wide' : ''}`}
				role="dialog"
				aria-modal="true"
				aria-labelledby={titleId}
				{...(onSubmit ? { onSubmit } : {})}
			>
				<header className="mw-dialog__head">
					<div>
						<h3 id={titleId}>{title}</h3>
						{hint ? <p>{hint}</p> : null}
					</div>
					<IconBtn label={closeLabel} onClick={onClose}>
						<X />
					</IconBtn>
				</header>
				<div className="mw-dialog__body mw-scroll">{children}</div>
				{footer ? <footer className="mw-dialog__foot">{footer}</footer> : null}
			</Box>
		</div>
	);
}

export function Toast({ title, detail, hint, isError, onClose, closeLabel }) {
	const Icon = isError ? CircleAlert : CircleCheck;
	return (
		<div className="mw-toast" role={isError ? 'alert' : 'status'}>
			<div className={isError ? 'is-error' : ''}>
				<Icon className="mw-toast__icon" />
				<div className="min-w-0 flex-1">
					<strong>{title}</strong>
					{detail ? <p>{detail}</p> : null}
					{hint ? <p>{hint}</p> : null}
				</div>
				<button type="button" onClick={onClose} aria-label={closeLabel} title={closeLabel} className="p-1.5">
					<X className="h-4 w-4" style={{ color: 'var(--mw-ink-3)' }} />
				</button>
			</div>
		</div>
	);
}

const MEDIA_ICON = { IMAGE: ImageIcon, VIDEO: Video, DOCUMENT: FileText };

/** A template drawn the way the customer receives it. */
export function TemplateBubble({ format, mediaUrl, header, body, footer, buttons = [] }) {
	const MediaIcon = MEDIA_ICON[format];
	const list = buttons.map(b => (typeof b === 'string' ? { text: b } : b)).filter(b => b?.text || b?.title);
	return (
		<div className="mw-tpl">
			{mediaUrl ? (
				// eslint-disable-next-line @next/next/no-img-element
				<img src={mediaUrl} alt="" className="max-h-52 w-full object-cover" />
			) : MediaIcon ? (
				<div className="mw-tpl__media">
					<MediaIcon />
				</div>
			) : null}
			<div className="mw-tpl__text" dir="auto">
				{header ? <div className="mb-1 font-bold">{header}</div> : null}
				<div className="whitespace-pre-wrap break-words">
					<RichMessageText text={body || '…'} />
				</div>
				{footer ? (
					<div className="mt-1.5 text-[13px]" style={{ color: 'var(--mw-ink-3)' }}>
						{footer}
					</div>
				) : null}
			</div>
			{list.map((btn, i) => {
				const type = String(btn.type || '').toUpperCase();
				return (
					<div key={i} className="mw-tpl__btn">
						{type === 'URL' ? <Link2 /> : type === 'PHONE_NUMBER' ? <Phone /> : null}
						{btn.text || btn.title}
					</div>
				);
			})}
		</div>
	);
}

/** Inputs for a template's {{variables}}, shared by the two "send template" dialogs. */
export function TemplateVars({ placeholders, values, errors, onChange, t }) {
	if (!placeholders.length) return <p className="mw-hint">{t.templateNoVars}</p>;
	return (
		<div className="space-y-4">
			{placeholders.map(p => {
				const isUrlBtn = p.component === 'BUTTON';
				return (
					<label key={p.id} className="mw-field">
						<span className="mw-field__label" dir="auto">{p.label}</span>
						<input
							dir={isUrlBtn ? 'ltr' : 'auto'}
							className="mw-input"
							required
							aria-invalid={Boolean(errors[p.id])}
							value={values[p.id] || ''}
							onChange={e => onChange(p.id, e.target.value)}
							placeholder={isUrlBtn ? t.templateUrlParamPlaceholder : undefined}
						/>
						{errors[p.id] ? <p className="mw-error">{errors[p.id]}</p> : isUrlBtn ? <p className="mw-hint">{t.templateUrlParamHint}</p> : null}
					</label>
				);
			})}
		</div>
	);
}
