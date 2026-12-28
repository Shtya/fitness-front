import { useRef, useState } from 'react';
import { Check, Pencil, Plus, Trash2 } from 'lucide-react';
import { metaWhatsAppApi } from './meta-whatsapp-api';
import { LABEL_COLORS, nextLabelColor } from './labels';
import { Btn, Dialog, Empty, IconBtn } from './mw-ui';

function LabelForm({ label, color: startColor, busy, onSave, onCancel, onDelete, t }) {
	const [name, setName] = useState(label?.name || '');
	const [color, setColor] = useState(startColor);
	const [asking, setAsking] = useState(false);
	return (
		<form
			className="mw-label-form"
			onSubmit={e => {
				e.preventDefault();
				if (name.trim()) onSave({ name: name.trim(), color });
			}}
		>
			<input className="mw-input" dir="auto" autoFocus maxLength={40} value={name} onChange={e => setName(e.target.value)} placeholder={t.labelPlaceholder} aria-label={t.labelName} />
			<div className="mw-swatches" role="radiogroup" aria-label={t.labelColor}>
				{LABEL_COLORS.map(c => (
					<button key={c} type="button" role="radio" aria-checked={color === c} aria-label={t.labelColors[c]} title={t.labelColors[c]} className="mw-swatch" data-color={c} onClick={() => setColor(c)} />
				))}
			</div>
			{asking ? <p className="mw-hint">{t.labelDeleteHint}</p> : null}
			<div className="mw-label-form__foot">
				{onDelete ? (
					<Btn className="is-small is-danger is-quiet" icon={Trash2} disabled={busy} onClick={() => (asking ? onDelete() : setAsking(true))}>
						{asking ? t.labelDeleteSure : t.labelDelete}
					</Btn>
				) : null}
				<span className="flex-1" />
				{onCancel ? <Btn className="is-small is-quiet" onClick={onCancel}>{t.cancel}</Btn> : null}
				<Btn type="submit" className="is-small is-primary" busy={busy} disabled={!name.trim()}>{label ? t.save : t.labelAdd}</Btn>
			</div>
		</form>
	);
}

/** Create, rename and delete categories; opened from a chat, it also ticks the ones that chat is in. */
export default function LabelsDialog({ chat, labels, onAssign, onChanged, onDeleted, onClose, t }) {
	const [ids, setIds] = useState(chat?.labelIds || []);
	const [editing, setEditing] = useState(labels.length ? null : 'new');
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState(null);
	const saves = useRef(Promise.resolve());

	const fail = err => {
		const msg = err?.response?.data?.message;
		setError(/already exists/i.test(msg) ? t.labelTaken : t.labelFailed);
	};

	// One after the other, so quick ticks cannot arrive in the wrong order.
	function assign(next) {
		const before = ids;
		setIds(next);
		setError(null);
		saves.current = saves.current.then(() => onAssign(chat, next)).catch(err => {
			setIds(before);
			fail(err);
		});
	}

	async function change(work) {
		setBusy(true);
		setError(null);
		try {
			const result = await work();
			await onChanged();
			setEditing(null);
			return result;
		} catch (err) {
			fail(err);
			return null;
		} finally {
			setBusy(false);
		}
	}

	async function create(values) {
		const made = await change(() => metaWhatsAppApi.createLabel(values));
		if (made && chat) assign([...ids, made.id]);
	}

	return (
		<Dialog title={chat ? t.labelChat : t.labels} hint={chat ? chat.displayName || chat.businessName || chat.waId : t.labelsHint} closeLabel={t.errorDismiss} onClose={onClose}>
			{error ? <p className="mw-error" role="alert">{error}</p> : null}
			{!labels.length && editing !== 'new' ? <Empty title={t.labelsEmpty} /> : null}
			<div className="mw-labels">
				{labels.map(label =>
					editing === label.id ? (
						<LabelForm
							key={label.id}
							label={label}
							color={label.color}
							busy={busy}
							onSave={values => void change(() => metaWhatsAppApi.updateLabel(label.id, values))}
							onCancel={() => setEditing(null)}
							onDelete={() =>
								void change(async () => {
									await metaWhatsAppApi.deleteLabel(label.id);
									setIds(list => list.filter(id => id !== label.id));
									onDeleted(label.id);
								})
							}
							t={t}
						/>
					) : (
						<div key={label.id} className="mw-label-row">
							{chat ? (
								<button
									type="button"
									role="checkbox"
									aria-checked={ids.includes(label.id)}
									className="mw-label-row__main"
									onClick={() => assign(ids.includes(label.id) ? ids.filter(id => id !== label.id) : [...ids, label.id])}
								>
									<span className="mw-label-row__box"><Check /></span>
									<i className="mw-dot" data-color={label.color} />
									<bdi>{label.name}</bdi>
								</button>
							) : (
								<span className="mw-label-row__main">
									<i className="mw-dot" data-color={label.color} />
									<bdi>{label.name}</bdi>
								</span>
							)}
							<b title={t.labelCount}>{label.count}</b>
							<IconBtn label={`${t.labelEdit}: ${label.name}`} onClick={() => setEditing(label.id)}><Pencil /></IconBtn>
						</div>
					),
				)}
			</div>
			{editing === 'new' ? (
				<LabelForm color={nextLabelColor(labels)} busy={busy} onSave={values => void create(values)} onCancel={labels.length ? () => setEditing(null) : null} t={t} />
			) : (
				<Btn className="is-quiet" icon={Plus} onClick={() => setEditing('new')}>{t.labelNew}</Btn>
			)}
		</Dialog>
	);
}
