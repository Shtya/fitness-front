import { useMemo, useState } from 'react';
import { ArrowLeft, BookOpen, Copy, FileCheck2, LayoutTemplate, Pencil, Plus, RefreshCw, Search, SendHorizontal, Trash2 } from 'lucide-react';
import {
	canEditMetaTemplate,
	templateButtons,
	templateFooterText,
	templateHeaderFormat,
	templateHeaderText,
	templatePreviewText,
} from './mw-helpers';
import { Btn, Empty, IconBtn, Spinner, TemplateBubble } from './mw-ui';

export const templateKey = tpl => `${tpl.id || tpl.name}::${tpl.language || ''}`;

export function StatusTag({ status, t }) {
	const key = String(status || '').toUpperCase();
	const tone = key === 'APPROVED' ? 'is-ok' : key === 'REJECTED' || key === 'DISABLED' ? 'is-bad' : 'is-wait';
	return <span className={`mw-tag ${tone}`}>{t.statusLabels[key] || status || '—'}</span>;
}

export default function TemplatesPane({ t, templates, loading, deletingKey, onRefresh, onCreate, onReady, onLibrary, onUse, onEdit, onCopyName, onDelete }) {
	const [query, setQuery] = useState('');
	const [openKey, setOpenKey] = useState('');
	const category = tpl => t.categoryLabels[String(tpl.category || '').toUpperCase()] || tpl.category || '—';

	const shown = useMemo(() => {
		const q = query.trim().toLowerCase();
		if (!q) return templates;
		return templates.filter(tpl => `${tpl.name} ${templatePreviewText(tpl.components)}`.toLowerCase().includes(q));
	}, [templates, query]);

	// On wide screens the first template is previewed until another is picked.
	const picked = templates.find(tpl => templateKey(tpl) === openKey);
	const current = picked || shown[0];
	const format = templateHeaderFormat(current?.components);
	const buttons = templateButtons(current?.components);
	const headerLabel = { TEXT: t.headerText, IMAGE: t.headerImage, VIDEO: t.headerVideo, DOCUMENT: t.headerDocument }[format] || t.headerNone;

	return (
		<div className={`mw-split ${picked ? 'has-detail' : ''}`}>
			<section className="mw-side">
				<div className="mw-side__head">
					<div className="flex gap-2">
						<Btn className="is-primary flex-1" icon={Plus} onClick={onCreate}>{t.createTemplate}</Btn>
						<Btn icon={BookOpen} onClick={onLibrary}>{t.metaLibrary}</Btn>
					</div>
					<Btn icon={FileCheck2} onClick={onReady}>{t.readyTemplates}</Btn>
					<div className="flex items-center gap-1">
						<label className="mw-search flex-1">
							<Search />
							<input className="mw-input" value={query} onChange={e => setQuery(e.target.value)} placeholder={t.searchTemplates} aria-label={t.searchTemplates} />
						</label>
						<IconBtn label={t.refreshTemplates} onClick={onRefresh} disabled={loading}>
							<RefreshCw className={loading ? 'animate-spin' : ''} />
						</IconBtn>
					</div>
				</div>
				<div className="mw-list mw-scroll">
					{loading && !templates.length ? (
						<div className="mw-empty"><Spinner /></div>
					) : !shown.length ? (
						<Empty>{templates.length ? t.noTemplateMatch : t.templateEmptyList}</Empty>
					) : (
						shown.map(tpl => (
							<button key={templateKey(tpl)} type="button" className={`mw-row ${current === tpl ? 'is-active' : ''}`} onClick={() => setOpenKey(templateKey(tpl))}>
								<span className="mw-row__body">
									<span className="mw-row__line">
										<bdi className="mw-row__name" dir="ltr">{tpl.name}</bdi>
										<StatusTag status={tpl.status} t={t} />
									</span>
									<span className="mw-row__sub block" dir="auto">{templatePreviewText(tpl.components) || category(tpl)}</span>
								</span>
							</button>
						))
					)}
				</div>
			</section>

			<section className="mw-main">
				{!current ? (
					<Empty icon={LayoutTemplate} title={t.noTemplateSelected}>{t.templatesHint}</Empty>
				) : (
					<>
						<header className="mw-head">
							<IconBtn label={t.backToTemplates} className="mw-only-sm" onClick={() => setOpenKey('')}>
								<ArrowLeft className="mw-flip" />
							</IconBtn>
							<div className="min-w-0 flex-1">
								<div className="mw-head__title"><bdi dir="ltr">{current.name}</bdi></div>
								<div className="mw-head__sub">{t.statusLabels[String(current.status || '').toUpperCase()] || current.status || '—'}</div>
							</div>
							<IconBtn label={t.templateCopyName} onClick={() => onCopyName(current.name)}><Copy /></IconBtn>
							<IconBtn label={canEditMetaTemplate(current) ? t.templateEdit : t.templateCannotEdit} disabled={!canEditMetaTemplate(current)} onClick={() => onEdit(current)}><Pencil /></IconBtn>
							<IconBtn label={t.templateDelete} className="is-danger" disabled={deletingKey === templateKey(current)} onClick={() => onDelete(current)}><Trash2 /></IconBtn>
							<Btn className="is-primary" icon={SendHorizontal} disabled={String(current.status || '').toUpperCase() !== 'APPROVED'} title={t.sendTemplate} onClick={() => onUse(current)}>{t.sendTemplate}</Btn>
						</header>
						<div className="mw-tpl-stage mw-canvas mw-scroll">
							<TemplateBubble
								format={format}
								header={templateHeaderText(current.components)}
								body={templatePreviewText(current.components)}
								footer={templateFooterText(current.components)}
								buttons={buttons}
							/>
						</div>
						<dl className="mw-facts">
							<div><dt>{t.templateColCategory}</dt><dd>{category(current)}</dd></div>
							<div><dt>{t.templateColLanguage}</dt><dd><bdi>{current.language || '—'}</bdi></dd></div>
							<div><dt>{t.templateHeaderType}</dt><dd>{headerLabel}</dd></div>
							<div><dt>{t.templateButtonsCount}</dt><dd>{buttons.length}</dd></div>
							{current.id ? <div><dt>{t.templateId}</dt><dd><bdi>{current.id}</bdi></dd></div> : null}
						</dl>
					</>
				)}
			</section>
		</div>
	);
}
