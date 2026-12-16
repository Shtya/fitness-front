/**
 * Ready-made pictures for the branding images, drawn on a canvas in the organization's own
 * colors: background patterns for the sign-in screen and header, soft ones for the default
 * picture, and monogram marks for the logos. Each one becomes an ordinary image file, so it
 * is saved exactly like a picture the admin uploads.
 */

// ── Color helpers ────────────────────────────────────────────────────────────
const hex = c => {
  const m = String(c || '').trim().match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (!m) return [37, 99, 235];
  const h = m[1].length === 3 ? m[1].replace(/./g, x => x + x) : m[1];
  return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
};
const toHex = rgb => '#' + rgb.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
export const mix = (a, b, t) => toHex(hex(a).map((v, i) => v + (hex(b)[i] - v) * t));
export const rgba = (c, a) => `rgba(${hex(c).join(',')},${a})`;

/** Same picture for the same seed, a new one after "shuffle". */
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Palettes the admin can try besides their own colors. [id, en, ar, colors] */
export const PALETTES = [
  ['ocean', 'Ocean', 'محيط', ['#1d4ed8', '#0891b2', '#38bdf8']],
  ['emerald', 'Emerald', 'زمردي', ['#047857', '#0d9488', '#a3e635']],
  ['sunset', 'Sunset', 'غروب', ['#c2410c', '#db2777', '#fbbf24']],
  ['royal', 'Royal', 'ملكي', ['#5b21b6', '#4338ca', '#f472b6']],
  ['night', 'Night', 'ليلي', ['#0f172a', '#1e3a8a', '#22d3ee']],
  ['graphite', 'Graphite', 'جرافيت', ['#18181b', '#3f3f46', '#f59e0b']],
];

// ── Shared strokes ───────────────────────────────────────────────────────────
function base(ctx, w, h, [a, b]) {
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, a);
  g.addColorStop(1, b);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}
function glow(ctx, x, y, r, color, alpha) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(color, alpha));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
}
/** Film grain, so flat gradients look printed rather than banded. */
function grain(ctx, w, h, amount, rand) {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (rand() - 0.5) * amount;
    d[i] += n;
    d[i + 1] += n;
    d[i + 2] += n;
  }
  ctx.putImageData(img, 0, 0);
}
function vignette(ctx, w, h, strength) {
  const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.2, w / 2, h / 2, Math.hypot(w, h) * 0.62);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, `rgba(0,0,0,${strength})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

// ── Background patterns ──────────────────────────────────────────────────────
/** [id, en, ar, draw(ctx, w, h, colors, rand, s)] where s scales strokes to the size. */
const PATTERNS = [
  ['aurora', 'Aurora', 'شفق', (ctx, w, h, [a, b, c], r) => {
    base(ctx, w, h, [mix(a, '#020617', 0.35), b]);
    for (let i = 0; i < 5; i++) glow(ctx, r() * w, r() * h, Math.max(w, h) * (0.35 + r() * 0.3), [c, a, b, '#ffffff', c][i], i === 3 ? 0.18 : 0.55);
  }],
  ['waves', 'Waves', 'أمواج', (ctx, w, h, [a, b, c], r, s) => {
    base(ctx, w, h, [a, b]);
    for (let k = 0; k < 6; k++) {
      const y0 = h * (0.35 + k * 0.11);
      const amp = (18 + r() * 34) * s;
      const len = w / (0.8 + r() * 1.4);
      const ph = r() * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += 4) ctx.lineTo(x, y0 + Math.sin(x / len * Math.PI * 2 + ph) * amp);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fillStyle = k % 2 ? rgba('#ffffff', 0.07) : rgba(c, 0.13);
      ctx.fill();
    }
    glow(ctx, w * 0.85, h * 0.1, Math.max(w, h) * 0.5, '#ffffff', 0.16);
  }],
  ['dots', 'Dots', 'نقاط', (ctx, w, h, [a, b, c], r, s) => {
    base(ctx, w, h, [a, b]);
    glow(ctx, w * 0.1, h * 0.1, Math.max(w, h) * 0.7, c, 0.35);
    const gap = 26 * s;
    const cx = w * (0.75 + r() * 0.2), cy = h * (0.75 + r() * 0.2), far = Math.hypot(w, h);
    for (let y = gap / 2; y < h; y += gap) {
      for (let x = gap / 2; x < w; x += gap) {
        const t = 1 - Math.hypot(x - cx, y - cy) / far;
        ctx.fillStyle = rgba('#ffffff', 0.04 + t * t * 0.3);
        ctx.beginPath();
        ctx.arc(x, y, (1.2 + t * 2.4) * s, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }],
  ['grid', 'Glow grid', 'شبكة مضيئة', (ctx, w, h, [a, b, c], r, s) => {
    base(ctx, w, h, [mix(a, '#020617', 0.55), mix(b, '#020617', 0.45)]);
    glow(ctx, w * (0.2 + r() * 0.6), 0, Math.max(w, h) * 0.75, a, 0.75);
    glow(ctx, w * r(), h, Math.max(w, h) * 0.55, c, 0.35);
    const gap = 44 * s;
    ctx.strokeStyle = rgba('#ffffff', 0.08);
    ctx.lineWidth = Math.max(1, s);
    for (let x = (w % gap) / 2; x < w; x += gap) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = (h % gap) / 2; y < h; y += gap) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    for (let i = 0; i < 10; i++) {
      const x = Math.round(r() * w / gap) * gap + (w % gap) / 2, y = Math.round(r() * h / gap) * gap + (h % gap) / 2;
      glow(ctx, x, y, 14 * s, '#ffffff', 0.5);
    }
  }],
  ['pulse', 'Heartbeat', 'نبض', (ctx, w, h, [a, b, c], r, s) => {
    base(ctx, w, h, [mix(a, '#020617', 0.25), b]);
    glow(ctx, w * 0.5, h * 0.5, Math.max(w, h) * 0.6, c, 0.25);
    const lines = 3 + Math.floor(r() * 2);
    for (let k = 0; k < lines; k++) {
      const y = h * ((k + 1) / (lines + 1));
      const beat = w * (0.2 + r() * 0.6);
      const amp = Math.min(h / (lines + 1), 120 * s) * 0.9;
      ctx.beginPath();
      ctx.moveTo(0, y);
      const pts = [[beat - 60 * s, 0], [beat - 40 * s, -0.12], [beat - 26 * s, 0], [beat - 12 * s, 0.25], [beat, -1], [beat + 14 * s, 0.6], [beat + 26 * s, 0], [beat + 56 * s, -0.18], [beat + 80 * s, 0]];
      for (const [x, v] of pts) ctx.lineTo(x, y + v * amp);
      ctx.lineTo(w, y);
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.strokeStyle = rgba(k === 1 ? c : '#ffffff', 0.12);
      ctx.lineWidth = 10 * s;
      ctx.stroke();
      ctx.strokeStyle = rgba(k === 1 ? c : '#ffffff', k === 1 ? 0.75 : 0.28);
      ctx.lineWidth = 2.2 * s;
      ctx.stroke();
    }
  }],
  ['topo', 'Contours', 'خطوط كنتور', (ctx, w, h, [a, b, c], r, s) => {
    base(ctx, w, h, [a, b]);
    glow(ctx, w * 0.9, h * 0.05, Math.max(w, h) * 0.5, c, 0.3);
    const centers = [[r() * w, r() * h], [r() * w, r() * h]];
    const waves = [1 + r() * 2, 2 + r() * 3, 3 + r() * 2].map(f => [Math.round(f), r() * 6]);
    ctx.lineWidth = 1.4 * s;
    centers.forEach(([cx, cy], ci) => {
      for (let k = 1; k < 26; k++) {
        const R = k * 26 * s;
        ctx.beginPath();
        for (let t = 0; t <= Math.PI * 2 + 0.01; t += 0.04) {
          const wob = waves.reduce((sum, [f, p], i) => sum + Math.sin(t * f + p + k * 0.15) * (6 + i * 3) * s * (1 + k * 0.06), 0);
          const x = cx + Math.cos(t) * (R + wob), y = cy + Math.sin(t) * (R + wob) * 0.8;
          t ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.strokeStyle = rgba(ci ? c : '#ffffff', k % 5 ? 0.1 : 0.22);
        ctx.stroke();
      }
    });
  }],
  ['lowpoly', 'Low poly', 'مضلعات', (ctx, w, h, [a, b, c], r) => {
    const cols = 9, rows = Math.max(4, Math.round(cols * h / w));
    const cw = w / (cols - 1), rh = h / (rows - 1);
    const P = [];
    for (let y = 0; y < rows; y++) {
      P.push([]);
      for (let x = 0; x < cols; x++) {
        const edgeX = x === 0 || x === cols - 1, edgeY = y === 0 || y === rows - 1;
        P[y].push([x * cw + (edgeX ? 0 : (r() - 0.5) * cw * 0.8), y * rh + (edgeY ? 0 : (r() - 0.5) * rh * 0.8)]);
      }
    }
    const fill = pts => {
      const mx = (pts[0][0] + pts[1][0] + pts[2][0]) / 3, my = (pts[0][1] + pts[1][1] + pts[2][1]) / 3;
      const t = (mx / w + my / h) / 2;
      let col = mix(a, b, t);
      col = mix(col, my < h * 0.4 && mx > w * 0.5 ? c : '#ffffff', r() * 0.16);
      ctx.fillStyle = mix(col, '#000000', r() * 0.12);
      ctx.strokeStyle = ctx.fillStyle;
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    };
    for (let y = 0; y < rows - 1; y++) {
      for (let x = 0; x < cols - 1; x++) {
        const [p, q, u, v] = [P[y][x], P[y][x + 1], P[y + 1][x], P[y + 1][x + 1]];
        if (r() > 0.5) { fill([p, q, v]); fill([p, v, u]); } else { fill([p, q, u]); fill([q, v, u]); }
      }
    }
  }],
  ['rings', 'Rings', 'حلقات', (ctx, w, h, [a, b, c], r, s) => {
    base(ctx, w, h, [a, b]);
    const cx = r() > 0.5 ? w * 1.02 : -w * 0.02, cy = h * (0.1 + r() * 0.8);
    for (let k = 30; k > 0; k--) {
      ctx.beginPath();
      ctx.arc(cx, cy, k * 34 * s, 0, Math.PI * 2);
      ctx.fillStyle = k % 2 ? rgba('#ffffff', 0.035) : rgba(c, 0.05);
      ctx.fill();
    }
    glow(ctx, cx, cy, 260 * s, c, 0.45);
  }],
  ['hex', 'Hexagons', 'خلايا', (ctx, w, h, [a, b, c], r, s) => {
    base(ctx, w, h, [mix(a, '#020617', 0.2), b]);
    const R = 34 * s, dx = R * Math.sqrt(3), dy = R * 1.5;
    ctx.lineWidth = 1.5 * s;
    for (let row = -1, y = 0; y < h + R; row++, y = row * dy) {
      for (let x = row % 2 ? dx / 2 : 0; x < w + dx; x += dx) {
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const ang = Math.PI / 6 + i * Math.PI / 3;
          const px = x + Math.cos(ang) * R * 0.92, py = y + Math.sin(ang) * R * 0.92;
          i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
        }
        ctx.closePath();
        const t = r();
        if (t > 0.86) { ctx.fillStyle = rgba(t > 0.95 ? c : '#ffffff', t > 0.95 ? 0.35 : 0.08); ctx.fill(); }
        ctx.strokeStyle = rgba('#ffffff', 0.09);
        ctx.stroke();
      }
    }
    glow(ctx, w * 0.15, h * 0.15, Math.max(w, h) * 0.55, '#ffffff', 0.12);
  }],
  ['stripes', 'Stripes', 'خطوط مائلة', (ctx, w, h, [a, b, c], r, s) => {
    base(ctx, w, h, [a, b]);
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate(-Math.PI / 4 + (r() - 0.5) * 0.3);
    const D = Math.hypot(w, h);
    for (let x = -D; x < D;) {
      const bw = (10 + r() * 70) * s;
      ctx.fillStyle = r() > 0.82 ? rgba(c, 0.22) : rgba('#ffffff', 0.03 + r() * 0.06);
      ctx.fillRect(x, -D, bw, D * 2);
      x += bw + (8 + r() * 50) * s;
    }
    ctx.restore();
    glow(ctx, w, 0, Math.max(w, h) * 0.6, '#ffffff', 0.12);
  }],
  ['shapes', 'Playful shapes', 'أشكال مرحة', (ctx, w, h, [a, b, c], r, s) => {
    base(ctx, w, h, [a, b]);
    const n = Math.round((w * h) / (110 * 110 * s * s));
    ctx.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const x = r() * w, y = r() * h, size = (8 + r() * 22) * s, kind = Math.floor(r() * 4);
      const col = r() > 0.7 ? rgba(c, 0.6) : rgba('#ffffff', 0.16 + r() * 0.14);
      ctx.strokeStyle = col;
      ctx.fillStyle = col;
      ctx.lineWidth = 3.2 * s;
      ctx.beginPath();
      if (kind === 0) { ctx.arc(x, y, size / 2, 0, Math.PI * 2); ctx.stroke(); }
      else if (kind === 1) { ctx.moveTo(x - size / 2, y); ctx.lineTo(x + size / 2, y); ctx.moveTo(x, y - size / 2); ctx.lineTo(x, y + size / 2); ctx.stroke(); }
      else if (kind === 2) { for (let t = 0; t <= 1; t += 0.05) ctx.lineTo(x - size + t * size * 2, y + Math.sin(t * Math.PI * 3) * size * 0.25); ctx.stroke(); }
      else { ctx.arc(x, y, size / 5, 0, Math.PI * 2); ctx.fill(); }
    }
  }],
  ['silk', 'Silk', 'حرير', (ctx, w, h, [a, b, c], r, s) => {
    base(ctx, w, h, [mix(a, '#020617', 0.3), mix(b, '#020617', 0.1)]);
    const ph = r() * 10, f = 0.6 + r() * 0.6;
    for (let k = 0; k < 60; k++) {
      ctx.beginPath();
      for (let x = -10; x <= w + 10; x += 6) {
        const t = x / w;
        const y = h * (0.15 + k * 0.012) + Math.sin(t * Math.PI * 2 * f + ph + k * 0.05) * h * 0.22 + Math.sin(t * Math.PI * 5 + k * 0.08) * h * 0.04;
        x < 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.strokeStyle = rgba(k > 40 ? c : '#ffffff', 0.025 + (k % 7 === 0 ? 0.08 : 0.03));
      ctx.lineWidth = 1.2 * s;
      ctx.stroke();
    }
    glow(ctx, w * 0.3, h * 0.4, Math.max(w, h) * 0.5, c, 0.2);
  }],
  ['gym', 'Gym icons', 'أيقونات رياضية', (ctx, w, h, [a, b, c], r, s) => {
    base(ctx, w, h, [a, b]);
    glow(ctx, w * 0.85, h * 0.1, Math.max(w, h) * 0.55, c, 0.3);
    doodles(ctx, w, h, r, s, [dumbbellIcon, kettlebellIcon, plateIcon, stopwatchIcon, heartIcon, boltIcon], c);
  }],
  ['food', 'Healthy food', 'أكل صحي', (ctx, w, h, [a, b, c], r, s) => {
    base(ctx, w, h, [a, b]);
    glow(ctx, w * 0.1, h * 0.9, Math.max(w, h) * 0.55, c, 0.3);
    doodles(ctx, w, h, r, s, [appleIcon, leafIcon, bottleIcon, carrotIcon, heartIcon], c);
  }],
  ['track', 'Running track', 'مضمار جري', (ctx, w, h, [a, b, c], r, s) => {
    base(ctx, w, h, [mix(a, '#020617', 0.15), b]);
    const cx = w * (r() > 0.5 ? 1.05 : -0.05), cy = h * 1.1, lanes = 8;
    for (let k = 0; k < lanes; k++) {
      const R = Math.max(w, h) * (0.45 + k * 0.075);
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.strokeStyle = rgba('#ffffff', k === 0 || k === lanes - 1 ? 0.3 : 0.14);
      ctx.lineWidth = (k === 0 || k === lanes - 1 ? 3 : 1.6) * s;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(w, h) * 0.8, 0, Math.PI * 2);
    ctx.setLineDash([16 * s, 14 * s]);
    ctx.strokeStyle = rgba(c, 0.7);
    ctx.lineWidth = 2.4 * s;
    ctx.stroke();
    ctx.setLineDash([]);
    glow(ctx, w * 0.5, h * 0.2, Math.max(w, h) * 0.5, '#ffffff', 0.12);
  }],
  ['mountains', 'Mountains', 'جبال', (ctx, w, h, [a, b, c], r) => {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, mix(a, '#020617', 0.3));
    sky.addColorStop(1, mix(b, '#ffffff', 0.15));
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    glow(ctx, w * (0.25 + r() * 0.5), h * 0.35, Math.min(w, h) * 0.35, c, 0.55);
    for (let k = 0; k < 4; k++) {
      const top = h * (0.38 + k * 0.13);
      ctx.beginPath();
      ctx.moveTo(0, h);
      let x = 0, y = top + r() * h * 0.08;
      ctx.lineTo(0, y);
      while (x < w) {
        x += w * (0.06 + r() * 0.12);
        y = top + (r() - 0.5) * h * 0.2;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fillStyle = mix(mix(a, '#020617', 0.15 + k * 0.17), b, 0.25);
      ctx.fill();
    }
  }],
  ['bauhaus', 'Bauhaus', 'باوهاوس', (ctx, w, h, [a, b, c], r) => {
    ctx.fillStyle = mix(a, '#020617', 0.1);
    ctx.fillRect(0, 0, w, h);
    const cell = Math.min(w, h) / 3, cols = Math.ceil(w / cell), rows = Math.ceil(h / cell);
    const tones = [b, c, mix(a, '#ffffff', 0.25), mix(b, '#020617', 0.3), mix(c, '#ffffff', 0.35)];
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const X = x * cell, Y = y * cell, kind = Math.floor(r() * 5);
        ctx.fillStyle = tones[Math.floor(r() * tones.length)];
        ctx.beginPath();
        if (kind === 0) ctx.arc(X + cell / 2, Y + cell / 2, cell * 0.42, 0, Math.PI * 2);
        else if (kind === 1) { ctx.moveTo(X, Y + cell); ctx.arc(X, Y + cell, cell, -Math.PI / 2, 0); }
        else if (kind === 2) ctx.rect(X + cell * 0.15, Y + cell * 0.15, cell * 0.7, cell * 0.7);
        else if (kind === 3) { ctx.moveTo(X, Y); ctx.lineTo(X + cell, Y); ctx.lineTo(X, Y + cell); }
        else { ctx.arc(X + cell / 2, Y + cell, cell / 2, Math.PI, 0); }
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.fillStyle = rgba('#000000', 0.12);
    ctx.fillRect(0, 0, w, h);
  }],
  ['cubes', 'Cubes', 'مكعبات', (ctx, w, h, [a, b, c], r, s) => {
    const R = 46 * s, dx = R * Math.sqrt(3), dy = R * 1.5;
    const faces = [mix(a, '#ffffff', 0.12), mix(a, '#020617', 0.25), b];
    for (let row = -1, y = -R; y < h + R; row++, y = row * dy) {
      for (let x = row % 2 ? dx / 2 : 0; x < w + dx; x += dx) {
        const pts = k => [x + Math.cos(Math.PI / 6 + k * Math.PI / 3) * R, y + Math.sin(Math.PI / 6 + k * Math.PI / 3) * R];
        const hot = r() > 0.92;
        [[0, 1, 2], [2, 3, 4], [4, 5, 0]].forEach(([p, q, t], i) => {
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(...pts(p)); ctx.lineTo(...pts(q)); ctx.lineTo(...pts(t));
          ctx.closePath();
          ctx.fillStyle = hot ? mix(c, '#020617', i * 0.2) : faces[i];
          ctx.fill();
        });
      }
    }
  }],
  ['zigzag', 'Zigzag', 'زجزاج', (ctx, w, h, [a, b, c], r, s) => {
    base(ctx, w, h, [a, b]);
    const gap = 34 * s, amp = 12 * s, step = 24 * s;
    ctx.lineWidth = 3 * s;
    ctx.lineJoin = 'round';
    for (let y = -gap, k = 0; y < h + gap; y += gap, k++) {
      ctx.beginPath();
      for (let x = -step, i = 0; x < w + step; x += step, i++) ctx.lineTo(x, y + (i % 2 ? amp : -amp));
      ctx.strokeStyle = k % 5 === 2 ? rgba(c, 0.55) : rgba('#ffffff', 0.08);
      ctx.stroke();
    }
    glow(ctx, w * 0.8, h * 0.2, Math.max(w, h) * 0.5, '#ffffff', 0.12);
  }],
  ['sunburst', 'Sunburst', 'أشعة', (ctx, w, h, [a, b, c], r) => {
    base(ctx, w, h, [a, b]);
    const cx = w * (0.2 + r() * 0.6), cy = h * (r() > 0.5 ? 1 : 0), D = Math.hypot(w, h), n = 36;
    for (let i = 0; i < n; i += 2) {
      const t0 = i / n * Math.PI * 2, t1 = (i + 1) / n * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(t0) * D, cy + Math.sin(t0) * D);
      ctx.lineTo(cx + Math.cos(t1) * D, cy + Math.sin(t1) * D);
      ctx.closePath();
      ctx.fillStyle = rgba('#ffffff', 0.06);
      ctx.fill();
    }
    glow(ctx, cx, cy, Math.min(w, h) * 0.6, c, 0.6);
  }],
  ['bubbles', 'Glass bubbles', 'فقاعات زجاجية', (ctx, w, h, [a, b, c], r, s) => {
    base(ctx, w, h, [mix(a, '#020617', 0.2), b]);
    for (let i = 0; i < 9; i++) {
      const x = r() * w, y = r() * h, R = (40 + r() * 140) * s;
      const g = ctx.createRadialGradient(x - R * 0.35, y - R * 0.35, R * 0.1, x, y, R);
      g.addColorStop(0, rgba('#ffffff', 0.32));
      g.addColorStop(0.6, rgba(i % 3 ? '#ffffff' : c, 0.1));
      g.addColorStop(1, rgba('#ffffff', 0.02));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, R, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = rgba('#ffffff', 0.25);
      ctx.lineWidth = 1.2 * s;
      ctx.stroke();
    }
  }],
  ['plaid', 'Plaid', 'كاروهات', (ctx, w, h, [a, b, c], r, s) => {
    ctx.fillStyle = a;
    ctx.fillRect(0, 0, w, h);
    const band = 70 * s;
    for (const dir of [0, 1]) {
      for (let p = 0; p < (dir ? h : w) + band; p += band * 2) {
        ctx.fillStyle = rgba(dir ? b : mix(b, '#020617', 0.3), 0.45);
        dir ? ctx.fillRect(0, p, w, band) : ctx.fillRect(p, 0, band, h);
        ctx.fillStyle = rgba(c, 0.5);
        dir ? ctx.fillRect(0, p + band * 0.45, w, 3 * s) : ctx.fillRect(p + band * 0.45, 0, 3 * s, h);
        ctx.fillStyle = rgba('#ffffff', 0.12);
        dir ? ctx.fillRect(0, p + band * 1.5, w, 1.5 * s) : ctx.fillRect(p + band * 1.5, 0, 1.5 * s, h);
      }
    }
  }],
];

// ── Logos ────────────────────────────────────────────────────────────────────
export const initialsOf = name => {
  const words = String(name || '').trim().split(/\s+/).filter(Boolean);
  return (words.length > 1 ? words[0][0] + words[1][0] : (words[0] || 'A').slice(0, 2)).toUpperCase();
};
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function polygon(ctx, cx, cy, R, sides, rot) {
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const t = rot + i * Math.PI * 2 / sides;
    i ? ctx.lineTo(cx + Math.cos(t) * R, cy + Math.sin(t) * R) : ctx.moveTo(cx + Math.cos(t) * R, cy + Math.sin(t) * R);
  }
  ctx.closePath();
}
const FONT = '"Inter", "Cairo", system-ui, -apple-system, "Segoe UI", sans-serif';
function letters(ctx, text, cx, cy, size, color) {
  ctx.fillStyle = color;
  ctx.font = `800 ${size}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, cx, cy + size * 0.04);
}
function sheen(ctx, w, h) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(255,255,255,0.28)');
  g.addColorStop(0.5, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fill();
}
function dumbbell(ctx, cx, cy, u, color) {
  ctx.fillStyle = color;
  roundRect(ctx, cx - u * 2.1, cy - u * 0.16, u * 4.2, u * 0.32, u * 0.16); ctx.fill();
  for (const sx of [-1, 1]) {
    roundRect(ctx, cx + sx * u * 1.55 - u * 0.24, cy - u * 0.95, u * 0.48, u * 1.9, u * 0.2); ctx.fill();
    roundRect(ctx, cx + sx * u * 2.05 - u * 0.2, cy - u * 0.62, u * 0.4, u * 1.24, u * 0.18); ctx.fill();
  }
}
function bolt(ctx, cx, cy, u, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  [[0.25, -1.6], [-1, 0.2], [-0.1, 0.2], [-0.35, 1.6], [1, -0.25], [0.1, -0.25]].forEach(([x, y], i) => (i ? ctx.lineTo(cx + x * u, cy + y * u) : ctx.moveTo(cx + x * u, cy + y * u)));
  ctx.closePath();
  ctx.fill();
}
function shaded(ctx, w, h, [a, b]) {
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, a);
  g.addColorStop(1, b);
  return g;
}
/** [id, en, ar, draw(ctx, size, colors, name)] on a transparent square. */
const LOGOS = [
  ['squircle', 'Rounded tile', 'مربع ناعم', (ctx, S, cols, name) => {
    roundRect(ctx, S * 0.06, S * 0.06, S * 0.88, S * 0.88, S * 0.24);
    ctx.fillStyle = shaded(ctx, S, S, cols); ctx.fill(); sheen(ctx, S, S);
    letters(ctx, initialsOf(name), S / 2, S / 2, S * 0.36, '#ffffff');
  }],
  ['ring', 'Ring', 'دائرة', (ctx, S, cols, name) => {
    ctx.beginPath(); ctx.arc(S / 2, S / 2, S * 0.44, 0, Math.PI * 2);
    ctx.fillStyle = shaded(ctx, S, S, cols); ctx.fill(); sheen(ctx, S, S);
    ctx.beginPath(); ctx.arc(S / 2, S / 2, S * 0.36, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = S * 0.018; ctx.stroke();
    letters(ctx, initialsOf(name), S / 2, S / 2, S * 0.3, '#ffffff');
  }],
  ['hexagon', 'Hexagon', 'سداسي', (ctx, S, cols, name) => {
    polygon(ctx, S / 2, S / 2, S * 0.46, 6, Math.PI / 6);
    ctx.fillStyle = shaded(ctx, S, S, cols); ctx.fill(); sheen(ctx, S, S);
    letters(ctx, initialsOf(name), S / 2, S / 2, S * 0.32, '#ffffff');
  }],
  ['outline', 'Outline', 'إطار', (ctx, S, cols, name) => {
    roundRect(ctx, S * 0.08, S * 0.08, S * 0.84, S * 0.84, S * 0.22);
    ctx.strokeStyle = shaded(ctx, S, S, cols); ctx.lineWidth = S * 0.06; ctx.stroke();
    ctx.save();
    letters(ctx, initialsOf(name), S / 2, S / 2, S * 0.34, '#000');
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = shaded(ctx, S, S, cols); ctx.fillRect(0, 0, S, S);
    ctx.restore();
  }],
  ['dumbbell', 'Dumbbell', 'دمبل', (ctx, S, cols) => {
    roundRect(ctx, S * 0.06, S * 0.06, S * 0.88, S * 0.88, S * 0.26);
    ctx.fillStyle = shaded(ctx, S, S, cols); ctx.fill(); sheen(ctx, S, S);
    ctx.save(); ctx.translate(S / 2, S / 2); ctx.rotate(-Math.PI / 4);
    dumbbell(ctx, 0, 0, S * 0.13, '#ffffff'); ctx.restore();
  }],
  ['bolt', 'Energy', 'طاقة', (ctx, S, cols) => {
    ctx.beginPath(); ctx.arc(S / 2, S / 2, S * 0.44, 0, Math.PI * 2);
    ctx.fillStyle = shaded(ctx, S, S, cols); ctx.fill(); sheen(ctx, S, S);
    bolt(ctx, S / 2, S / 2, S * 0.17, '#ffffff');
  }],
  ['monogram', 'Badge', 'شارة', (ctx, S, cols, name) => {
    polygon(ctx, S / 2, S / 2, S * 0.47, 8, Math.PI / 8);
    ctx.fillStyle = shaded(ctx, S, S, cols); ctx.fill(); sheen(ctx, S, S);
    polygon(ctx, S / 2, S / 2, S * 0.38, 8, Math.PI / 8);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = S * 0.014; ctx.stroke();
    letters(ctx, initialsOf(name), S / 2, S / 2, S * 0.3, '#ffffff');
  }],
  ['pill', 'Initial dot', 'حرف ونقطة', (ctx, S, cols, name) => {
    roundRect(ctx, S * 0.06, S * 0.06, S * 0.88, S * 0.88, S * 0.44);
    ctx.fillStyle = shaded(ctx, S, S, cols); ctx.fill(); sheen(ctx, S, S);
    letters(ctx, initialsOf(name).slice(0, 1), S * 0.47, S / 2, S * 0.5, '#ffffff');
    ctx.beginPath(); ctx.arc(S * 0.68, S * 0.66, S * 0.055, 0, Math.PI * 2); ctx.fillStyle = cols[2] || '#ffffff'; ctx.fill();
  }],
  ['shield', 'Shield', 'درع', (ctx, S, cols, name) => {
    shield(ctx, S);
    ctx.fillStyle = shaded(ctx, S, S, cols); ctx.fill(); sheen(ctx, S, S);
    letters(ctx, initialsOf(name), S / 2, S * 0.47, S * 0.3, '#ffffff');
  }],
  ['kettlebell', 'Kettlebell', 'كيتل بل', (ctx, S, cols) => {
    roundRect(ctx, S * 0.06, S * 0.06, S * 0.88, S * 0.88, S * 0.26);
    ctx.fillStyle = shaded(ctx, S, S, cols); ctx.fill(); sheen(ctx, S, S);
    filledIcon(ctx, S, kettlebellIcon, 0.3);
  }],
  ['heart', 'Heart beat', 'نبضة قلب', (ctx, S, cols) => {
    ctx.beginPath(); ctx.arc(S / 2, S / 2, S * 0.44, 0, Math.PI * 2);
    ctx.fillStyle = shaded(ctx, S, S, cols); ctx.fill(); sheen(ctx, S, S);
    ctx.save(); ctx.translate(S / 2, S / 2 + S * 0.02);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = S * 0.03; ctx.lineJoin = 'round';
    heartIcon(ctx, S * 0.34);
    ctx.fillStyle = '#ffffff'; ctx.fill();
    ctx.restore();
    ctx.save(); ctx.translate(S / 2, S / 2);
    ctx.beginPath();
    [[-0.3, 0], [-0.12, 0], [-0.04, -0.14], [0.05, 0.12], [0.12, 0], [0.3, 0]].forEach(([x, y], i) => (i ? ctx.lineTo(x * S, y * S * 0.6) : ctx.moveTo(x * S, y * S * 0.6)));
    ctx.strokeStyle = cols[0]; ctx.lineWidth = S * 0.035; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke();
    ctx.restore();
  }],
  ['leaf', 'Leaf', 'ورقة', (ctx, S, cols) => {
    roundRect(ctx, S * 0.06, S * 0.06, S * 0.88, S * 0.88, S * 0.44);
    ctx.fillStyle = shaded(ctx, S, S, cols); ctx.fill(); sheen(ctx, S, S);
    filledIcon(ctx, S, leafIcon, 0.28);
  }],
  ['peak', 'Peak', 'قمة', (ctx, S, cols) => {
    roundRect(ctx, S * 0.06, S * 0.06, S * 0.88, S * 0.88, S * 0.24);
    ctx.fillStyle = shaded(ctx, S, S, cols); ctx.fill(); sheen(ctx, S, S);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(S * 0.2, S * 0.72); ctx.lineTo(S * 0.44, S * 0.32); ctx.lineTo(S * 0.58, S * 0.54); ctx.lineTo(S * 0.66, S * 0.44); ctx.lineTo(S * 0.82, S * 0.72); ctx.closePath(); ctx.fill();
    ctx.fillStyle = cols[0];
    ctx.beginPath(); ctx.moveTo(S * 0.44, S * 0.32); ctx.lineTo(S * 0.37, S * 0.44); ctx.lineTo(S * 0.44, S * 0.41); ctx.lineTo(S * 0.5, S * 0.42); ctx.closePath(); ctx.fill();
  }],
  ['stack', 'Letter stack', 'حروف مكدسة', (ctx, S, cols, name) => {
    const ini = initialsOf(name);
    roundRect(ctx, S * 0.06, S * 0.06, S * 0.88, S * 0.88, S * 0.2);
    ctx.fillStyle = '#0b1020'; ctx.fill();
    ctx.save();
    roundRect(ctx, S * 0.06, S * 0.06, S * 0.88, S * 0.88, S * 0.2); ctx.clip();
    ctx.fillStyle = shaded(ctx, S, S, cols);
    ctx.beginPath(); ctx.moveTo(0, S); ctx.lineTo(S, S * 0.35); ctx.lineTo(S, S); ctx.closePath(); ctx.fill();
    ctx.restore();
    letters(ctx, ini, S / 2, S / 2, S * 0.36, '#ffffff');
  }],
];

// ── Line icons for the themed patterns and logos (drawn around 0,0 in a unit of u) ──
function dumbbellIcon(ctx, u) {
  ctx.beginPath(); ctx.moveTo(-0.6 * u, 0); ctx.lineTo(0.6 * u, 0); ctx.stroke();
  for (const sx of [-1, 1]) {
    roundRect(ctx, sx * 0.72 * u - 0.12 * u, -0.42 * u, 0.24 * u, 0.84 * u, 0.08 * u); ctx.stroke();
    roundRect(ctx, sx * 0.98 * u - 0.09 * u, -0.26 * u, 0.18 * u, 0.52 * u, 0.06 * u); ctx.stroke();
  }
}
function kettlebellIcon(ctx, u) {
  ctx.beginPath(); ctx.arc(0, 0.2 * u, 0.55 * u, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-0.32 * u, -0.25 * u); ctx.bezierCurveTo(-0.4 * u, -0.95 * u, 0.4 * u, -0.95 * u, 0.32 * u, -0.25 * u); ctx.stroke();
}
function plateIcon(ctx, u) {
  ctx.beginPath(); ctx.arc(0, 0, 0.7 * u, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, 0.45 * u, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, 0.12 * u, 0, Math.PI * 2); ctx.stroke();
}
function stopwatchIcon(ctx, u) {
  ctx.beginPath(); ctx.arc(0, 0.12 * u, 0.6 * u, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-0.18 * u, -0.72 * u); ctx.lineTo(0.18 * u, -0.72 * u); ctx.moveTo(0, -0.72 * u); ctx.lineTo(0, -0.48 * u); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, 0.12 * u); ctx.lineTo(0.22 * u, -0.14 * u); ctx.stroke();
}
function heartIcon(ctx, u) {
  ctx.beginPath();
  ctx.moveTo(0, 0.6 * u);
  ctx.bezierCurveTo(-0.95 * u, -0.05 * u, -0.5 * u, -0.85 * u, 0, -0.3 * u);
  ctx.bezierCurveTo(0.5 * u, -0.85 * u, 0.95 * u, -0.05 * u, 0, 0.6 * u);
  ctx.stroke();
}
function boltIcon(ctx, u) {
  ctx.beginPath();
  [[0.15, -0.8], [-0.45, 0.1], [0, 0.1], [-0.15, 0.8], [0.45, -0.12], [0.02, -0.12]].forEach(([x, y], i) => (i ? ctx.lineTo(x * u, y * u) : ctx.moveTo(x * u, y * u)));
  ctx.closePath(); ctx.stroke();
}
function appleIcon(ctx, u) {
  ctx.beginPath();
  ctx.moveTo(0, -0.35 * u);
  ctx.bezierCurveTo(-0.9 * u, -0.75 * u, -0.85 * u, 0.75 * u, 0, 0.6 * u);
  ctx.bezierCurveTo(0.85 * u, 0.75 * u, 0.9 * u, -0.75 * u, 0, -0.35 * u);
  ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, -0.35 * u); ctx.quadraticCurveTo(0.05 * u, -0.7 * u, 0.3 * u, -0.8 * u); ctx.stroke();
}
function leafIcon(ctx, u) {
  ctx.beginPath();
  ctx.moveTo(-0.6 * u, 0.6 * u);
  ctx.quadraticCurveTo(-0.6 * u, -0.6 * u, 0.6 * u, -0.6 * u);
  ctx.quadraticCurveTo(0.6 * u, 0.6 * u, -0.6 * u, 0.6 * u);
  ctx.moveTo(-0.6 * u, 0.6 * u); ctx.lineTo(0.2 * u, -0.2 * u);
  ctx.stroke();
}
function bottleIcon(ctx, u) {
  roundRect(ctx, -0.3 * u, -0.4 * u, 0.6 * u, 1.1 * u, 0.16 * u); ctx.stroke();
  roundRect(ctx, -0.16 * u, -0.72 * u, 0.32 * u, 0.24 * u, 0.06 * u); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-0.3 * u, 0.05 * u); ctx.lineTo(0.3 * u, 0.05 * u); ctx.stroke();
}
function carrotIcon(ctx, u) {
  ctx.beginPath(); ctx.moveTo(-0.55 * u, 0.6 * u); ctx.lineTo(0.15 * u, -0.25 * u); ctx.lineTo(0.35 * u, -0.05 * u); ctx.closePath(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0.25 * u, -0.15 * u); ctx.lineTo(0.55 * u, -0.6 * u); ctx.moveTo(0.25 * u, -0.15 * u); ctx.lineTo(0.7 * u, -0.3 * u); ctx.stroke();
}
/** Scatters line icons in a loose grid, the way sports and food wallpapers do. */
function doodles(ctx, w, h, r, s, icons, accent) {
  const gap = 92 * s;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let row = 0, y = gap / 2; y < h + gap; row++, y += gap * 0.86) {
    for (let x = row % 2 ? gap : gap / 2; x < w + gap; x += gap) {
      const hot = r() > 0.88;
      ctx.save();
      ctx.translate(x + (r() - 0.5) * gap * 0.25, y + (r() - 0.5) * gap * 0.25);
      ctx.rotate((r() - 0.5) * 0.9);
      ctx.strokeStyle = hot ? rgba(accent, 0.75) : rgba('#ffffff', 0.14 + r() * 0.08);
      ctx.lineWidth = 2.6 * s;
      icons[Math.floor(r() * icons.length)](ctx, (18 + r() * 8) * s);
      ctx.restore();
    }
  }
}
function filledIcon(ctx, S, draw, scale = 0.24) {
  ctx.save();
  ctx.translate(S / 2, S / 2);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = S * 0.045;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  draw(ctx, S * scale);
  ctx.restore();
}
function shield(ctx, S) {
  ctx.beginPath();
  ctx.moveTo(S / 2, S * 0.05);
  ctx.lineTo(S * 0.88, S * 0.18);
  ctx.bezierCurveTo(S * 0.9, S * 0.6, S * 0.72, S * 0.82, S / 2, S * 0.95);
  ctx.bezierCurveTo(S * 0.28, S * 0.82, S * 0.1, S * 0.6, S * 0.12, S * 0.18);
  ctx.closePath();
}

// ── What each branding image offers ──────────────────────────────────────────
/** Size the file is made at, and whether it is a logo, a bold background or a soft picture. */
export const LIBRARY_KIND = {
  logoLight: { kind: 'logo', w: 512, h: 512 },
  logoDark: { kind: 'logo', w: 512, h: 512 },
  splashLogo: { kind: 'logo', w: 512, h: 512 },
  loginBackground: { kind: 'background', w: 1080, h: 1350 },
  headerImage: { kind: 'background', w: 1200, h: 500 },
  placeholderImage: { kind: 'soft', w: 800, h: 800 },
};

/** Dark, glowing patterns do not suit a light default picture. */
const SOFT_PATTERNS = ['waves', 'dots', 'topo', 'lowpoly', 'rings', 'hex', 'stripes', 'shapes', 'gym', 'food', 'track', 'zigzag', 'bubbles'];

export const libraryItems = kind =>
  (kind === 'logo' ? LOGOS : kind === 'soft' ? PATTERNS.filter(p => SOFT_PATTERNS.includes(p[0])) : PATTERNS).map(([id, en, ar]) => ({ id, en, ar }));

/** A soft version of the colors: the default picture sits under text and cards. */
const soften = ([a, b, c]) => [mix(a, '#ffffff', 0.78), mix(b, '#ffffff', 0.7), mix(c || a, '#ffffff', 0.35)];

/**
 * Draws one item on `canvas` at w×h. For "soft" pictures the pattern is drawn in light tints
 * with the organization's initials in the middle, like a photo that is still to come.
 */
export function drawItem(canvas, { kind, id, colors, seed, name, w, h }) {
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: kind !== 'logo' });
  ctx.clearRect(0, 0, w, h);
  const rand = rng(seed * 7919 + id.length * 104729 + id.charCodeAt(0));
  if (kind === 'logo') {
    LOGOS.find(l => l[0] === id)[3](ctx, w, colors, name);
    return canvas;
  }
  const s = Math.min(w, h) / 500;
  const pattern = PATTERNS.find(p => p[0] === id)[3];
  if (kind === 'soft') {
    const soft = soften(colors);
    pattern(ctx, w, h, soft, rand, s);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(0, 0, w, h);
    const R = Math.min(w, h) * 0.16;
    ctx.beginPath(); ctx.arc(w / 2, h / 2, R, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.72)'; ctx.fill();
    ctx.strokeStyle = rgba(colors[0], 0.18); ctx.lineWidth = Math.max(2, R * 0.04); ctx.stroke();
    // the organization's initials: the same picture stands in for exercises and recipes
    letters(ctx, initialsOf(name), w / 2, h / 2, R * 0.62, rgba(colors[0], 0.6));
  } else {
    pattern(ctx, w, h, colors, rand, s);
    vignette(ctx, w, h, 0.22);
  }
  grain(ctx, w, h, kind === 'soft' ? 6 : 10, rand);
  return canvas;
}

/** The finished picture as a file ready for the same upload as a chosen photo. */
export function renderFile(opts, fileName) {
  const canvas = drawItem(document.createElement('canvas'), opts);
  const type = opts.kind === 'logo' ? 'image/png' : 'image/jpeg';
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => (blob ? resolve(new File([blob], `${fileName}.${type === 'image/png' ? 'png' : 'jpg'}`, { type })) : reject(new Error('render'))), type, 0.9);
  });
}
