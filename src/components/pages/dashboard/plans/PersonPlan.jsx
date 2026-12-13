'use client';

/**
 * One person's version of a shared plan (workout or meal): the buttons in a plan's people list,
 * the note at the top of the editor, and the "back to original" confirmation. Text comes from
 * the page's own namespace (`personPlan.*` exists in both workoutPlans and nutrition).
 */

import { useCallback, useState } from 'react';
import { PencilLine, RotateCcw, UserRound } from 'lucide-react';
import api from '@/utils/axios';
import Button from '@/components/atoms/Button';
import { Notification } from '@/config/Notification';
import './person-plan.css';

export function PersonPlanActions({ person, t, busy, onEdit, onReset }) {
	if (!onEdit && !onReset) return null;
	return (
		<div className='pp-actions'>
			{person.hasOwnVersion && (
				<span className='pp-own' title={t('personPlan.ownHint')}>
					{t('personPlan.own')}
				</span>
			)}
			{person.hasOwnVersion && onReset && (
				<button type='button' className='pp-btn' onClick={() => onReset(person)} disabled={busy} title={t('personPlan.reset')} aria-label={t('personPlan.reset')}>
					<RotateCcw aria-hidden />
				</button>
			)}
			{onEdit && (
				<button type='button' className='pp-btn is-primary' onClick={() => onEdit(person)} disabled={busy} aria-label={t('personPlan.edit')}>
					{busy ? <span className='pp-spin' aria-hidden /> : <PencilLine aria-hidden />}
					<span>{t('personPlan.edit')}</span>
				</button>
			)}
		</div>
	);
}

export function PersonPlanNote({ t, name, hasOwnVersion }) {
	return (
		<div className='pp-note' role='note'>
			<span className='pp-note__icon' aria-hidden>
				<UserRound />
			</span>
			<p dir='auto'>{t(hasOwnVersion ? 'personPlan.hintOwn' : 'personPlan.hint', { name })}</p>
		</div>
	);
}

export function PersonPlanResetConfirm({ t, name, loading, onCancel, onConfirm }) {
	return (
		<>
			<p className='pp-confirm' dir='auto'>{t('personPlan.resetMsg', { name })}</p>
			<div className='gm-modal-foot'>
				<Button color='neutral' name={t('personPlan.cancel')} onClick={onCancel} disabled={loading} />
				<Button name={t('personPlan.reset')} onClick={onConfirm} loading={loading} disabled={loading} icon={<RotateCcw className='size-4' />} />
			</div>
		</>
	);
}

const errorText = e => {
	const m = e?.response?.data?.message;
	return Array.isArray(m) ? m.join(', ') : typeof m === 'string' ? m : '';
};

/**
 * Open, save and reset one person's version of `plan`.
 * base: the plan's API path, e.g. `/plans/${id}` or `/nutrition/meal-plans/${id}`.
 * onChanged: reload the people list after a save or reset.
 */
export function usePersonPlan({ t, plan, base, onChanged }) {
	const [editing, setEditing] = useState(null); // { person, hasOwnVersion, plan }
	const [busyId, setBusyId] = useState(null);
	const [resetting, setResetting] = useState(null); // person
	const [resetLoading, setResetLoading] = useState(false);

	const open = useCallback(async person => {
		if (!plan?.id || !base) return;
		setBusyId(person.id);
		try {
			const { data } = await api.get(`${base}/people/${person.id}`);
			setEditing({ person: { ...person, ...(data?.person || {}) }, hasOwnVersion: !!data?.hasOwnVersion, plan: data?.plan });
		} catch (e) {
			Notification(errorText(e) || t('personPlan.loadFailed'), 'error');
		} finally {
			setBusyId(null);
		}
	}, [plan?.id, base, t]);

	const save = useCallback(async payload => {
		if (!editing || !base) return;
		try {
			await api.put(`${base}/people/${editing.person.id}`, payload, { headers: { 'Content-Type': 'application/json' } });
			Notification(t('personPlan.saved', { name: editing.person.name || '' }), 'success');
			setEditing(null);
			onChanged?.();
		} catch (e) {
			Notification(errorText(e) || t('personPlan.saveFailed'), 'error');
		}
	}, [editing, base, t, onChanged]);

	const confirmReset = useCallback(async () => {
		if (!resetting || !base) return;
		setResetLoading(true);
		try {
			await api.post(`${base}/people/${resetting.id}/reset`);
			Notification(t('personPlan.resetDone', { name: resetting.name || '' }), 'success');
			setResetting(null);
			onChanged?.();
		} catch (e) {
			Notification(errorText(e) || t('personPlan.saveFailed'), 'error');
		} finally {
			setResetLoading(false);
		}
	}, [resetting, base, t, onChanged]);

	return {
		editing,
		busyId,
		resetting,
		resetLoading,
		open,
		save,
		close: () => setEditing(null),
		askReset: person => setResetting(person),
		cancelReset: () => setResetting(null),
		confirmReset,
	};
}
