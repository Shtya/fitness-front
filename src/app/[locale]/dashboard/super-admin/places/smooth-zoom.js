/** How long the map takes to close most of the gap to where the fingers (or the button) want it, in ms. */
const GLIDE = { pinch: 70, wheel: 110, step: 130 };

/**
 * One glide for every way of zooming: two fingers, the wheel, a double tap and the buttons.
 * Each only sets a target; the map eases towards it frame by frame and stops where it was left,
 * instead of Leaflet's jump to the next whole zoom level. Turn Leaflet's own zoom handlers off with it.
 * It moves the map the way Leaflet's pinch does (`_move`), so tiles and pins follow along.
 */
export default function smoothZoom(map) {
	const box = map.getContainer();
	const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
	let goal = null; // { zoom, spot: the place held still, at: where on screen, pace }
	let seen = 0;
	let pinch = null;

	const limit = zoom => Math.min(map.getMaxZoom(), Math.max(map.getMinZoom(), zoom));
	const pointOf = event => map.mouseEventToContainerPoint(event);
	const stop = () => {
		if (!goal) return;
		goal = null;
		cancelAnimationFrame(map._flyToFrame);
		map._moveEnd(true);
	};
	const frame = now => {
		if (!goal) return;
		const step = Math.min(now - seen, 50);
		seen = now;
		const from = map.getZoom();
		const gap = goal.zoom - from;
		const near = Math.abs(gap) < 0.004;
		const zoom = near || calm.matches ? goal.zoom : from + gap * (1 - Math.exp(-step / goal.pace));
		const centre = map.unproject(map.project(goal.spot, zoom).subtract(goal.at).add(map.getSize().divideBy(2)), zoom);
		map._move(centre, zoom, { flyTo: true });
		if (near && !pinch) stop();
		else map._flyToFrame = requestAnimationFrame(frame); // Leaflet cancels this one when another move begins
	};
	const go = (zoom, at, pace, spot) => {
		const running = goal && performance.now() - seen < 250;
		goal = { zoom: limit(zoom), at, pace, spot: spot || map.containerPointToLatLng(at) };
		if (running) return;
		map.stop();
		seen = performance.now();
		map._moveStart(true, false);
		map._flyToFrame = requestAnimationFrame(frame);
	};
	/** Whole steps, so the map's words are at their sharpest where it stops. */
	const by = (step, at = map.getSize().divideBy(2)) => go(Math.round((goal ? goal.zoom : map.getZoom()) + step), at, GLIDE.step);

	const wheel = event => {
		event.preventDefault();
		const lines = event.deltaMode === 1 ? 20 : event.deltaMode === 2 ? 60 : 1;
		const turn = Math.max(-0.6, Math.min(0.6, (-event.deltaY * lines) / (event.ctrlKey ? 60 : 260)));
		go((goal ? goal.zoom : map.getZoom()) + turn, pointOf(event), GLIDE.wheel);
	};
	const spread = ({ touches: [a, b] }) => {
		const one = pointOf(a);
		const two = pointOf(b);
		return { apart: Math.max(one.distanceTo(two), 1), at: one.add(two).divideBy(2) };
	};
	const touchStart = event => {
		if (event.touches.length !== 2) {
			if (event.touches.length === 1) stop(); // a finger on a gliding map holds it
			return;
		}
		event.preventDefault();
		stop();
		const { apart, at } = spread(event);
		pinch = { apart, zoom: map.getZoom(), spot: map.containerPointToLatLng(at) };
	};
	const touchMove = event => {
		if (!pinch || event.touches.length !== 2) return;
		event.preventDefault();
		const { apart, at } = spread(event);
		go(pinch.zoom + Math.log2(apart / pinch.apart), at, GLIDE.pinch, pinch.spot);
	};
	const touchEnd = event => {
		if (event.touches.length < 2) pinch = null; // the glide finishes by itself
	};
	const double = event => by(event.originalEvent.shiftKey ? -1 : 1, event.containerPoint);
	const pageZoom = event => event.preventDefault(); // Safari would zoom the whole page

	box.addEventListener('wheel', wheel, { passive: false });
	box.addEventListener('touchstart', touchStart, { passive: false });
	box.addEventListener('touchmove', touchMove, { passive: false });
	box.addEventListener('touchend', touchEnd);
	box.addEventListener('touchcancel', touchEnd);
	box.addEventListener('gesturestart', pageZoom);
	map.on('dblclick', double);
	return {
		by,
		stop,
		off() {
			goal = null;
			cancelAnimationFrame(map._flyToFrame);
			box.removeEventListener('wheel', wheel);
			box.removeEventListener('touchstart', touchStart);
			box.removeEventListener('touchmove', touchMove);
			box.removeEventListener('touchend', touchEnd);
			box.removeEventListener('touchcancel', touchEnd);
			box.removeEventListener('gesturestart', pageZoom);
			map.off('dblclick', double);
		},
	};
}
