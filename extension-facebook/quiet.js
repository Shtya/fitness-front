// Runs only in the tab this extension opens to post, before Facebook's own code. Facebook draws nothing in a tab that
// is not in front, so this tab is told that it is; the person stays where he was.
(() => {
	const say = (on, name, value) => Object.defineProperty(on, name, { configurable: true, get: () => value });
	say(Document.prototype, 'hidden', false);
	say(Document.prototype, 'visibilityState', 'visible');
	Document.prototype.hasFocus = () => true;
	for (const type of ['visibilitychange', 'pagehide', 'freeze']) window.addEventListener(type, event => event.stopImmediatePropagation(), true);
	// Chrome sends no frames to a tab behind the others.
	const frame = window.requestAnimationFrame.bind(window);
	const drop = window.cancelAnimationFrame.bind(window);
	const waiting = new Map();
	window.requestAnimationFrame = draw => {
		const go = () => { if (!waiting.has(id)) return; clearTimeout(waiting.get(id)); waiting.delete(id); drop(id); draw(performance.now()); };
		const id = frame(go);
		waiting.set(id, setTimeout(go, 50));
		return id;
	};
	window.cancelAnimationFrame = id => { clearTimeout(waiting.get(id)); waiting.delete(id); drop(id); };
})();
