import test from 'node:test';
import assert from 'node:assert/strict';
import { bottomSubFromColor, classifyGarment } from './shape.js';

const W = 160;
const H = 200;

/** RGBA canvas with a plain or checkerboard background, then the garment drawn as rectangles. */
function canvas({ checker = false } = {}) {
	const data = new Uint8ClampedArray(W * H * 4);
	for (let y = 0; y < H; y += 1) {
		for (let x = 0; x < W; x += 1) {
			const i = (y * W + x) * 4;
			const light = checker ? ((Math.floor(x / 8) + Math.floor(y / 8)) % 2 ? 255 : 204) : 245;
			data[i] = light;
			data[i + 1] = light;
			data[i + 2] = light;
			data[i + 3] = 255;
		}
	}
	const fill = (x0, y0, x1, y1, [r, g, b] = [30, 40, 70]) => {
		for (let y = Math.max(0, y0); y < Math.min(H, y1); y += 1) {
			for (let x = Math.max(0, x0); x < Math.min(W, x1); x += 1) {
				const i = (y * W + x) * 4;
				data[i] = r;
				data[i + 1] = g;
				data[i + 2] = b;
			}
		}
	};
	return { data, fill };
}

function trousers(opts) {
	const c = canvas(opts);
	c.fill(50, 10, 110, 70, opts?.color); // waist + hips
	c.fill(50, 70, 77, 192, opts?.color); // left leg
	c.fill(83, 70, 110, 192, opts?.color); // right leg
	return c.data;
}
function tshirt(opts) {
	const c = canvas(opts);
	c.fill(20, 30, 140, 70); // shoulders + short sleeves
	c.fill(45, 20, 115, 185); // body
	return c.data;
}
function longSleeve(opts) {
	const c = canvas(opts);
	c.fill(45, 20, 115, 185); // body
	c.fill(15, 30, 45, 182); // left sleeve down to the hem
	c.fill(115, 30, 145, 182); // right sleeve
	return c.data;
}
function hoodie(opts) {
	const c = canvas(opts);
	c.fill(65, 6, 95, 40); // hood
	c.fill(45, 34, 115, 190); // body
	c.fill(15, 40, 45, 186);
	c.fill(115, 40, 145, 186);
	return c.data;
}
function shoePair(opts) {
	const c = canvas(opts);
	c.fill(30, 40, 72, 180, [240, 236, 230]); // left shoe from above
	c.fill(88, 40, 130, 180, [240, 236, 230]); // right shoe
	c.fill(38, 60, 64, 120, [40, 40, 40]);
	c.fill(96, 60, 122, 120, [40, 40, 40]);
	return c.data;
}
function shoe(opts) {
	const c = canvas(opts);
	c.fill(10, 120, 150, 170);
	c.fill(10, 100, 70, 120);
	return c.data;
}

for (const checker of [false, true]) {
	const bg = checker ? 'checkerboard' : 'plain';
	test(`trousers are bottoms (${bg} background)`, () => {
		const r = classifyGarment(trousers({ checker }), W, H, { primaryHex: '#4b5320' });
		assert.equal(r.category, 'bottom');
		assert.equal(r.subcategory, 'chinos');
	});
	test(`a short-sleeve top is a T-shirt (${bg})`, () => {
		const r = classifyGarment(tshirt({ checker }), W, H);
		assert.deepEqual([r.category, r.subcategory], ['top', 'tshirt']);
	});
	test(`sleeves down to the hem are long sleeves (${bg})`, () => {
		const r = classifyGarment(longSleeve({ checker }), W, H);
		assert.deepEqual([r.category, r.subcategory], ['top', 'knit']);
	});
	test(`a hoodie is a long-sleeve top (${bg})`, () => {
		const r = classifyGarment(hoodie({ checker }), W, H);
		assert.deepEqual([r.category, r.subcategory], ['top', 'knit']);
	});
	test(`a pair of shoes seen from above is shoes (${bg})`, () => {
		const r = classifyGarment(shoePair({ checker }), W, H);
		assert.equal(r.category, 'shoes');
	});
	test(`a wide low shape is shoes (${bg})`, () => {
		const r = classifyGarment(shoe({ checker }), W, H);
		assert.equal(r.category, 'shoes');
	});
}

test('blue trousers are jeans, others chinos', () => {
	assert.equal(bottomSubFromColor('#3b5f8a'), 'jeans');
	assert.equal(bottomSubFromColor('#6b6f4e'), 'chinos');
	assert.equal(bottomSubFromColor('#222222'), 'chinos');
});

test('an empty photo gives no answer', () => {
	assert.equal(classifyGarment(canvas().data, W, H), null);
});
