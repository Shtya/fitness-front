import { useEffect, useState } from 'react';
import { Send } from 'lucide-react';
import { metaWhatsAppApi } from './meta-whatsapp-api';
import { StatusTag } from './TemplatesPane';
import { Btn, Dialog, Empty, Spinner, TemplateBubble } from './mw-ui';

/** Templates written for So7baFit: preview each one, then send it to Meta for review. */
export default function ReadyTemplates({ t, isAr, templates, onSubmitted, onClose }) {
	const [items, setItems] = useState(null);
	const [sending, setSending] = useState('');
	const [sent, setSent] = useState({}); // key -> status given by Meta
	const [errors, setErrors] = useState({});

	useEffect(() => {
		const stop = new AbortController();
		metaWhatsAppApi
			.seedTemplates(stop.signal)
			.then(data => setItems((data.templates || []).filter(item => item.ready)))
			.catch(() => !stop.signal.aborted && setItems([]));
		return () => stop.abort();
	}, []);

	async function submit(item) {
		setSending(item.key);
		setErrors(prev => ({ ...prev, [item.key]: '' }));
		try {
			const [result] = (await metaWhatsAppApi.submitSeedTemplates({ keys: [item.key] })).results;
			if (!result.ok) throw new Error(result.error);
			setSent(prev => ({ ...prev, [item.key]: result.status }));
			onSubmitted();
		} catch (err) {
			const message = err?.response?.data?.message || err?.message;
			setErrors(prev => ({ ...prev, [item.key]: [].concat(message).join(', ') || t.readyFailed }));
		} finally {
			setSending('');
		}
	}

	return (
		<Dialog wide title={t.readyTemplates} hint={t.readyHint} closeLabel={t.errorDismiss} onClose={onClose}>
			{!items ? (
				<div className="mw-empty"><Spinner /></div>
			) : !items.length ? (
				<Empty>{t.templateLoadError}</Empty>
			) : (
				['MARKETING', 'UTILITY'].map(category => (
					<section key={category}>
						<h4 className="text-[15px] font-bold">{t.categoryLabels[category]}</h4>
						<p className="mw-hint mb-4">{t.readyWhen[category]}</p>
						<div className="mw-canvas rounded-2xl p-5">
							<div className="mw-lib">
								{items
									.filter(item => item.category === category)
									.sort((a, b) => Number(b.language.startsWith('ar') === isAr) - Number(a.language.startsWith('ar') === isAr))
									.map(item => {
										const status = templates.find(tpl => tpl.name === item.name && tpl.language === item.language)?.status || sent[item.key];
										return (
											<article key={item.key} className="mw-lib__item">
												<div className="mw-lib__head">
													<div className="truncate text-[13px] font-bold" dir="ltr" title={item.name}>{item.name}</div>
													{status ? (
														<StatusTag status={status} t={t} />
													) : (
														<Btn className="is-small is-primary" icon={Send} busy={sending === item.key} disabled={Boolean(sending)} onClick={() => void submit(item)}>{t.readySubmit}</Btn>
													)}
												</div>
												{errors[item.key] ? <p className="mw-error" role="alert">{t.readyFailed}: <span dir="auto">{errors[item.key]}</span></p> : null}
												<TemplateBubble header={item.headerText} body={item.bodyText} footer={item.footerText} buttons={item.buttons} />
											</article>
										);
									})}
							</div>
						</div>
					</section>
				))
			)}
		</Dialog>
	);
}
