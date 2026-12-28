import { useEffect, useState } from 'react';
import { ArrowRight, Check, ChevronDown, ChevronUp, Copy, ExternalLink, Instagram, LoaderCircle, MapPin, MessageCircle, RotateCcw } from 'lucide-react';
import { FaFacebookMessenger, FaWhatsapp } from 'react-icons/fa6';
import { buildInstagramUrl, buildMessengerUrl } from './LeadWhatsAppCompose';
import { hasPhone, leadLinks } from './lead-utils';
import { ContactMarks } from './LeadList';

function CopyBtn({ value, t }) {
	const [done, setDone] = useState(false);
	useEffect(() => {
		if (!done) return undefined;
		const timer = setTimeout(() => setDone(false), 1500);
		return () => clearTimeout(timer);
	}, [done]);
	return (
		<button
			type="button"
			className="ls-icon"
			title={done ? t.copied : t.copy}
			aria-label={done ? t.copied : t.copy}
			onClick={() => navigator.clipboard.writeText(String(value)).then(() => setDone(true), () => {})}
		>
			{done ? <Check className="is-ok" /> : <Copy />}
		</button>
	);
}

const bare = url => String(url).replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '');

export default function LeadDetails({ lead, sendCount, onBack, onStep, position, onCompose, onMetaChat, metaOpening, onMark, onResetMarks, t }) {
	const links = leadLinks(lead);
	const area = [lead.neighborhood, lead.city, lead.country].filter(Boolean).join(t.comma);
	const mapQuery = [lead.businessName, lead.address || area].filter(Boolean).join(' ');
	const facts = [
		[t.docStatus, lead.email ? lead.verificationStatus : ''],
		[t.docFoundVia, lead.foundVia],
		[t.docNotes, lead.notes],
	].filter(([, value]) => value);

	return (
		<>
			<div className="ls-side__nav">
				<button type="button" className="ls-btn is-quiet is-small" onClick={onBack}>
					<ArrowRight className="ls-back" />
					{t.back}
				</button>
				<span><bdi dir="ltr">{position}</bdi></span>
				<button type="button" className="ls-icon" title={t.prevLead} aria-label={t.prevLead} onClick={() => onStep(-1)}><ChevronUp /></button>
				<button type="button" className="ls-icon" title={t.nextLead} aria-label={t.nextLead} onClick={() => onStep(1)}><ChevronDown /></button>
			</div>
			<div className="ls-side__body ls-scroll" key={lead.id}>
				<header className="ls-lead">
					<h2 dir="auto">{lead.businessName || '—'}</h2>
					{lead.businessType ? <p dir="auto">{lead.businessType}</p> : null}
				</header>

				<div className="ls-lead__acts">
					<button type="button" className="ls-btn is-primary" disabled={!hasPhone(lead)} onClick={() => onCompose('whatsapp', lead)}><FaWhatsapp />{t.waCompose}</button>
					<button type="button" className="ls-btn" disabled={!hasPhone(lead) || metaOpening} onClick={() => onMetaChat(lead)}>
						{metaOpening ? <LoaderCircle className="animate-spin" /> : <MessageCircle />}
						{t.metaOpenChat}
					</button>
					{buildMessengerUrl(lead) ? <button type="button" className="ls-btn" onClick={() => onCompose('messenger', lead)}><FaFacebookMessenger />{t.msgCompose}</button> : null}
					{buildInstagramUrl(lead) ? <button type="button" className="ls-btn" onClick={() => onCompose('instagram', lead)}><Instagram />{t.igCompose}</button> : null}
				</div>

				<div className="ls-touch">
					<div>
						<b>{sendCount ? t.contactedTimes.replace('{n}', sendCount) : t.neverContacted}</b>
						<ContactMarks count={sendCount} t={t} />
					</div>
					{sendCount ? <button type="button" className="ls-icon" title={t.resetMarks} aria-label={t.resetMarks} onClick={() => onResetMarks(lead)}><RotateCcw /></button> : null}
					<button type="button" className="ls-btn is-small" onClick={() => onMark(lead)}>{t.markContacted}</button>
				</div>

				<dl className="ls-facts">
					{lead.phone ? (
						<div>
							<dt>{t.docPhone}</dt>
							<dd><a href={`tel:${lead.phone}`} dir="ltr">{lead.phone}</a><CopyBtn value={lead.phone} t={t} /></dd>
						</div>
					) : null}
					{links.map(({ id, value, href, icon: Icon }) => (
						<div key={id}>
							<dt><Icon />{t.links[id]}</dt>
							<dd>
								<a href={href} target={id === 'email' ? undefined : '_blank'} rel="noreferrer" dir="ltr" title={value}>{bare(value)}</a>
								<CopyBtn value={value} t={t} />
							</dd>
						</div>
					))}
					{lead.address || area ? (
						<div>
							<dt>{t.docAddress}</dt>
							<dd><span dir="auto">{lead.address || area}{lead.address && lead.neighborhood ? ` (${lead.neighborhood})` : ''}</span><CopyBtn value={lead.address || area} t={t} /></dd>
						</div>
					) : null}
					{facts.map(([label, value]) => (
						<div key={label}><dt>{label}</dt><dd><span dir="auto">{value}</span></dd></div>
					))}
				</dl>

				<div className="ls-lead__out">
					<a className="ls-btn is-small" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery)}`}><MapPin />{t.openMap}</a>
					{lead.sourceUrl ? <a className="ls-btn is-small" target="_blank" rel="noreferrer" href={lead.sourceUrl}><ExternalLink />{t.openSource}</a> : null}
				</div>
			</div>
		</>
	);
}
