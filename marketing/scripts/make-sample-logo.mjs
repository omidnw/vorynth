#!/usr/bin/env node
/**
 * make-sample-logo.mjs — the generic sample-brand mark for template folders.
 *
 * Templates ship with placeholder content, so they can't carry the real
 * studio logo. This renders a neutral mark (gold ring + forest disc + gold
 * dot on transparent) as a 512×512 PNG — zero dependencies: raw RGBA buffer,
 * zlib deflate, hand-assembled PNG chunks.
 *
 *   node scripts/make-sample-logo.mjs infographics/<id>/assets/logo.png
 */

import { writeFileSync, mkdirSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { dirname } from "node:path";

const SIZE = 512;
const SS = 4; // supersampling factor for smooth edges
const N = SIZE * SS;
const GOLD = [197, 162, 103]; // --gold
const FOREST = [5, 25, 22]; // --forest

const out = process.argv[2];
if (!out || !out.endsWith(".png")) {
	console.error("usage: node scripts/make-sample-logo.mjs <out.png>");
	process.exit(1);
}

// mark geometry (in 512-space): ring stroke around a solid disc, gold dot core
const ringOuter = 215 * SS;
const ringInner = 185 * SS;
const discR = 140 * SS;
const dotR = 52 * SS;
const cx = N / 2;
const cy = N / 2;

const px = new Uint8Array(SIZE * SIZE * 4); // RGBA, straight alpha
for (let y = 0; y < SIZE; y++) {
	for (let x = 0; x < SIZE; x++) {
		let dot = 0;
		let disc = 0;
		let ring = 0;
		for (let sy = 0; sy < SS; sy++) {
			for (let sx = 0; sx < SS; sx++) {
				const d = Math.hypot(x * SS + sx + 0.5 - cx, y * SS + sy + 0.5 - cy);
				if (d <= dotR) dot++;
				else if (d <= discR) disc++;
				else if (d >= ringInner && d <= ringOuter) ring++;
			}
		}
		const total = SS * SS;
		const hit = dot + disc + ring;
		const i = (y * SIZE + x) * 4;
		if (!hit) continue; // fully transparent
		// coverage-weighted blend, inner shapes win
		const mix = [0, 0, 0];
		const add = (n, c) => { mix[0] += c[0] * n; mix[1] += c[1] * n; mix[2] += c[2] * n; };
		add(dot, GOLD);
		add(disc, FOREST);
		add(ring, GOLD);
		px[i] = Math.round(mix[0] / hit);
		px[i + 1] = Math.round(mix[1] / hit);
		px[i + 2] = Math.round(mix[2] / hit);
		px[i + 3] = Math.round((hit / total) * 255);
	}
}

// ---- minimal PNG encoder (color type 6, 8-bit RGBA) ----
const CRC_TABLE = (() => {
	const t = new Uint32Array(256);
	for (let n = 0; n < 256; n++) {
		let c = n;
		for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
		t[n] = c >>> 0;
	}
	return t;
})();
const crc32 = (buf) => {
	let c = 0xffffffff;
	for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
	return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
	const len = Buffer.alloc(4);
	len.writeUInt32BE(data.length);
	const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
	const crc = Buffer.alloc(4);
	crc.writeUInt32BE(crc32(body));
	return Buffer.concat([len, body, crc]);
};

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(SIZE, 0);
ihdr.writeUInt32BE(SIZE, 4);
ihdr[8] = 8; // bit depth
ihdr[9] = 6; // RGBA
// scanlines: filter byte 0 + raw row
const raw = Buffer.alloc(SIZE * (SIZE * 4 + 1));
for (let y = 0; y < SIZE; y++) {
	raw[y * (SIZE * 4 + 1)] = 0;
	Buffer.from(px.buffer, y * SIZE * 4, SIZE * 4).copy(raw, y * (SIZE * 4 + 1) + 1);
}
const png = Buffer.concat([
	Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
	chunk("IHDR", ihdr),
	chunk("IDAT", deflateSync(raw, { level: 9 })),
	chunk("IEND", Buffer.alloc(0)),
]);

mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, png);
console.log(`${out} — ${SIZE}×${SIZE}, ${(png.length / 1024).toFixed(1)} KB`);
