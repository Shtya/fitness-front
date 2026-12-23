'use client';

import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { AlertCircle, ArrowRight, Check, ChevronRight, Info, Loader2, Trash2, Users } from 'lucide-react';
import api from '@/utils/axios';
import { conversationTitle } from './whatsapp-utils';
import { Avatar } from './workspace/WaAvatar';
import { WaChatPicker } from './workspace/WaChatPicker';
import { Toggle } from './workspace/WaToggle';

const alertsKey = accountId => ['whatsapp', 'assignment-alerts', accountId];
const isGroup = item => item?.type === 'group' || String(item?.providerChatId || '').endsWith('@g.us');

function apiError(error, fallback) {
	const message = error?.response?.data?.message;
	return (Array.isArray(message) ? message[0] : message) || fallback;
}

/**
 * For each staff member: the WhatsApp group that is told when someone writes to a chat
 * assigned to them ("نور بعت مسج دلوقتي").
 */
export default function AssignmentAlertsPanel({ accountId, locale = 'en', staff = [], conversations = [], loading = false }) {
	const ar = String(locale).toLowerCase().startsWith('ar');
	const queryClient = useQueryClient();
	const [pickingFor, setPickingFor] = useState(null);

	const alertsQuery = useQuery({
		queryKey: alertsKey(accountId),
		enabled: Boolean(accountId),
		queryFn: async () => {
			const { data } = await api.get(`/whatsapp/accounts/${accountId}/assignment-alerts`);
			return Array.isArray(data) ? data : [];
		},
	});
	const refresh = () => queryClient.invalidateQueries({ queryKey: alertsKey(accountId) });
	const onError = error => toast.error(apiError(error, ar ? 'تعذر الحفظ' : 'Could not save'));

	const save = useMutation({
		mutationFn: body => api.put(`/whatsapp/accounts/${accountId}/assignment-alerts`, body),
		onSuccess: () => {
			setPickingFor(null);
			toast.success(ar ? 'اتحفظ' : 'Saved');
			return refresh();
		},
		onError,
	});
	const remove = useMutation({
		mutationFn: id => api.delete(`/whatsapp/assignment-alerts/${id}`),
		onSuccess: refresh,
		onError,
	});
	const busy = save.isPending || remove.isPending;

	const groups = useMemo(() => conversations.filter(isGroup), [conversations]);
	const alerts = alertsQuery.data || [];
	const people = [
		...staff.filter(person => person.assignable),
		// Someone who lost access since still shows, so their alert can be removed.
		...alerts
			.filter(alert => !staff.some(person => person.assignable && person.id === alert.userId))
			.map(alert => ({ id: alert.userId, name: alert.userName })),
	];

	if (pickingFor) {
		return (
			<>
				<button type="button" onClick={() => setPickingFor(null)} className="wa-ui-assign__group-toggle !mt-0 !border-t-0">
					<ArrowRight size={15} aria-hidden="true" className={ar ? '' : 'rotate-180'} />
					<span className="truncate">
						{ar ? `اختار الجروب اللي ينبّه ${pickingFor.name}` : `Choose the group that alerts ${pickingFor.name}`}
					</span>
				</button>
				<WaChatPicker
					autoFocus
					locale={ar ? 'ar' : 'en'}
					items={groups}
					accountId={accountId}
					filterServerItem={isGroup}
					busyId={save.isPending ? save.variables?.targetConversationId : ''}
					onPick={group => save.mutate({ userId: pickingFor.id, targetConversationId: group.id })}
					actionIcon={<Check size={17} strokeWidth={2.4} />}
					emptyText={ar ? 'ابحث باسم الجروب' : 'Search for the group by name'}
				/>
			</>
		);
	}

	return (
		<>
			<div className="wa-ui-assign__list wa-ui-scroll">
				{alertsQuery.isLoading || loading ? (
					<div className="wa-ui-assign__empty" role="status">
						<Loader2 size={20} className="animate-spin" aria-hidden="true" />
						<p>{ar ? 'جاري التحميل…' : 'Loading…'}</p>
					</div>
				) : alertsQuery.isError ? (
					<div className="wa-ui-assign__empty" role="alert">
						<AlertCircle size={22} strokeWidth={1.6} aria-hidden="true" />
						<p>{apiError(alertsQuery.error, ar ? 'تعذر تحميل التنبيهات' : 'Could not load the alerts')}</p>
						<button type="button" onClick={refresh} className="wa-ui-btn wa-ui-btn--sm">
							{ar ? 'حاول تاني' : 'Try again'}
						</button>
					</div>
				) : !people.length ? (
					<div className="wa-ui-assign__empty">
						<Users size={22} strokeWidth={1.6} aria-hidden="true" />
						<p>{ar ? 'مفيش موظفين ينفع تعيّن لهم شاتات لسه.' : 'No teammates can be assigned chats yet.'}</p>
					</div>
				) : (
					people.map(person => {
						const alert = alerts.find(item => item.userId === person.id);
						const known = alert && conversations.find(item => item.id === alert.targetConversationId);
						const groupName = alert ? (known && conversationTitle(known)) || alert.targetTitle || (ar ? 'جروب' : 'Group') : '';
						return (
							<div key={person.id} className="wa-ui-assign__person">
								<div className="wa-ui-assign__person-head">
									<button
										type="button"
										disabled={busy}
										onClick={() => setPickingFor(person)}
										className="wa-ui-assign__row"
										aria-label={ar ? `اختار جروب لتنبيه ${person.name}` : `Choose a group to alert ${person.name}`}
									>
										<Avatar label={person.name} size={10} src={person.avatarUrl} />
										<span className="wa-ui-assign__copy">
											<span className="wa-ui-assign__name">
												<span className="truncate">{person.name}</span>
											</span>
											<span className="wa-ui-assign__sub" dir="auto">
												{alert
													? ar
														? `بيتبعت على: ${groupName}`
														: `Sent to: ${groupName}`
													: ar
														? 'اضغط واختار الجروب'
														: 'Tap to choose a group'}
											</span>
										</span>
										{alert ? null : <ChevronRight size={17} className="shrink-0 opacity-50 rtl:rotate-180" aria-hidden="true" />}
									</button>
									{alert ? (
										<>
											<Toggle
												size="sm"
												checked={alert.isActive}
												disabled={busy}
												label={ar ? `تنبيه ${person.name}` : `Alert for ${person.name}`}
												onChange={isActive =>
													save.mutate({ userId: person.id, targetConversationId: alert.targetConversationId, isActive })
												}
											/>
											<button
												type="button"
												disabled={busy}
												onClick={() => remove.mutate(alert.id)}
												title={ar ? 'شيل التنبيه' : 'Remove alert'}
												aria-label={ar ? `شيل تنبيه ${person.name}` : `Remove the alert for ${person.name}`}
												className="wa-ui-icon-btn wa-ui-icon-btn--sm"
											>
												<Trash2 size={15} strokeWidth={1.9} />
											</button>
										</>
									) : null}
								</div>
								{alert?.lastError ? (
									<p className="flex items-start gap-1.5 px-3 pb-2 text-xs text-rose-600 dark:text-rose-400" dir="auto">
										<AlertCircle size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
										<span>{ar ? `آخر تنبيه ما اتبعتش: ${alert.lastError}` : `The last alert was not sent: ${alert.lastError}`}</span>
									</p>
								) : null}
							</div>
						);
					})
				)}
			</div>
			<div className="wa-ui-modal__footer">
				<p className="wa-ui-modal__footer-note">
					<Info size={14} strokeWidth={2} aria-hidden="true" />
					<span>
						{ar
							? 'مثال: «نور بعت مسج دلوقتي». تنبيه واحد لكل شات لحد ما الموظف يفتحه أو حد يرد.'
							: 'Example: “نور بعت مسج دلوقتي” (Nour sent a message now). One alert per chat until they open it or someone replies.'}
					</span>
				</p>
			</div>
		</>
	);
}
