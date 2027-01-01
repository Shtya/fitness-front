'use client';

import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { ArrowLeft, ArrowRight, Check, ExternalLink, Eye, EyeOff, MessageCircle, Reply, Send, Share2, Sparkles, ThumbsUp } from 'lucide-react';
import { fileUrl, pictureOf, social, wrong } from './social-lib';
import { Btn, Empty, Face, useWords } from './parts';

/** A box that writes as the Page. Enter makes a new line: only the button sends. */
function WriteBox({ placeholder, onSend, onSuggest, focus, onCancel }) {
	const { t } = useWords();
	const [text, setText] = useState('');
	const [busy, setBusy] = useState('');
	const alive = useRef(true);
	useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
	const run = async (key, work) => {
		setBusy(key);
		try { await work(); } catch (e) { toast.error(wrong(e, t)); }
		if (alive.current) setBusy('');
	};
	return (
		<div className="so-box">
			<textarea rows={2} dir="auto" autoFocus={focus} maxLength={8000} aria-label={placeholder} placeholder={placeholder} value={text} onChange={e => setText(e.target.value)} />
			<div>
				<Btn kind="main" icon={Send} busy={busy === 'send'} disabled={!text.trim() || Boolean(busy)} onClick={() => run('send', async () => { await onSend(text.trim()); setText(''); })}>{t.send}</Btn>
				{onSuggest && <Btn kind="quiet" icon={Sparkles} busy={busy === 'ai'} disabled={Boolean(busy)} onClick={() => run('ai', async () => setText((await onSuggest()).text))}>{t.suggest}</Btn>}
				{onCancel && <Btn kind="quiet" onClick={onCancel}>{t.no}</Btn>}
			</div>
		</div>
	);
}

export function Comment({ comment: c, post, onOpenPost, onChange, reload, inbox }) {
	const { t, f } = useWords();
	const [open, setOpen] = useState(false);
	const [busy, setBusy] = useState('');
	const name = c.mine ? t.you : c.authorName || t.someone;
	const act = async (key, work, done) => {
		setBusy(key);
		try { onChange(await work()); if (done) done(); } catch (e) { toast.error(wrong(e, t)); }
		setBusy('');
	};
	const dismiss = () => act('no', () => social.dismiss(c.id, true), () => toast(k => <span className="so-toast">{t.noNeedDone}<button type="button" onClick={() => { toast.dismiss(k.id); social.dismiss(c.id, false).then(reload, e => toast.error(wrong(e, t))); }}>{t.undo}</button></span>));
	return (
		<li className={`so-com ${c.mine ? 'is-mine' : ''} ${c.parentExternalId && !inbox ? 'is-under' : ''} ${c.hidden ? 'is-hidden' : ''} ${inbox ? 'is-inbox' : ''}`}>
			<Face name={name} size={inbox ? 40 : 34} />
			<div>
				<div className="so-com__said">
				<p className="so-com__who"><b dir="auto">{name}</b><time dateTime={c.writtenAt}>{f.ago(c.writtenAt)}</time>{c.hidden && <em>{t.hiddenTag}</em>}{!c.mine && c.answered && <em className="is-ok"><Check aria-hidden />{t.answered}</em>}</p>
				{c.text && <p className="so-com__text" dir="auto">{c.text}</p>}
				{c.imageUrl && <img className="so-com__pic" src={c.imageUrl} alt={t.attachment} loading="lazy" />}
				</div>
				{!c.mine && !open && (
					<div className="so-com__acts">
						<Btn kind={c.answered ? 'quiet' : 'soft'} icon={Reply} onClick={() => setOpen(true)}>{t.reply}</Btn>
						<Btn kind={`quiet ${c.liked ? 'is-on' : ''}`} icon={ThumbsUp} busy={busy === 'like'} aria-pressed={c.liked} onClick={() => act('like', () => social.like(c.id, !c.liked))}>{c.likes > 0 ? f.number(c.likes) : c.liked ? t.liked : t.like}</Btn>
						<Btn kind="quiet" icon={c.hidden ? Eye : EyeOff} busy={busy === 'hide'} onClick={() => act('hide', () => social.hide(c.id, !c.hidden), () => !c.hidden && toast.success(t.hideDone))}>{c.hidden ? t.unhide : t.hide}</Btn>
						{!c.answered && !c.dismissed && inbox && <Btn kind="quiet" icon={Check} busy={busy === 'no'} onClick={dismiss}>{t.noNeed}</Btn>}
					</div>
				)}
				{open && <WriteBox focus placeholder={t.replyPh} onCancel={() => setOpen(false)} onSuggest={c.text ? () => social.writeReply(c.id) : null} onSend={async text => { const thread = await social.reply(c.id, text); toast.success(t.sent); setOpen(false); onChange({ ...c, answered: true }, thread); }} />}
			</div>
			{inbox && post && <button type="button" className="so-com__post" title={t.openPost} onClick={() => onOpenPost(post)}>{pictureOf(post) && <img src={pictureOf(post)} alt="" />}<span><small>{t.onPost}</small><span className="so-says" dir="auto">{post.text || t.noText}</span></span></button>}
		</li>
	);
}

export function Inbox({ stamp, onOpenPost, onCount }) {
	const { t } = useWords();
	const [all, setAll] = useState(false);
	const [data, setData] = useState(null);
	const [failed, setFailed] = useState('');
	const [busy, setBusy] = useState(false);
	const [again, setAgain] = useState(0);
	const reload = () => { setAgain(n => n + 1); onCount(); };
	useEffect(() => {
		let on = true;
		social.inbox(all).then(d => on && (setData(d), setFailed('')), e => on && setFailed(wrong(e, t)));
		return () => { on = false; };
	}, [all, stamp, again, t]);
	const posts = Object.fromEntries((data?.posts || []).map(p => [p.id, p]));
	const change = next => {
		setData(d => ({ ...d, items: d.items.map(c => (c.id === next.id ? { ...c, ...next } : c)).filter(c => all || (!c.answered && !c.dismissed && !c.hidden)) }));
		onCount();
	};
	const more = async () => {
		setBusy(true);
		try { const d = await social.inbox(all, data.items.at(-1).writtenAt); setData(o => ({ items: [...o.items, ...d.items], posts: [...o.posts, ...d.posts], more: d.more })); } catch (e) { toast.error(wrong(e, t)); }
		setBusy(false);
	};
	return (
		<section className="so-inbox">
			<div className="so-switch" role="group">
				{[false, true].map(key => <label key={String(key)}><input type="radio" name="inbox" checked={all === key} onChange={() => { setData(null); setAll(key); }} /><span>{key ? t.all : t.waiting}</span></label>)}
			</div>
			{failed ? <Empty title={failed}><Btn onClick={reload}>{t.retry}</Btn></Empty> : !data ? <div className="so-bones" aria-hidden><i /><i /><i /></div> : !data.items.length ? <Empty icon={all ? MessageCircle : Check} title={all ? t.allEmpty : t.inboxEmpty}>{!all && t.inboxEmptyHint}</Empty> : (
				<ul className="so-coms">{data.items.map(c => <Comment key={c.id} inbox comment={c} post={posts[c.postId]} onOpenPost={onOpenPost} onChange={change} reload={reload} />)}</ul>
			)}
			{data?.more && <Btn className="so-more" busy={busy} onClick={more}>{t.olderComments}</Btn>}
		</section>
	);
}

/** Comments on the post first to last, each with what was written under it. */
export function inThreads(list) {
	const ids = new Set(list.map(c => c.externalId));
	const under = {};
	const top = [];
	for (const c of list) c.parentExternalId && ids.has(c.parentExternalId) ? (under[c.parentExternalId] ||= []).push(c) : top.push(c);
	const walk = c => [c, ...(under[c.externalId] || []).flatMap(walk)];
	return top.flatMap(walk);
}

const FACES = { LIKE: '👍', LOVE: '❤️', CARE: '🤗', HAHA: '😆', WOW: '😮', SAD: '😢', ANGRY: '😡' };

export function PostView({ id, stamp, onClose, onCount }) {
	const { t, f, rtl } = useWords();
	const [data, setData] = useState(null);
	const [people, setPeople] = useState(null);
	const [failed, setFailed] = useState('');
	const load = () => social.thread(id).then(d => { setData(d); setFailed(''); }, e => setFailed(wrong(e, t)));
	useEffect(() => { load(); }, [id, stamp]);
	useEffect(() => { social.reactions(id).then(setPeople, () => setPeople('failed')); social.seen(id).catch(() => {}); }, [id]);
	const Back = rtl ? ArrowRight : ArrowLeft;
	const post = data?.post;
	const video = post?.media?.find(m => m.kind === 'video');
	const named = Array.isArray(people) ? people.filter(p => p.name) : [];
	const nameless = post && Array.isArray(people) ? Math.max(0, post.reactions - named.length) : 0;
	return (
		<div className="so-one">
			<header className="so-sub">
				<button type="button" className="so-icon" aria-label={t.back} onClick={onClose}><Back /></button>
				<h1>{post ? f.when(post.publishedAt) : t.published}</h1>
				{post?.permalink && <a className="so-btn" href={post.permalink} target="_blank" rel="noreferrer"><ExternalLink aria-hidden />{t.openOnFb}</a>}
			</header>
			{failed ? <Empty title={failed}><Btn onClick={load}>{t.retry}</Btn></Empty> : !post ? <div className="so-bones" aria-hidden><i /><i /></div> : (
				<div className="so-one__cols">
					<div>
						<article className="so-one__post">
							{video ? <video src={fileUrl(video.file)} controls preload="metadata" /> : pictureOf(post) && <img src={pictureOf(post)} alt="" />}
							<p dir="auto">{post.text || t.noText}</p>
							<p className="so-one__nums"><span><ThumbsUp aria-hidden /><b>{f.number(post.reactions)}</b> {t.reactions}</span><span><MessageCircle aria-hidden /><b>{f.number(post.comments)}</b> {t.commentsN}</span><span><Share2 aria-hidden /><b>{f.number(post.shares)}</b> {t.shares}</span></p>
						</article>
						<section>
							<h2>{t.who}</h2>
							{people === 'failed' ? <p className="so-hint">{t.namesFailed}</p> : !people ? <div className="so-bones" aria-hidden><i /></div> : !post.reactions ? <p className="so-hint">{t.noReactions}</p> : (
								<>
									<ul className="so-people">{named.map((p, i) => <li key={i}><span role="img" aria-label={t.types[p.type] || t.types.LIKE}>{FACES[p.type] || FACES.LIKE}</span><span dir="auto">{p.name}</span></li>)}</ul>
									{nameless > 0 && <p className="so-hint">{t.hiddenNames(f.number(nameless))}</p>}
								</>
							)}
						</section>
					</div>
					<section>
						<h2>{t.thread}</h2>
						<WriteBox placeholder={t.commentAsPage} onSend={async text => { setData(await social.commentOn(id, text)); }} />
						{data.comments.length ? <ul className="so-coms">{inThreads(data.comments).map(c => <Comment key={c.id} comment={c} onChange={(next, thread) => { thread ? setData(thread) : setData(d => ({ ...d, comments: d.comments.map(x => (x.id === next.id ? next : x)) })); onCount(); }} reload={load} />)}</ul> : <p className="so-hint">{t.noComments}</p>}
					</section>
				</div>
			)}
		</div>
	);
}
