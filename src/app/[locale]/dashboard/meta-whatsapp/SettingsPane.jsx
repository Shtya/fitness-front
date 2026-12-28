import { useState } from 'react';
import { Check, Copy, Volume2 } from 'lucide-react';
import { playMetaWhatsAppChime } from '@/lib/meta-whatsapp-sound';
import { Btn } from './mw-ui';

function CopyBtn({ value, t }) {
	const [copied, setCopied] = useState(false);
	async function copy() {
		try {
			await navigator.clipboard.writeText(String(value));
			setCopied(true);
			setTimeout(() => setCopied(false), 1500);
		} catch {
			/* clipboard blocked: the value can still be selected by hand */
		}
	}
	return (
		<Btn className="is-quiet is-small" icon={copied ? Check : Copy} disabled={!value} onClick={() => void copy()}>
			{copied ? t.copied : t.copy}
		</Btn>
	);
}

function ConfigField({ label, value, onChange, t, type = 'text', placeholder, readOnly, onGenerate, hint, wide }) {
	return (
		<div className={`mw-field ${wide ? 'is-wide' : ''}`}>
			<div className="mw-field__label">
				<span>{label}</span>
				<span className="flex">
					{onGenerate ? <Btn className="is-quiet is-small" onClick={onGenerate}>{t.generateToken}</Btn> : null}
					<CopyBtn value={value} t={t} />
				</span>
			</div>
			<input
				dir="ltr"
				aria-label={label}
				type={type}
				autoComplete={type === 'password' ? 'new-password' : 'off'}
				className="mw-input"
				value={value ?? ''}
				onChange={e => onChange?.(e.target.value)}
				readOnly={readOnly}
				placeholder={placeholder}
			/>
			{hint ? <p className="mw-hint">{hint}</p> : null}
		</div>
	);
}

export default function SettingsPane({
	t,
	status,
	connectionLabel,
	form,
	onField,
	webhookUrl,
	onGenerateToken,
	onSave,
	saving,
	onValidate,
	validating,
	onToggleEnabled,
	soundOn,
	onToggleSound,
}) {
	const enabled = Boolean(status?.enabled);
	const secretPlaceholder = (has, hint) => (has ? `${t.savedSecret}${hint ? ` (${hint})` : ''}` : t.requiredMark);
	const healthy = status?.connectionStatus === 'connected';
	return (
		<div className="mw-page mw-scroll">
			<div className="mw-page__in" style={{ paddingBottom: 0 }}>
				<header className="mw-page__top">
					<div>
						<h2>{t.configTitle}</h2>
						<p>{t.configSubtitle}</p>
					</div>
				</header>
				<div className="mw-settings">
					<form onSubmit={onSave}>
						<section className="mw-set">
							<div className="mw-set__inline">
								<div>
									<h3 className="flex flex-wrap items-center gap-2">
										{t.integration}
										<span className={`mw-tag ${healthy ? 'is-ok' : status?.connectionStatus === 'error' ? 'is-bad' : 'is-wait'}`}>{connectionLabel}</span>
									</h3>
									<p className="mw-hint">
										{enabled ? t.enabled : t.disabled}
										{status?.displayPhoneNumber ? <bdi dir="ltr" className="ms-2 font-semibold">{status.displayPhoneNumber}</bdi> : null}
									</p>
									{status?.lastError ? <p className="mw-error">{status.lastError}</p> : null}
								</div>
								<button type="button" role="switch" aria-checked={enabled} aria-label={enabled ? t.toggleOff : t.toggleOn} title={enabled ? t.toggleOff : t.toggleOn} className="mw-switch" onClick={onToggleEnabled} />
							</div>
						</section>

						<section className="mw-set">
							<div className="mw-set__inline">
								<div>
									<h3>{t.soundTitle}</h3>
									<p className="mw-hint">{t.soundHint}</p>
								</div>
								<Btn className="is-small" icon={Volume2} onClick={() => void playMetaWhatsAppChime()}>{t.soundTest}</Btn>
								<button type="button" role="switch" aria-checked={soundOn} aria-label={t.soundTitle} className="mw-switch" onClick={onToggleSound} />
							</div>
						</section>

						<section className="mw-set">
							<h3>{t.fromMeta}</h3>
							<p className="mw-set__lead">{t.fromMetaHint}</p>
							<div className="mw-set__grid">
								<ConfigField t={t} label={t.phoneNumberId} value={form.phoneNumberId} onChange={v => onField('phoneNumberId', v)} placeholder={t.requiredMark} hint={t.phoneIdHint} />
								<ConfigField t={t} label={t.wabaId} value={form.wabaId} onChange={v => onField('wabaId', v)} placeholder={t.requiredMark} hint={t.wabaHint} />
								<ConfigField wide t={t} type="password" label={t.accessToken} value={form.accessToken} onChange={v => onField('accessToken', v)} placeholder={secretPlaceholder(status?.hasAccessToken, status?.accessTokenHint)} hint={t.accessTokenHint} />
								<ConfigField wide t={t} type="password" label={t.appSecret} value={form.appSecret} onChange={v => onField('appSecret', v)} placeholder={secretPlaceholder(status?.hasAppSecret, status?.appSecretHint)} hint={t.appSecretHint} />
							</div>
						</section>

						<section className="mw-set">
							<h3>{t.toMeta}</h3>
							<p className="mw-set__lead">{t.toMetaHint}</p>
							<div className="mw-set__grid">
								<ConfigField wide t={t} readOnly label={t.webhook} value={webhookUrl} hint={t.webhookHint} />
								<ConfigField wide t={t} label={t.verifyToken} value={form.verifyToken} onChange={v => onField('verifyToken', v)} onGenerate={onGenerateToken} placeholder={secretPlaceholder(status?.hasVerifyToken, '')} hint={t.verifyTokenHint} />
							</div>
							<p className="mw-hint">{t.graphVersion}: <bdi>{status?.graphApiVersion || 'v21.0'}</bdi></p>
						</section>

						<div className="mw-savebar">
							<Btn type="submit" className="is-primary" busy={saving}>{t.save}</Btn>
							<Btn busy={validating} onClick={onValidate}>{t.validateConnection}</Btn>
						</div>
					</form>

					<aside className="mw-guide">
						<h3>{t.showGuide}</h3>
						<ol>
							{(t.configHelpSteps || []).map(step => <li key={step}>{step}</li>)}
						</ol>
						<a href="https://developers.facebook.com/apps/" target="_blank" rel="noreferrer">{t.configHelpOpenConsole}</a>
					</aside>
				</div>
			</div>
		</div>
	);
}
