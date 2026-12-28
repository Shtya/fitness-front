import { useRef } from 'react';
import { ArrowLeft, FileText, Image as ImageIcon, Plus, Trash2, Video } from 'lucide-react';
import { META_TEMPLATE_LANGUAGES } from './mw-helpers';
import { Btn, IconBtn, TemplateBubble } from './mw-ui';

const MEDIA = {
	IMAGE: { accept: 'image/jpeg,image/png,image/jpg', icon: ImageIcon },
	VIDEO: { accept: 'video/mp4', icon: Video },
	DOCUMENT: { accept: 'application/pdf', icon: FileText },
};

function Field({ label, action, hint, error, children }) {
	return (
		<div className="mw-field">
			<div className="mw-field__label"><span>{label}</span>{action}</div>
			{children}
			{error ? <p className="mw-error">{error}</p> : hint ? <p className="mw-hint">{hint}</p> : null}
		</div>
	);
}

export default function TemplateEditor({
	t,
	form,
	errors,
	editing,
	saving,
	samplePreview,
	sampleFile,
	hasExistingSample,
	onChange,
	onHeaderFormat,
	onSample,
	onInsertVar,
	onAddButton,
	onBack,
	onSubmit,
}) {
	const sampleRef = useRef(null);
	const media = MEDIA[form.headerFormat];
	const buttons = form.buttons || [];
	const set = key => e => onChange({ [key]: e.target.value }, key);
	const patchButton = (idx, patch) => onChange({ buttons: buttons.map((b, i) => (i === idx ? { ...b, ...patch } : b)) });

	return (
		<div className="flex min-h-0 flex-1 flex-col">
			<header className="mw-head">
				<IconBtn label={t.backToTemplates} onClick={onBack}><ArrowLeft className="mw-flip" /></IconBtn>
				<div className="min-w-0 flex-1">
					<div className="mw-head__title">{editing ? t.editTemplate : t.createTemplate}</div>
					<div className="mw-head__sub">{editing ? t.templateEditLocked : t.templatesHint}</div>
				</div>
				<Btn className="is-primary" type="submit" form="mw-template-form" busy={saving}>{editing ? t.saveTemplate : t.createTemplate}</Btn>
			</header>
			<div className="mw-editor mw-scroll">
				<form id="mw-template-form" onSubmit={onSubmit} className="mw-scroll" noValidate>
					<Field label={t.templateName} error={errors.name} hint={t.templateNameInvalid}>
						<input
							dir="ltr"
							className="mw-input"
							aria-label={t.templateName}
							aria-invalid={Boolean(errors.name)}
							disabled={editing}
							value={form.name}
							onChange={e => onChange({ name: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '_') }, 'name')}
							placeholder="hello_world"
						/>
					</Field>
					<div className="grid grid-cols-2 gap-4">
						<Field label={t.templateLang} error={errors.language}>
							<select className="mw-input" aria-label={t.templateLang} disabled={editing} value={form.language} onChange={set('language')}>
								{META_TEMPLATE_LANGUAGES.map(code => <option key={code} value={code}>{code}</option>)}
							</select>
						</Field>
						<Field label={t.templateCategory} hint={editing ? t.templateCategoryLocked : undefined}>
							<select className="mw-input" aria-label={t.templateCategory} disabled={editing} value={form.category} onChange={set('category')}>
								{['UTILITY', 'MARKETING', 'AUTHENTICATION'].map(c => <option key={c} value={c}>{t.categoryLabels[c]}</option>)}
							</select>
						</Field>
					</div>

					<Field label={t.templateHeaderType} error={errors.headerText || errors.headerSample}>
						<div className="mw-seg">
							{[
								['NONE', t.headerNone],
								['TEXT', t.headerText],
								['IMAGE', t.headerImage],
								['VIDEO', t.headerVideo],
								['DOCUMENT', t.headerDocument],
							].map(([id, label]) => (
								<button key={id} type="button" aria-pressed={form.headerFormat === id} onClick={() => onHeaderFormat(id)}>{label}</button>
							))}
						</div>
						{form.headerFormat === 'TEXT' ? (
							<input
								dir="auto"
								className="mw-input mt-3"
								aria-label={t.templateHeader}
								aria-invalid={Boolean(errors.headerText)}
								maxLength={60}
								value={form.headerText}
								onChange={set('headerText')}
								placeholder={t.templateHeader}
							/>
						) : null}
						{media ? (
							<div className="mt-3">
								<input ref={sampleRef} type="file" accept={media.accept} className="hidden" onChange={e => onSample(e.target.files?.[0])} />
								<Btn icon={media.icon} onClick={() => sampleRef.current?.click()}>{sampleFile ? t.changeSample : t.uploadSample}</Btn>
								<p className="mw-hint">{sampleFile ? <bdi>{sampleFile.name}</bdi> : hasExistingSample ? t.keepExistingSample : t.headerSampleHint}</p>
							</div>
						) : null}
					</Field>

					<Field
						label={t.templateBody}
						error={errors.bodyText}
						hint={t.templateVarsMustBeNumbered}
						action={<Btn className="is-quiet is-small" onClick={onInsertVar}>{t.insertVar}</Btn>}
					>
						<textarea
							dir="auto"
							className="mw-input"
							aria-label={t.templateBody}
							aria-invalid={Boolean(errors.bodyText)}
							rows={6}
							maxLength={1024}
							value={form.bodyText}
							onChange={set('bodyText')}
						/>
					</Field>

					<Field label={t.templateFooter} error={errors.footerText}>
						<input dir="auto" className="mw-input" aria-label={t.templateFooter} maxLength={60} value={form.footerText} onChange={set('footerText')} />
					</Field>

					<Field label={t.templateButtons} error={errors.buttons}>
						<div className="space-y-3">
							{buttons.map((btn, idx) => (
								<div key={btn.id || idx} className="flex items-start gap-2">
									<div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-2">
										<select className="mw-input" aria-label={t.buttonType} value={btn.type} onChange={e => patchButton(idx, { type: e.target.value })}>
											<option value="QUICK_REPLY">{t.buttonQuickReply}</option>
											<option value="URL">{t.buttonUrlType}</option>
											<option value="PHONE_NUMBER">{t.buttonPhoneType}</option>
										</select>
										<input dir="auto" className="mw-input" aria-label={t.buttonText} placeholder={t.buttonText} maxLength={25} aria-invalid={Boolean(errors[`button_${idx}_text`])} value={btn.text} onChange={e => patchButton(idx, { text: e.target.value })} />
										{btn.type === 'URL' ? (
											<input dir="ltr" className="mw-input sm:col-span-2" aria-label={t.buttonUrl} placeholder="https://example.com/{{1}}" aria-invalid={Boolean(errors[`button_${idx}_url`])} value={btn.url || ''} onChange={e => patchButton(idx, { url: e.target.value })} />
										) : null}
										{btn.type === 'PHONE_NUMBER' ? (
											<input dir="ltr" className="mw-input sm:col-span-2" aria-label={t.buttonPhone} placeholder="+2010xxxxxxx" aria-invalid={Boolean(errors[`button_${idx}_phone`])} value={btn.phone_number || ''} onChange={e => patchButton(idx, { phone_number: e.target.value })} />
										) : null}
									</div>
									<IconBtn label={t.templateDelete} className="is-danger" onClick={() => onChange({ buttons: buttons.filter((_, i) => i !== idx) })}><Trash2 /></IconBtn>
								</div>
							))}
							<div className="flex flex-wrap gap-2">
								{[
									['QUICK_REPLY', t.buttonQuickReply],
									['URL', t.buttonUrlType],
									['PHONE_NUMBER', t.buttonPhoneType],
								].map(([type, label]) => (
									<Btn key={type} className="is-small" icon={Plus} onClick={() => onAddButton(type)}>{label}</Btn>
								))}
							</div>
						</div>
					</Field>
				</form>
				<div className="mw-tpl-stage mw-canvas mw-scroll">
					<TemplateBubble
						format={form.headerFormat}
						mediaUrl={form.headerFormat === 'IMAGE' ? samplePreview : ''}
						header={form.headerFormat === 'TEXT' ? form.headerText.trim() : ''}
						body={form.bodyText.trim()}
						footer={form.footerText.trim()}
						buttons={buttons}
					/>
				</div>
			</div>
		</div>
	);
}
