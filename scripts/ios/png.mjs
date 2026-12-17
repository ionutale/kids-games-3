/**
 * Dependency-free RGBA PNG codec + raster helpers used by the iOS art exporter
 * for sticker masters (cut-out, trim, resize, scale-in-canvas, silhouette,
 * rotation for derived arrows).
 *
 * Supports the 8-bit non-interlaced RGB/RGBA PNGs produced by the image
 * service and PIL. Tests: `scripts/ios/png.test.mjs`.
 */
import zlib from 'node:zlib';

const SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n += 1) {
	let c = n;
	for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
	CRC_TABLE[n] = c >>> 0;
}

function crc32(buffer) {
	let c = 0xffffffff;
	for (let i = 0; i < buffer.length; i += 1) c = CRC_TABLE[(c ^ buffer[i]) & 0xff] ^ (c >>> 8);
	return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
	const length = Buffer.alloc(4);
	length.writeUInt32BE(data.length, 0);
	const typeBuffer = Buffer.from(type, 'ascii');
	const crc = Buffer.alloc(4);
	crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0);
	return Buffer.concat([length, typeBuffer, data, crc]);
}

/**
 * @typedef {{ width: number, height: number, data: Uint8Array }} RgbaImage
 * `data` is RGBA, width*height*4 bytes.
 */

function paeth(a, b, c) {
	const p = a + b - c;
	const pa = Math.abs(p - a);
	const pb = Math.abs(p - b);
	const pc = Math.abs(p - c);
	if (pa <= pb && pa <= pc) return a;
	if (pb <= pc) return b;
	return c;
}

/**
 * Decodes an 8-bit RGB/RGBA non-interlaced PNG into RGBA pixels.
 * @param {Buffer} buffer
 * @returns {RgbaImage}
 */
export function decodePng(buffer) {
	if (!Buffer.isBuffer(buffer) || buffer.length < 8 || !buffer.subarray(0, 8).equals(SIGNATURE)) {
		throw new Error('Not a PNG file');
	}
	let pos = 8;
	let width = 0;
	let height = 0;
	let bitDepth = 0;
	let colorType = 0;
	let interlace = 0;
	const idat = [];
	while (pos + 8 <= buffer.length) {
		const length = buffer.readUInt32BE(pos);
		const type = buffer.toString('ascii', pos + 4, pos + 8);
		const data = buffer.subarray(pos + 8, pos + 8 + length);
		pos += 12 + length;
		if (type === 'IHDR') {
			width = data.readUInt32BE(0);
			height = data.readUInt32BE(4);
			bitDepth = data[8];
			colorType = data[9];
			interlace = data[12];
		} else if (type === 'IDAT') {
			idat.push(data);
		} else if (type === 'IEND') {
			break;
		}
	}
	if (!width || !height) throw new Error('PNG missing IHDR dimensions');
	if (bitDepth !== 8) throw new Error(`Unsupported PNG bit depth ${bitDepth}`);
	if (interlace !== 0) throw new Error('Interlaced PNG is not supported');
	const channels = colorType === 6 ? 4 : colorType === 2 ? 3 : colorType === 0 ? 1 : null;
	if (!channels) throw new Error(`Unsupported PNG color type ${colorType}`);
	const raw = zlib.inflateSync(Buffer.concat(idat));
	const rowBytes = width * channels;
	const stride = rowBytes + 1;
	if (raw.length < stride * height) throw new Error('Truncated PNG data');
	const pixels = new Uint8Array(rowBytes * height);
	for (let y = 0; y < height; y += 1) {
		const filter = raw[y * stride];
		const rowStart = y * rowBytes;
		const prevStart = (y - 1) * rowBytes;
		for (let x = 0; x < rowBytes; x += 1) {
			const value = raw[y * stride + 1 + x];
			const left = x >= channels ? pixels[rowStart + x - channels] : 0;
			const up = y > 0 ? pixels[prevStart + x] : 0;
			const upLeft = y > 0 && x >= channels ? pixels[prevStart + x - channels] : 0;
			let reconstructed;
			if (filter === 0) reconstructed = value;
			else if (filter === 1) reconstructed = (value + left) & 0xff;
			else if (filter === 2) reconstructed = (value + up) & 0xff;
			else if (filter === 3) reconstructed = (value + ((left + up) >> 1)) & 0xff;
			else if (filter === 4) reconstructed = (value + paeth(left, up, upLeft)) & 0xff;
			else throw new Error(`Unsupported PNG filter ${filter}`);
			pixels[rowStart + x] = reconstructed;
		}
	}
	if (channels === 4) return { width, height, data: pixels };
	const rgba = new Uint8Array(width * height * 4);
	for (let i = 0; i < width * height; i += 1) {
		if (channels === 3) {
			rgba[i * 4] = pixels[i * 3];
			rgba[i * 4 + 1] = pixels[i * 3 + 1];
			rgba[i * 4 + 2] = pixels[i * 3 + 2];
		} else {
			rgba[i * 4] = pixels[i];
			rgba[i * 4 + 1] = pixels[i];
			rgba[i * 4 + 2] = pixels[i];
		}
		rgba[i * 4 + 3] = 255;
	}
	return { width, height, data: rgba };
}

/**
 * Encodes RGBA pixels as an 8-bit RGBA PNG.
 * @param {RgbaImage} image
 * @returns {Buffer}
 */
export function encodePng({ width, height, data }) {
	if (data.length !== width * height * 4) throw new Error('RGBA data length mismatch');
	const stride = width * 4 + 1;
	const raw = Buffer.alloc(stride * height);
	for (let y = 0; y < height; y += 1) {
		raw[y * stride] = 0;
		Buffer.from(data.buffer, data.byteOffset + y * width * 4, width * 4).copy(raw, y * stride + 1);
	}
	const ihdr = Buffer.alloc(13);
	ihdr.writeUInt32BE(width, 0);
	ihdr.writeUInt32BE(height, 4);
	ihdr[8] = 8;
	ihdr[9] = 6;
	ihdr[10] = 0;
	ihdr[11] = 0;
	ihdr[12] = 0;
	const idat = zlib.deflateSync(raw, { level: 9 });
	return Buffer.concat([
		SIGNATURE,
		chunk('IHDR', ihdr),
		chunk('IDAT', idat),
		chunk('IEND', Buffer.alloc(0))
	]);
}

/** @param {RgbaImage} image @param {number} x0 @param {number} y0 @param {number} w @param {number} h @returns {RgbaImage} */
export function cropPng(image, x0, y0, w, h) {
	if (x0 < 0 || y0 < 0 || x0 + w > image.width || y0 + h > image.height) {
		throw new Error('Crop outside image bounds');
	}
	const out = new Uint8Array(w * h * 4);
	for (let y = 0; y < h; y += 1) {
		const srcStart = ((y0 + y) * image.width + x0) * 4;
		out.set(image.data.subarray(srcStart, srcStart + w * 4), y * w * 4);
	}
	return { width: w, height: h, data: out };
}

/**
 * Trims an RGBA image to its non-empty alpha bounds plus `pad` transparent
 * pixels (clamped to the original canvas). Returns the image untouched when
 * nothing is visible.
 * @param {RgbaImage} image
 * @param {number} [pad]
 * @returns {RgbaImage}
 */
export function trimPng(image, pad = 4) {
	let minX = image.width;
	let minY = image.height;
	let maxX = -1;
	let maxY = -1;
	for (let y = 0; y < image.height; y += 1) {
		for (let x = 0; x < image.width; x += 1) {
			if (image.data[(y * image.width + x) * 4 + 3] !== 0) {
				if (x < minX) minX = x;
				if (x > maxX) maxX = x;
				if (y < minY) minY = y;
				if (y > maxY) maxY = y;
			}
		}
	}
	if (maxX < minX) return image;
	const x0 = Math.max(0, minX - pad);
	const y0 = Math.max(0, minY - pad);
	const x1 = Math.min(image.width, maxX + 1 + pad);
	const y1 = Math.min(image.height, maxY + 1 + pad);
	return cropPng(image, x0, y0, x1 - x0, y1 - y0);
}

/**
 * Bilinear resize to an exact width/height (premultiplied alpha to avoid dark fringes).
 * @param {RgbaImage} image
 * @param {number} width
 * @param {number} height
 * @returns {RgbaImage}
 */
export function resizePngTo(image, width, height) {
	if (width === image.width && height === image.height) return image;
	const out = new Uint8Array(width * height * 4);
	const sw = image.width;
	const sh = image.height;
	const src = image.data;
	for (let y = 0; y < height; y += 1) {
		const sy = ((y + 0.5) * sh) / height - 0.5;
		const y0 = Math.max(0, Math.min(sh - 1, Math.floor(sy)));
		const y1 = Math.max(0, Math.min(sh - 1, y0 + 1));
		const fy = Math.max(0, Math.min(1, sy - y0));
		for (let x = 0; x < width; x += 1) {
			const sx = ((x + 0.5) * sw) / width - 0.5;
			const x0 = Math.max(0, Math.min(sw - 1, Math.floor(sx)));
			const x1 = Math.max(0, Math.min(sw - 1, x0 + 1));
			const fx = Math.max(0, Math.min(1, sx - x0));
			const corners = [
				[y0 * sw + x0, (1 - fx) * (1 - fy)],
				[y0 * sw + x1, fx * (1 - fy)],
				[y1 * sw + x0, (1 - fx) * fy],
				[y1 * sw + x1, fx * fy]
			];
			let aSum = 0;
			let rSum = 0;
			let gSum = 0;
			let bSum = 0;
			for (const [index, weight] of corners) {
				const base = index * 4;
				const alpha = src[base + 3] / 255;
				const wa = weight * alpha;
				aSum += wa;
				rSum += src[base] * wa;
				gSum += src[base + 1] * wa;
				bSum += src[base + 2] * wa;
			}
			const dst = (y * width + x) * 4;
			if (aSum > 1e-6) {
				out[dst] = Math.round(rSum / aSum);
				out[dst + 1] = Math.round(gSum / aSum);
				out[dst + 2] = Math.round(bSum / aSum);
				out[dst + 3] = Math.round(Math.min(1, aSum) * 255);
			}
		}
	}
	return { width, height, data: out };
}

/** Fit inside maxSide (never upscale unless allowUpscale). @param {RgbaImage} image @param {number} maxSide @param {{allowUpscale?: boolean}} [opts] @returns {RgbaImage} */
export function fitPng(image, maxSide, { allowUpscale = false } = {}) {
	const longest = Math.max(image.width, image.height);
	const scale = maxSide / longest;
	if (scale >= 1 && !allowUpscale) return image;
	const w = Math.max(1, Math.round(image.width * scale));
	const h = Math.max(1, Math.round(image.height * scale));
	return resizePngTo(image, w, h);
}

/** Scale an image around the centre of its own canvas, keeping canvas size. @param {RgbaImage} image @param {number} scale @returns {RgbaImage} */
export function scaleInCanvas(image, scale) {
	if (scale === 1) return image;
	const w = Math.max(1, Math.round(image.width * scale));
	const h = Math.max(1, Math.round(image.height * scale));
	const resized = resizePngTo(image, w, h);
	const out = new Uint8Array(image.width * image.height * 4);
	const ox = Math.floor((image.width - w) / 2);
	const oy = Math.floor((image.height - h) / 2);
	for (let y = 0; y < h; y += 1) {
		const dy = y + oy;
		if (dy < 0 || dy >= image.height) continue;
		for (let x = 0; x < w; x += 1) {
			const dx = x + ox;
			if (dx < 0 || dx >= image.width) continue;
			const s = (y * w + x) * 4;
			const d = (dy * image.width + dx) * 4;
			out[d] = resized.data[s];
			out[d + 1] = resized.data[s + 1];
			out[d + 2] = resized.data[s + 2];
			out[d + 3] = resized.data[s + 3];
		}
	}
	return { width: image.width, height: image.height, data: out };
}

/** Opaque silhouette from the alpha mask (black RGB, original alpha). @param {RgbaImage} image @returns {RgbaImage} */
export function silhouettePng(image) {
	const out = new Uint8Array(image.data.length);
	for (let i = 0; i < image.width * image.height; i += 1) out[i * 4 + 3] = image.data[i * 4 + 3];
	return { width: image.width, height: image.height, data: out };
}

/** Rotate clockwise by 0/90/180/270 degrees. @param {RgbaImage} image @param {number} degreesCw @returns {RgbaImage} */
export function rotatePngCw(image, degreesCw) {
	const steps = ((Math.round(degreesCw / 90) % 4) + 4) % 4;
	if (steps === 0) return image;
	const rotateOnce = (src) => {
		const w = src.width;
		const h = src.height;
		const out = new Uint8Array(w * h * 4);
		// dst width = h, dst height = w; dst(x,y) = src(y, h-1-x)
		for (let y = 0; y < w; y += 1) {
			for (let x = 0; x < h; x += 1) {
				const sx = y;
				const sy = h - 1 - x;
				const s = (sy * w + sx) * 4;
				const d = (y * h + x) * 4;
				out[d] = src.data[s];
				out[d + 1] = src.data[s + 1];
				out[d + 2] = src.data[s + 2];
				out[d + 3] = src.data[s + 3];
			}
		}
		return { width: h, height: w, data: out };
	};
	let result = image;
	for (let i = 0; i < steps; i += 1) result = rotateOnce(result);
	return result;
}

function median(values) {
	const sorted = [...values].sort((a, b) => a - b);
	const mid = sorted.length >> 1;
	return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * Port of `scripts/stickers/fruits/cutout.py` (mode "warm", trim pad 4):
 * floods the warm cream background + beige drop shadow from the borders,
 * keeping the white die-cut border, subject and highlights.
 * @param {RgbaImage} image
 * @param {{ threshold?: number, trim?: boolean, pad?: number }} [options]
 * @returns {RgbaImage}
 */
export function cutoutWarm(image, { threshold = 28, trim = true, pad = 4 } = {}) {
	const { width: w, height: h } = image;
	const src = image.data;
	const ring = [[], [], []];
	const sample = (x, y) => {
		const base = (y * w + x) * 4;
		for (let c = 0; c < 3; c += 1) ring[c].push(src[base + c]);
	};
	for (let y = 0; y < h; y += 1) {
		for (let x = 0; x < w; x += 1) {
			if (x < 4 || x >= w - 4 || y < 4 || y >= h - 4) sample(x, y);
		}
	}
	const bg = ring.map(median);
	const total = w * h;
	const bgLike = new Uint8Array(total);
	for (let i = 0; i < total; i += 1) {
		const base = i * 4;
		const r = src[base];
		const g = src[base + 1];
		const b = src[base + 2];
		const dist = Math.hypot(r - bg[0], g - bg[1], b - bg[2]);
		const lum = 0.299 * r + 0.587 * g + 0.114 * b;
		const warmBeige =
			r - b >= 10 &&
			r - b <= 62 &&
			g - b >= 6 &&
			g - b <= 42 &&
			r - g >= 0 &&
			r - g <= 22 &&
			lum > 110 &&
			lum < 248;
		if (dist < threshold || warmBeige) bgLike[i] = 1;
	}
	const flooded = new Uint8Array(total);
	const queue = new Int32Array(total);
	let head = 0;
	let tail = 0;
	const push = (x, y) => {
		const i = y * w + x;
		if (bgLike[i] && !flooded[i]) {
			flooded[i] = 1;
			queue[tail] = i;
			tail += 1;
		}
	};
	for (let x = 0; x < w; x += 1) {
		push(x, 0);
		push(x, h - 1);
	}
	for (let y = 0; y < h; y += 1) {
		push(0, y);
		push(w - 1, y);
	}
	while (head < tail) {
		const i = queue[head];
		head += 1;
		const x = i % w;
		const y = (i - x) / w;
		if (x > 0) push(x - 1, y);
		if (x + 1 < w) push(x + 1, y);
		if (y > 0) push(x, y - 1);
		if (y + 1 < h) push(x, y + 1);
	}
	// Clean leftover warm drop-shadow halo connected to transparency (deeper
	// shadows can sit just outside the original beige band; the near-neutral
	// white die-cut border and saturated sticker colours stay untouched).
	const alpha = new Uint8Array(total);
	for (let i = 0; i < total; i += 1) alpha[i] = flooded[i] ? 0 : src[i * 4 + 3];
	const warmShadow = new Uint8Array(total);
	for (let i = 0; i < total; i += 1) {
		if (alpha[i] === 0) continue;
		const base = i * 4;
		const r = src[base];
		const g = src[base + 1];
		const b = src[base + 2];
		const lum = 0.299 * r + 0.587 * g + 0.114 * b;
		if (
			r - b >= 8 &&
			r - b <= 95 &&
			g - b >= -3 &&
			g - b <= 48 &&
			r - g >= 0 &&
			r - g <= 50 &&
			lum >= 90 &&
			lum <= 250
		) {
			warmShadow[i] = 1;
		}
	}
	const clear = new Uint8Array(total);
	head = 0;
	tail = 0;
	const seedClear = (x, y) => {
		const i = y * w + x;
		if (!warmShadow[i] || clear[i]) return;
		const touchesEmpty =
			(x > 0 && alpha[i - 1] === 0) ||
			(x + 1 < w && alpha[i + 1] === 0) ||
			(y > 0 && alpha[i - w] === 0) ||
			(y + 1 < h && alpha[i + w] === 0);
		if (touchesEmpty) {
			clear[i] = 1;
			queue[tail] = i;
			tail += 1;
		}
	};
	for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) seedClear(x, y);
	const pushClear = (x, y) => {
		const i = y * w + x;
		if (warmShadow[i] && !clear[i]) {
			clear[i] = 1;
			queue[tail] = i;
			tail += 1;
		}
	};
	while (head < tail) {
		const i = queue[head];
		head += 1;
		if (clear[i]) alpha[i] = 0;
		const x = i % w;
		const y = (i - x) / w;
		if (x > 0) pushClear(x - 1, y);
		if (x + 1 < w) pushClear(x + 1, y);
		if (y > 0) pushClear(x, y - 1);
		if (y + 1 < h) pushClear(x, y + 1);
	}
	const out = new Uint8Array(total * 4);
	for (let i = 0; i < total; i += 1) {
		const base = i * 4;
		out[base] = src[base];
		out[base + 1] = src[base + 1];
		out[base + 2] = src[base + 2];
		out[base + 3] = alpha[i];
	}
	const result = { width: w, height: h, data: out };
	return trim ? trimPng(result, pad) : result;
}
