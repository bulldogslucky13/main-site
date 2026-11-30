import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';
import type { Kit } from './kit';

type Draw = (ctx: CanvasRenderingContext2D, width: number, height: number) => void;

function css(hex: number): string {
	return `#${hex.toString(16).padStart(6, '0')}`;
}

/** Returns null when there is no DOM (SSR, tests); callers fall back to plain colours. */
export function canvasTexture(kit: Kit, width: number, height: number, draw: Draw): CanvasTexture | null {
	if (typeof document === 'undefined') return null;
	const canvas = document.createElement('canvas');
	canvas.width = width;
	canvas.height = height;
	const ctx = canvas.getContext('2d');
	if (!ctx) return null;
	draw(ctx, width, height);
	const texture = kit.texture(new CanvasTexture(canvas));
	texture.colorSpace = SRGBColorSpace;
	texture.wrapS = RepeatWrapping;
	texture.wrapT = RepeatWrapping;
	return texture;
}

export function starPath(ctx: CanvasRenderingContext2D, x: number, y: number, outer: number, inner: number): void {
	ctx.beginPath();
	for (let i = 0; i < 10; i += 1) {
		const r = i % 2 === 0 ? outer : inner;
		const a = -Math.PI / 2 + (i * Math.PI) / 5;
		const px = x + Math.cos(a) * r;
		const py = y + Math.sin(a) * r;
		if (i === 0) ctx.moveTo(px, py);
		else ctx.lineTo(px, py);
	}
	ctx.closePath();
}

export function heartPath(ctx: CanvasRenderingContext2D, x: number, y: number, size: number): void {
	ctx.beginPath();
	ctx.moveTo(x, y + size * 0.35);
	ctx.bezierCurveTo(x, y, x - size * 0.5, y, x - size * 0.5, y + size * 0.35);
	ctx.bezierCurveTo(x - size * 0.5, y + size * 0.65, x, y + size * 0.85, x, y + size);
	ctx.bezierCurveTo(x, y + size * 0.85, x + size * 0.5, y + size * 0.65, x + size * 0.5, y + size * 0.35);
	ctx.bezierCurveTo(x + size * 0.5, y, x, y, x, y + size * 0.35);
	ctx.closePath();
}

export function starsTexture(kit: Kit, background: number, star: number): CanvasTexture | null {
	return canvasTexture(kit, 128, 128, (ctx, w, h) => {
		ctx.fillStyle = css(background);
		ctx.fillRect(0, 0, w, h);
		ctx.fillStyle = css(star);
		const spots: [number, number, number][] = [
			[20, 22, 11],
			[80, 18, 7],
			[52, 60, 13],
			[108, 70, 8],
			[22, 98, 8],
			[86, 108, 11],
		];
		for (const [x, y, r] of spots) {
			starPath(ctx, x, y, r, r * 0.45);
			ctx.fill();
		}
	});
}

/** Knitted look: horizontal rib lines with a band of motifs. */
export function knitTexture(
	kit: Kit,
	base: number,
	accent: number,
	motif: 'hearts' | 'stars' | 'zigzag',
): CanvasTexture | null {
	return canvasTexture(kit, 128, 128, (ctx, w, h) => {
		ctx.fillStyle = css(base);
		ctx.fillRect(0, 0, w, h);
		ctx.globalAlpha = 0.12;
		ctx.fillStyle = '#000000';
		for (let x = 0; x < w; x += 8) ctx.fillRect(x, 0, 2, h);
		ctx.globalAlpha = 1;
		ctx.fillStyle = css(accent);
		ctx.fillRect(0, 8, w, 8);
		ctx.fillRect(0, h - 16, w, 8);
		if (motif === 'zigzag') {
			ctx.beginPath();
			for (let x = 0; x <= w; x += 16) {
				ctx.lineTo(x, 48 + (x % 32 === 0 ? 0 : 20));
			}
			ctx.lineWidth = 7;
			ctx.strokeStyle = css(accent);
			ctx.stroke();
			for (let x = 8; x < w; x += 32) {
				ctx.fillRect(x - 4, 86, 8, 8);
			}
		} else {
			for (let x = 16; x < w; x += 32) {
				for (const y of [40, 76]) {
					const ox = y === 76 ? 16 : 0;
					if (motif === 'hearts') heartPath(ctx, (x + ox) % w, y - 6, 20);
					else starPath(ctx, (x + ox) % w, y + 4, 11, 5);
					ctx.fill();
				}
			}
		}
	});
}

export function stripesTexture(kit: Kit, colors: number[], stripes = 8, vertical = false): CanvasTexture | null {
	return canvasTexture(kit, 64, 64, (ctx, w, h) => {
		const size = (vertical ? w : h) / stripes;
		for (let i = 0; i < stripes; i += 1) {
			ctx.fillStyle = css(colors[i % colors.length] ?? 0xffffff);
			if (vertical) ctx.fillRect(i * size, 0, size + 1, h);
			else ctx.fillRect(0, i * size, w, size + 1);
		}
	});
}

/** A sign board with painted text. */
export function signTexture(kit: Kit, text: string, board: number, ink: number): CanvasTexture | null {
	const texture = canvasTexture(kit, 256, 64, (ctx, w, h) => {
		ctx.fillStyle = css(board);
		ctx.fillRect(0, 0, w, h);
		ctx.globalAlpha = 0.15;
		ctx.fillStyle = '#000000';
		for (let y = 6; y < h; y += 12) ctx.fillRect(0, y, w, 2);
		ctx.globalAlpha = 1;
		ctx.fillStyle = css(ink);
		ctx.font = 'bold 40px Georgia, "Times New Roman", serif';
		ctx.textAlign = 'center';
		ctx.textBaseline = 'middle';
		ctx.fillText(text, w / 2, h / 2 + 2, w - 20);
	});
	if (texture) {
		texture.wrapS = RepeatWrapping;
		texture.repeat.set(1, 1);
	}
	return texture;
}

/** Ocean blue with soft green land blobs. */
export function globeTexture(kit: Kit): CanvasTexture | null {
	return canvasTexture(kit, 256, 128, (ctx, w, h) => {
		ctx.fillStyle = '#2f74c0';
		ctx.fillRect(0, 0, w, h);
		ctx.fillStyle = '#4caf50';
		const blobs: [number, number, number, number][] = [
			[40, 40, 26, 18],
			[60, 78, 14, 26],
			[130, 36, 34, 16],
			[150, 70, 18, 22],
			[205, 44, 26, 20],
			[220, 88, 16, 12],
		];
		for (const [x, y, rx, ry] of blobs) {
			ctx.beginPath();
			ctx.ellipse(x, y, rx, ry, 0.3, 0, Math.PI * 2);
			ctx.fill();
		}
		ctx.fillStyle = '#ffffff';
		ctx.fillRect(0, 0, w, 8);
		ctx.fillRect(0, h - 8, w, 8);
	});
}
