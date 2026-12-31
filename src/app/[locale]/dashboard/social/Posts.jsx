'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { Check, ExternalLink, MessageCircle, Pencil, Send, Share2, ThumbsUp, Trash2 } from 'lucide-react';
import { fileUrl, pictureOf, social, wrong } from './social-lib';
import { Btn, Empty, Sure, Thumb, useWords } from './parts';
import Week from './Week';

const videoOf = p => { const v = p.media?.find(m => m.kind === 'video'); return v && fileUrl(v.file); };

function Waiting({ post, channels, onEdit, onPost, reload }) {
	const { t, f } = useWords();
	const [busy, setBusy] = useState(false);
	const run = async (work, done) => {
		setBusy(true);
		try { await work(); if (done) toast.success(done); } catch (e) { toast.error(wrong(e, t)); }
		setBusy(false);
		reload();
	};
	const again = () => run(() => social.save(post.id, { channelId: post.channelId, text: post.text, link: post.link, media: post.media.map(m => ({ file: m.file })), when: 'now' }));
	const manual = channels.find(c => c.id === post.channelId)?.manual;
	const channel = channels.length > 1 && channels.find(c => c.id === post.channelId);
	return (
		<li className={`so-row is-${post.status}`}>
			{(pictureOf(post) || videoOf(post)) && <Thumb src={pictureOf(post)} video={videoOf(post)} />}
			<div className="so-row__main">
				<p className="so-row__text" dir="auto">{post.text || t.noText}</p>
				<p className="so-row__meta"><b>{t.status[post.status]}</b>{post.scheduledAt && <span>{f.when(post.scheduledAt)}</span>}{channel && <span>{channel.name}</span>}</p>
				{post.problem && (
					<p className="so-row__why">
						{t.problems[post.problem] || t.problems.other}
						{post.nextTryAt && post.status === 'scheduled' && ` ${t.retryAt(f.when(post.nextTryAt))}.`}
						{['rejected', 'permission', 'blocked'].includes(post.problem) && post.problemDetail && <small dir="auto">{t.saidBy} {post.problemDetail}</small>}
					</p>
				)}
				{post.status !== 'publishing' && (
					<div className="so-row__acts">
						{post.status === 'ready' && <Btn kind="main" icon={Send} onClick={() => onPost(post)}>{t.postNow}</Btn>}
						<Btn kind={post.status === 'ready' ? 'quiet' : 'soft'} icon={Pencil} onClick={() => onEdit(post)}>{t.edit}</Btn>
						{post.status === 'unknown' && manual && <Btn icon={Check} busy={busy} onClick={() => run(() => social.done(post.id, null), t.isOut)}>{t.itIsOut}</Btn>}
						{post.status === 'unknown' ? <Sure label={t.sendAgain} icon={Send} yes={t.sureAgain} note={t.problems.unsure} busy={busy} onYes={again} /> : post.status === 'failed' && <Btn kind="quiet" icon={Send} busy={busy} onClick={again}>{t.sendAgain}</Btn>}
						<Sure label={t.remove} icon={Trash2} yes={t.sureRemove} busy={busy} onYes={() => run(() => social.remove(post.id), t.removed)} />
					</div>
				)}
			</div>
		</li>
	);
}

function Published({ post, channels, onOpen }) {
	const { t, f } = useWords();
	const manual = channels.find(c => c.id === post.channelId)?.manual;
	const fresh = post.reactions - post.seenReactions;
	const channel = channels.length > 1 && channels.find(c => c.id === post.channelId);
	return (
		<li className="so-row">
			{(pictureOf(post) || videoOf(post)) && <Thumb src={pictureOf(post)} video={videoOf(post)} />}
			<div className="so-row__main">
				{manual ? <p className="so-row__text" dir="auto">{post.text || t.noText}</p> : <button type="button" className="so-row__open" onClick={() => onOpen(post)}><span className="so-row__text" dir="auto">{post.text || t.noText}</span></button>}
				<p className="so-row__meta"><span>{f.ago(post.publishedAt)}</span>{channel && <span>{channel.name}</span>}</p>
			</div>
			{!manual && <dl className="so-nums">
				<div><dt><ThumbsUp aria-hidden /><span className="sr-only">{t.reactions}</span></dt><dd>{f.number(post.reactions)}{fresh > 0 && <em>{t.fresh(f.number(fresh))}</em>}</dd></div>
				<div><dt><MessageCircle aria-hidden /><span className="sr-only">{t.commentsN}</span></dt><dd>{f.number(post.comments)}</dd></div>
				<div><dt><Share2 aria-hidden /><span className="sr-only">{t.shares}</span></dt><dd>{f.number(post.shares)}</dd></div>
			</dl>}
			{post.permalink && <a className="so-icon" href={post.permalink} target="_blank" rel="noreferrer" aria-label={t.openOnFb}><ExternalLink /></a>}
		</li>
	);
}

export default function Posts({ data, channels, onOpen, onEdit, onPost, onAdd, onMore, reload }) {
	const { t } = useWords();
	const [busy, setBusy] = useState(false);
	const { open, published, more } = data;
	const needs = open.filter(p => ['failed', 'unknown', 'publishing'].includes(p.status) || (p.status === 'scheduled' && p.problem));
	const ready = open.filter(p => p.status === 'ready');
	const drafts = open.filter(p => p.status === 'draft');
	const group = (title, list) => list.length > 0 && (
		<section>
			<h2>{title}</h2>
			<ul className="so-list">{list.map(p => <Waiting key={p.id} post={p} channels={channels} onEdit={onEdit} onPost={onPost} reload={reload} />)}</ul>
		</section>
	);
	return (
		<>
			{group(t.readyList, ready)}
			<Week posts={[...open, ...published]} onAdd={onAdd} onOpen={p => (p.status === 'published' ? onOpen(p) : p.status === 'ready' ? onPost(p) : p.status !== 'publishing' && onEdit(p))} />
			{group(t.needsYou, needs)}
			{group(t.drafts, drafts)}
			<section>
				<h2>{t.published}</h2>
				{published.length ? <ul className="so-list">{published.map(p => <Published key={p.id} post={p} channels={channels} onOpen={onOpen} />)}</ul> : <Empty title={channels.some(c => c.active && !c.manual) ? t.noPublished : t.noPublishedYet} />}
				{more && <Btn busy={busy} className="so-more" onClick={async () => { setBusy(true); await onMore().catch(e => toast.error(wrong(e, t))); setBusy(false); }}>{t.more}</Btn>}
			</section>
		</>
	);
}
