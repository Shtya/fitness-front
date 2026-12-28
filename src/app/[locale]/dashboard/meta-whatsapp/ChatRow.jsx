import { useRef } from 'react';
import { EllipsisVertical, Star } from 'lucide-react';
import { careWindowLeftMs, formatListStamp } from './mw-helpers';
import { StatusTicks } from './mw-media';
import { Avatar, IconBtn } from './mw-ui';

const LONG_PRESS_MS = 480;
const SHOWN_LABELS = 2;

export default function ChatRow({ chat, labels = [], isActive, menuOpen, onOpen, onMenu, locale, t }) {
	const press = useRef({ timer: 0, x: 0, y: 0, fired: false });
	const name = chat.displayName || chat.businessName || chat.waId;
	const preview = String(chat.lastMessagePreview || '')
		.replace(/^\[template:(.*)\]$/, '$1')
		.replace(/^Template:\s*/i, '');
	const mine = labels.filter(l => chat.labelIds?.includes(l.id));
	const cancelPress = () => clearTimeout(press.current.timer);

	return (
		<div
			className={`mw-chat ${menuOpen ? 'is-menu-open' : ''}`}
			onContextMenu={e => {
				e.preventDefault();
				cancelPress();
				if (press.current.fired) return;
				// The keyboard's menu key gives no pointer position.
				const box = e.currentTarget.getBoundingClientRect();
				const fromKeys = !e.clientX && !e.clientY;
				onMenu(chat, fromKeys ? box.left + box.width / 2 : e.clientX, fromKeys ? box.bottom : e.clientY);
			}}
			onPointerDown={e => {
				cancelPress();
				press.current.fired = false;
				if (e.pointerType !== 'touch') return;
				const { clientX, clientY } = e;
				press.current = {
					x: clientX,
					y: clientY,
					fired: false,
					timer: setTimeout(() => {
						press.current.fired = true;
						onMenu(chat, clientX, clientY);
					}, LONG_PRESS_MS),
				};
			}}
			onPointerMove={e => {
				if (Math.hypot(e.clientX - press.current.x, e.clientY - press.current.y) > 10) cancelPress();
			}}
			onPointerUp={cancelPress}
			onPointerCancel={cancelPress}
			onClickCapture={e => {
				// Lifting the finger after a long press must not also open the chat.
				if (!press.current.fired) return;
				press.current.fired = false;
				e.preventDefault();
				e.stopPropagation();
			}}
		>
			<button
				type="button"
				className={`mw-row ${isActive ? 'is-active' : ''} ${chat.unreadCount > 0 ? 'is-unread' : ''}`}
				aria-current={isActive || undefined}
				onClick={() => onOpen(chat.id)}
			>
				<Avatar name={name} size={50} leftMs={careWindowLeftMs(chat.lastInboundAt)} />
				<span className="mw-row__body">
					<span className="mw-row__line">
						<bdi className="mw-row__name">{name}</bdi>
						<span className="mw-row__time">{formatListStamp(chat.lastMessageAt, locale, t)}</span>
					</span>
					<span className="mw-row__line">
						<span className="mw-row__last">
							{chat.lastMessageStatus ? <StatusTicks status={chat.lastMessageStatus} t={t} /> : null}
							<bdi className="mw-row__sub">{preview || chat.waId}</bdi>
						</span>
						<span className="flex flex-none items-center gap-1.5">
							{chat.isFavorite ? <Star className="h-3.5 w-3.5 fill-current" style={{ color: '#e0a100' }} /> : null}
							{chat.unreadCount > 0 ? <span className="mw-count">{chat.unreadCount}</span> : null}
						</span>
					</span>
					{mine.length ? (
						<span className="mw-row__labels" title={mine.map(l => l.name).join('، ')}>
							{mine.slice(0, SHOWN_LABELS).map(l => (
								<span key={l.id} className="mw-label">
									<i className="mw-dot" data-color={l.color} />
									<bdi>{l.name}</bdi>
								</span>
							))}
							{mine.length > SHOWN_LABELS ? <span className="mw-label">+{mine.length - SHOWN_LABELS}</span> : null}
						</span>
					) : null}
				</span>
			</button>
			<IconBtn
				label={t.chatOptions}
				aria-haspopup="menu"
				aria-expanded={menuOpen}
				className="mw-chat__more"
				onClick={e => {
					const box = e.currentTarget.getBoundingClientRect();
					onMenu(chat, t.dir === 'rtl' ? box.right : box.left, box.bottom + 4);
				}}
			>
				<EllipsisVertical />
			</IconBtn>
		</div>
	);
}
