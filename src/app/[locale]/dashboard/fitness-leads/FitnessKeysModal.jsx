'use client';

import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ExternalLink, KeyRound, LoaderCircle, Trash2, X } from 'lucide-react';
import { fitnessLeadsApi } from './fitness-leads-api';

export default function FitnessKeysModal({ open, onClose, isAr, copy, onSaved }) {
	const [loading, setLoading] = useState(false);
	const [saving, setSaving] = useState(false);
	const [removing, setRemoving] = useState(false);
	const [error, setError] = useState('');
	const [success, setSuccess] = useState('');
	const [data, setData] = useState(null);
	const [activeId, setActiveId] = useState(null);
	const [fields, setFields] = useState({});

	const load = async () => {
		setLoading(true);
		setError('');
		try {
			const res = await fitnessLeadsApi.credentials();
			setData(res);
			setActiveId(current => current || res?.catalog?.[0]?.id || null);
		} catch (err) {
			setError(err?.response?.data?.message || copy.loadError);
		} finally {
			setLoading(false);
		}
	};

	useEffect(() => {
		if (!open) return;
		setSuccess('');
		setError('');
		setFields({});
		void load();
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [open]);

	const catalog = data?.catalog || [];
	const statuses = useMemo(() => {
		const map = {};
		for (const p of data?.providers || []) map[p.provider] = p;
		return map;
	}, [data]);

	const active = catalog.find(c => c.id === activeId) || catalog[0];
	const activeStatus = active ? statuses[active.id] : null;

	useEffect(() => {
		setFields({});
		setSuccess('');
		setError('');
	}, [activeId]);

	const onSave = async () => {
		if (!active) return;
		setSaving(true);
		setError('');
		setSuccess('');
		try {
			const status = await fitnessLeadsApi.saveCredential(active.id, fields);
			setSuccess(copy.saved);
			setFields({});
			setData(prev => {
				if (!prev) return prev;
				const providers = (prev.providers || []).map(p =>
					p.provider === status.provider ? status : p,
				);
				if (!providers.some(p => p.provider === status.provider)) providers.push(status);
				return { ...prev, providers };
			});
			onSaved?.(status);
		} catch (err) {
			setError(err?.response?.data?.message || copy.saveError);
		} finally {
			setSaving(false);
		}
	};

	const onRemove = async () => {
		if (!active) return;
		if (!window.confirm(copy.removeConfirm)) return;
		setRemoving(true);
		try {
			const status = await fitnessLeadsApi.removeCredential(active.id);
			setSuccess(copy.removed);
			setData(prev => ({
				...prev,
				providers: (prev?.providers || []).map(p =>
					p.provider === status.provider ? status : p,
				),
			}));
			onSaved?.(status);
		} catch (err) {
			setError(err?.response?.data?.message || copy.saveError);
		} finally {
			setRemoving(false);
		}
	};

	if (!open) return null;

	return (
		<AnimatePresence>
			<motion.div
				className="fixed inset-0 z-[1000] flex items-end justify-center bg-black/45 p-3 sm:items-center"
				initial={{ opacity: 0 }}
				animate={{ opacity: 1 }}
				exit={{ opacity: 0 }}
				onMouseDown={e => {
					if (e.target === e.currentTarget) onClose();
				}}
			>
				<motion.div
					role="dialog"
					aria-modal="true"
					initial={{ y: 24, opacity: 0 }}
					animate={{ y: 0, opacity: 1 }}
					exit={{ y: 16, opacity: 0 }}
					className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[var(--ui-line)] bg-[var(--ui-surface)] shadow-[var(--ui-shadow-pop)]"
					onMouseDown={e => e.stopPropagation()}
				>
					<div className="flex items-start justify-between gap-3 border-b border-[var(--ui-line)] px-5 py-4">
						<div>
							<h2 className="flex items-center gap-2 text-lg font-bold text-[var(--ui-ink)]">
								<KeyRound className="h-5 w-5 text-[var(--ui-ok)]" />
								{copy.title}
							</h2>
							<p className="mt-1 text-sm text-[var(--ui-ink-3)]">{copy.subtitle}</p>
						</div>
						<button type="button" onClick={onClose} className="rounded-lg p-2 text-[var(--ui-ink-3)] hover:bg-[var(--ui-hover)]">
							<X className="h-5 w-5" />
						</button>
					</div>

					<div className="grid min-h-0 flex-1 md:grid-cols-[220px_1fr]">
						<aside className="overflow-y-auto border-b border-[var(--ui-line)] bg-[var(--ui-surface-2)] p-3 md:border-b-0 md:border-e">
							{loading && (
								<div className="flex items-center gap-2 px-2 py-3 text-sm text-[var(--ui-ink-3)]">
									<LoaderCircle className="h-4 w-4 animate-spin" />
									{copy.loading}
								</div>
							)}
							{catalog.map(item => {
								const st = statuses[item.id];
								const on = Boolean(st?.configured);
								return (
									<button
										key={item.id}
										type="button"
										onClick={() => setActiveId(item.id)}
										className={`mb-1 flex w-full flex-col rounded-xl px-3 py-2.5 text-start ${
											active?.id === item.id ? 'bg-[var(--ui-surface)] shadow-sm ring-1 ring-[var(--ui-accent)]' : 'hover:bg-[var(--ui-surface)]'
										}`}
									>
										<span className="text-sm font-semibold text-[var(--ui-ink)]">
											{item.name}
											{item.required ? ' *' : ''}
										</span>
										<span className={`mt-1 text-[12px] font-medium ${on ? 'text-[var(--ui-ok)]' : 'text-[var(--ui-ink-3)]'}`}>
											{on
												? `${copy.configured}${st?.lastFour ? ` · ••••${st.lastFour}` : ''}`
												: copy.missing}
										</span>
									</button>
								);
							})}
						</aside>

						<div className="overflow-y-auto p-5">
							{active && (
								<>
									<h3 className="text-base font-bold text-[var(--ui-ink)]">{active.name}</h3>
									<p className="mt-1 text-sm text-[var(--ui-ink-2)]">
										{isAr ? active.purposeAr : active.purposeEn}
									</p>

									<div className="my-4 rounded-xl border border-[color-mix(in_srgb,var(--ui-warn)_30%,transparent)] bg-[color-mix(in_srgb,var(--ui-warn)_9%,transparent)] p-4 text-[var(--ui-ink-2)]">
										<p className="text-sm font-bold">{copy.stepsTitle}</p>
										<ol className="mt-2 list-decimal space-y-1 ps-5 text-xs leading-5">
											{(isAr ? active.stepsAr : active.stepsEn).map((step, i) => (
												<li key={i}>{step}</li>
											))}
										</ol>
										<div className="mt-3 flex flex-wrap gap-2">
											<a
												href={active.signupUrl}
												target="_blank"
												rel="noreferrer"
												className="inline-flex items-center gap-1.5 rounded-lg border border-[color-mix(in_srgb,var(--ui-warn)_30%,transparent)] bg-[var(--ui-surface)] px-3 py-1.5 text-xs font-bold"
											>
												<ExternalLink className="h-3.5 w-3.5" />
												{copy.getKey}
											</a>
											<a
												href={active.docsUrl}
												target="_blank"
												rel="noreferrer"
												className="inline-flex items-center gap-1.5 rounded-lg border border-[color-mix(in_srgb,var(--ui-warn)_30%,transparent)] bg-[var(--ui-surface)] px-3 py-1.5 text-xs font-bold"
											>
												<ExternalLink className="h-3.5 w-3.5" />
												{copy.docs}
											</a>
										</div>
									</div>

									{(active.fields || []).map(field => (
										<div key={field.key} className="mb-3">
											<label className="block text-xs font-semibold text-[var(--ui-ink-3)]">
												{isAr ? field.labelAr : field.labelEn}
											</label>
											<input
												type={field.secret ? 'password' : 'text'}
												value={fields[field.key] || ''}
												disabled={saving}
												onChange={e =>
													setFields(prev => ({ ...prev, [field.key]: e.target.value }))
												}
												placeholder={
													activeStatus?.configured
														? `••••••••${activeStatus.lastFour || ''}`
														: field.placeholder
												}
												className="mt-1 h-11 w-full rounded-xl border border-[var(--ui-line)] bg-[var(--ui-surface-2)] px-3 text-sm outline-none focus:border-[var(--ui-accent)] focus:bg-[var(--ui-surface)]"
											/>
										</div>
									))}

									{error && (
										<p className="mb-3 rounded-lg border border-[color-mix(in_srgb,var(--ui-danger)_30%,transparent)] bg-[color-mix(in_srgb,var(--ui-danger)_9%,transparent)] px-3 py-2 text-sm text-[var(--ui-danger)]">
											{error}
										</p>
									)}
									{success && (
										<p className="mb-3 inline-flex items-center gap-1.5 rounded-lg border border-[color-mix(in_srgb,var(--ui-ok)_30%,transparent)] bg-[color-mix(in_srgb,var(--ui-ok)_9%,transparent)] px-3 py-2 text-sm text-[var(--ui-ok)]">
											<Check className="h-4 w-4" />
											{success}
										</p>
									)}

									<div className="mt-2 flex flex-wrap gap-2">
										<button
											type="button"
											disabled={
												saving ||
												!(active.fields || []).every(f => String(fields[f.key] || '').trim())
											}
											onClick={onSave}
											className="inline-flex h-10 items-center gap-2 rounded-xl bg-[var(--ui-accent)] px-4 text-sm font-semibold text-[var(--ls-on-accent)] disabled:opacity-50"
										>
											{saving && <LoaderCircle className="h-4 w-4 animate-spin" />}
											{copy.save}
										</button>
										{activeStatus?.source === 'database' && (
											<button
												type="button"
												disabled={removing}
												onClick={onRemove}
												className="inline-flex h-10 items-center gap-2 rounded-xl border border-[color-mix(in_srgb,var(--ui-danger)_30%,transparent)] px-4 text-sm font-semibold text-[var(--ui-danger)]"
											>
												{removing ? (
													<LoaderCircle className="h-4 w-4 animate-spin" />
												) : (
													<Trash2 className="h-4 w-4" />
												)}
												{copy.remove}
											</button>
										)}
									</div>
								</>
							)}
						</div>
					</div>
				</motion.div>
			</motion.div>
		</AnimatePresence>
	);
}
