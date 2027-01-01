// Runs in a Facebook tab before the page itself, only while a list of posts is read: as the page is scrolled Facebook
// sends the next posts as data, and this keeps a copy for story.js. Nothing is sent anywhere.
(() => {
	const heard = (window.so7bafitHeard = []);
	const keep = text => { if (typeof text === 'string' && text.includes('"comet_sections"')) heard.push(text); };
	const open = XMLHttpRequest.prototype.open;
	XMLHttpRequest.prototype.open = function (method, url, ...rest) {
		if (String(url).includes('/graphql')) this.addEventListener('load', () => { try { keep(this.responseText); } catch { /* not text */ } });
		return open.call(this, method, url, ...rest);
	};
	const get = window.fetch;
	window.fetch = function (...args) {
		const answer = get.apply(this, args);
		if (String(args[0]?.url || args[0]).includes('/graphql')) answer.then(r => r.clone().text()).then(keep, () => {});
		return answer;
	};
})();
