import { CircleCheckBig, ExternalLink, LayoutTemplate, Mail, MailOpen, Phone, Star, StarOff, Tags, UserRound, X } from 'lucide-react';

/**
 * Everything the chat menu can do (right click, long press, or the ⋮ button).
 * To add an action, add an entry here and its text to mw-copy.js:
 *   label  (chat, t) => text
 *   icon   (chat) => lucide icon
 *   run    (chat, does) => what happens; `does` is built in MetaWhatsAppWorkspace (chatMenuDoes)
 *   show   optional (chat, { isActive }) => false hides it
 *   group  a line is drawn between groups; danger: true paints it red
 */
export const CHAT_ACTIONS = [
	{
		id: 'pick',
		group: 'state',
		label: (_, t) => t.pickChat,
		icon: () => CircleCheckBig,
		run: (chat, does) => does.pick(chat),
	},
	{
		id: 'unread',
		group: 'state',
		label: (chat, t) => (chat.unreadCount > 0 ? t.markRead : t.markUnread),
		icon: chat => (chat.unreadCount > 0 ? MailOpen : Mail),
		run: (chat, does) => does.setUnread(chat, !(chat.unreadCount > 0)),
	},
	{
		id: 'favorite',
		group: 'state',
		label: (chat, t) => (chat.isFavorite ? t.removeFavorite : t.addFavorite),
		icon: chat => (chat.isFavorite ? StarOff : Star),
		run: (chat, does) => does.toggleFavorite(chat),
	},
	{
		id: 'labels',
		group: 'state',
		label: (_, t) => t.menuLabels,
		icon: () => Tags,
		// Missing until the server has categories.
		show: chat => Boolean(chat.labelIds),
		run: (chat, does) => does.editLabels(chat),
	},
	{
		id: 'template',
		group: 'talk',
		label: (_, t) => t.menuSendTemplate,
		icon: () => LayoutTemplate,
		run: (chat, does) => does.sendTemplate(chat),
	},
	{
		id: 'new-tab',
		group: 'talk',
		label: (_, t) => t.menuNewTab,
		icon: () => ExternalLink,
		run: (chat, does) => does.openInNewTab(chat),
	},
	{
		id: 'copy-phone',
		group: 'copy',
		label: (_, t) => t.menuCopyPhone,
		icon: () => Phone,
		show: chat => Boolean(chat.waId),
		run: (chat, does) => does.copy(`+${chat.waId}`),
	},
	{
		id: 'copy-name',
		group: 'copy',
		label: (_, t) => t.menuCopyName,
		icon: () => UserRound,
		show: chat => Boolean(chat.displayName || chat.businessName),
		run: (chat, does) => does.copy(chat.displayName || chat.businessName),
	},
	{
		id: 'close',
		group: 'close',
		label: (_, t) => t.closeChat,
		icon: () => X,
		show: (_, { isActive }) => isActive,
		run: (_, does) => does.close(),
	},
];
