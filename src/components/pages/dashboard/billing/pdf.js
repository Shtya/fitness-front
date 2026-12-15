/**
 * The smallest PDF that holds one JPEG on a single page: no library needed.
 * The page is A4 wide and as tall as the picture, so a long price list stays on one page.
 */
export function jpegToPdf(jpegBytes, width, height) {
	const pageW = 595.28;
	const pageH = Math.round((pageW * height / width) * 100) / 100;
	const enc = new TextEncoder();
	const parts = [];
	const offsets = [];
	let size = 0;
	const push = chunk => {
		const bytes = typeof chunk === 'string' ? enc.encode(chunk) : chunk;
		parts.push(bytes);
		size += bytes.length;
	};
	const obj = (n, body) => {
		offsets[n] = size;
		push(`${n} 0 obj\n${body}\nendobj\n`);
	};

	push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
	obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
	obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
	obj(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`);
	offsets[4] = size;
	push(`4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`);
	push(jpegBytes);
	push('\nendstream\nendobj\n');
	const draw = `q ${pageW} 0 0 ${pageH} 0 0 cm /Im0 Do Q`;
	obj(5, `<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`);

	const xref = size;
	let table = `xref\n0 6\n0000000000 65535 f \n`;
	for (let n = 1; n <= 5; n++) table += `${String(offsets[n]).padStart(10, '0')} 00000 n \n`;
	push(`${table}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);

	const out = new Uint8Array(size);
	let at = 0;
	for (const p of parts) {
		out.set(p, at);
		at += p.length;
	}
	return new Blob([out], { type: 'application/pdf' });
}

export function dataUrlToBytes(dataUrl) {
	const bin = atob(dataUrl.split(',')[1]);
	const bytes = new Uint8Array(bin.length);
	for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
	return bytes;
}

export function downloadBlob(blob, filename) {
	const url = URL.createObjectURL(blob);
	const a = document.createElement('a');
	a.href = url;
	a.download = filename;
	document.body.appendChild(a);
	a.click();
	a.remove();
	setTimeout(() => URL.revokeObjectURL(url), 4000);
}
