import { CanvasTexture, ClampToEdgeWrapping, LinearFilter, RepeatWrapping, SRGBColorSpace, Texture } from 'three';
import { DISPLAY_FONT_FAMILY } from '~/client/domains/advent/fonts';
import type { DoorStyle } from '~/client/domains/advent/three/scene/layout';

export const DISPLAY_FONT = DISPLAY_FONT_FAMILY;

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
	const canvas = document.createElement('canvas');
	canvas.width = width;
	canvas.height = height;
	const ctx = canvas.getContext('2d');
	if (!ctx) {
		throw new Error('2D canvas is not available');
	}
	return [canvas, ctx];
}

function toTexture(canvas: HTMLCanvasElement, color = true): CanvasTexture {
	const texture = new CanvasTexture(canvas);
	if (color) {
		texture.colorSpace = SRGBColorSpace;
	}
	texture.anisotropy = 4;
	return texture;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
	ctx.beginPath();
	ctx.moveTo(x + r, y);
	ctx.lineTo(x + w - r, y);
	ctx.quadraticCurveTo(x + w, y, x + w, y + r);
	ctx.lineTo(x + w, y + h - r);
	ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
	ctx.lineTo(x + r, y + h);
	ctx.quadraticCurveTo(x, y + h, x, y + h - r);
	ctx.lineTo(x, y + r);
	ctx.quadraticCurveTo(x, y, x + r, y);
	ctx.closePath();
}

function starPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, outer: number, inner: number, points = 5) {
	ctx.beginPath();
	for (let i = 0; i < points * 2; i += 1) {
		const radius = i % 2 === 0 ? outer : inner;
		const angle = -Math.PI / 2 + (i * Math.PI) / points;
		const x = cx + Math.cos(angle) * radius;
		const y = cy + Math.sin(angle) * radius;
		if (i === 0) {
			ctx.moveTo(x, y);
		} else {
			ctx.lineTo(x, y);
		}
	}
	ctx.closePath();
}

/** Seeded pseudo random so textures look the same on every visit. */
export function seeded(seed: number): () => number {
	let state = seed * 9301 + 49297;
	return () => {
		state = (state * 9301 + 49297) % 233280;
		return state / 233280;
	};
}

function woodGrain(ctx: CanvasRenderingContext2D, w: number, h: number, rand: () => number, alpha: number) {
	ctx.save();
	for (let i = 0; i < 26; i += 1) {
		const x = rand() * w;
		ctx.strokeStyle = rand() > 0.5 ? `rgba(0,0,0,${alpha})` : `rgba(255,255,255,${alpha * 0.6})`;
		ctx.lineWidth = 1 + rand() * 2.5;
		ctx.beginPath();
		ctx.moveTo(x, 0);
		ctx.bezierCurveTo(x + rand() * 8 - 4, h * 0.3, x + rand() * 8 - 4, h * 0.7, x + rand() * 6 - 3, h);
		ctx.stroke();
	}
	ctx.restore();
}

const STYLE_COLORS: Record<DoorStyle, { base: string; dark: string; ink: string; inkShadow: string; motif: string }> = {
	red: { base: '#a8232c', dark: '#7d1720', ink: '#fff4dc', inkShadow: 'rgba(60,5,10,0.7)', motif: '#f6d27a' },
	green: { base: '#1f6243', dark: '#154a32', ink: '#fff4dc', inkShadow: 'rgba(5,30,18,0.7)', motif: '#f6d27a' },
	cream: { base: '#f3e6c8', dark: '#e2cfa6', ink: '#a51f2a', inkShadow: 'rgba(120,80,30,0.35)', motif: '#2b6b47' },
	gold: { base: '#e7b84f', dark: '#b9862a', ink: '#fff8e2', inkShadow: 'rgba(90,50,0,0.6)', motif: '#fff3c4' },
};

const GOLD = '#d9a944';

function drawMotif(ctx: CanvasRenderingContext2D, kind: number, cx: number, cy: number, size: number, color: string) {
	ctx.save();
	ctx.fillStyle = color;
	ctx.strokeStyle = color;
	switch (kind) {
		case 0: {
			starPath(ctx, cx, cy, size, size * 0.42);
			ctx.fill();
			break;
		}
		case 1: {
			// Holly: two leaves and three berries.
			ctx.fillStyle = '#2f7d4f';
			for (const dir of [-1, 1]) {
				ctx.beginPath();
				ctx.ellipse(cx + dir * size * 0.55, cy, size * 0.62, size * 0.28, dir * 0.35, 0, Math.PI * 2);
				ctx.fill();
			}
			ctx.fillStyle = '#d3242f';
			for (const [dx, dy] of [
				[-0.18, -0.2],
				[0.18, -0.2],
				[0, 0.08],
			] as const) {
				ctx.beginPath();
				ctx.arc(cx + dx * size, cy + dy * size, size * 0.2, 0, Math.PI * 2);
				ctx.fill();
			}
			break;
		}
		case 2: {
			// Bell.
			ctx.beginPath();
			ctx.moveTo(cx - size * 0.7, cy + size * 0.55);
			ctx.quadraticCurveTo(cx - size * 0.6, cy - size * 0.75, cx, cy - size * 0.75);
			ctx.quadraticCurveTo(cx + size * 0.6, cy - size * 0.75, cx + size * 0.7, cy + size * 0.55);
			ctx.closePath();
			ctx.fill();
			ctx.beginPath();
			ctx.arc(cx, cy + size * 0.68, size * 0.18, 0, Math.PI * 2);
			ctx.fill();
			break;
		}
		case 3: {
			// Candle with flame.
			ctx.fillRect(cx - size * 0.2, cy - size * 0.2, size * 0.4, size * 0.95);
			ctx.fillStyle = '#ffcf4d';
			ctx.beginPath();
			ctx.ellipse(cx, cy - size * 0.48, size * 0.16, size * 0.3, 0, 0, Math.PI * 2);
			ctx.fill();
			break;
		}
		default: {
			// Snowflake.
			ctx.lineWidth = Math.max(2, size * 0.13);
			ctx.lineCap = 'round';
			for (let i = 0; i < 6; i += 1) {
				const angle = (i * Math.PI) / 3;
				const ex = cx + Math.cos(angle) * size;
				const ey = cy + Math.sin(angle) * size;
				ctx.beginPath();
				ctx.moveTo(cx, cy);
				ctx.lineTo(ex, ey);
				ctx.stroke();
				const bx = cx + Math.cos(angle) * size * 0.55;
				const by = cy + Math.sin(angle) * size * 0.55;
				for (const side of [-1, 1]) {
					ctx.beginPath();
					ctx.moveTo(bx, by);
					ctx.lineTo(bx + Math.cos(angle + side * 0.8) * size * 0.3, by + Math.sin(angle + side * 0.8) * size * 0.3);
					ctx.stroke();
				}
			}
		}
	}
	ctx.restore();
}

/** Paint a door's front face onto a canvas sized to the door's aspect ratio. */
function paintDoorFace(ctx: CanvasRenderingContext2D, w: number, h: number, day: number, style: DoorStyle) {
	const colors = STYLE_COLORS[style];
	const rand = seeded(day * 17 + 3);
	ctx.clearRect(0, 0, w, h);

	if (style === 'gold') {
		const gradient = ctx.createLinearGradient(0, 0, w, h);
		gradient.addColorStop(0, '#f7d77c');
		gradient.addColorStop(0.5, '#d9a23d');
		gradient.addColorStop(1, '#f2c862');
		ctx.fillStyle = gradient;
	} else {
		ctx.fillStyle = colors.base;
	}
	ctx.fillRect(0, 0, w, h);
	woodGrain(ctx, w, h, rand, style === 'cream' ? 0.05 : 0.08);

	const inset = w * 0.075;
	if (style === 'gold') {
		// Arched night window with the star of Bethlehem.
		const archX = inset * 1.4;
		const archW = w - archX * 2;
		const archTop = inset * 1.3;
		const archBottom = h * 0.62;
		ctx.save();
		ctx.beginPath();
		ctx.moveTo(archX, archBottom);
		ctx.lineTo(archX, archTop + archW / 2);
		ctx.arc(w / 2, archTop + archW / 2, archW / 2, Math.PI, 0);
		ctx.lineTo(archX + archW, archBottom);
		ctx.closePath();
		const night = ctx.createLinearGradient(0, archTop, 0, archBottom);
		night.addColorStop(0, '#0c1b4a');
		night.addColorStop(1, '#27346f');
		ctx.fillStyle = night;
		ctx.fill();
		ctx.lineWidth = w * 0.03;
		ctx.strokeStyle = '#fff1bf';
		ctx.stroke();
		ctx.clip();
		for (let i = 0; i < 18; i += 1) {
			ctx.fillStyle = `rgba(255,255,255,${0.4 + rand() * 0.5})`;
			ctx.beginPath();
			ctx.arc(archX + rand() * archW, archTop + rand() * (archBottom - archTop), 1 + rand() * 1.6, 0, Math.PI * 2);
			ctx.fill();
		}
		const starY = archTop + archW * 0.5;
		const glow = ctx.createRadialGradient(w / 2, starY, 0, w / 2, starY, archW * 0.55);
		glow.addColorStop(0, 'rgba(255,236,170,0.9)');
		glow.addColorStop(1, 'rgba(255,236,170,0)');
		ctx.fillStyle = glow;
		ctx.fillRect(archX, archTop, archW, archBottom - archTop);
		ctx.fillStyle = '#fff6d0';
		starPath(ctx, w / 2, starY, archW * 0.22, archW * 0.07, 8);
		ctx.fill();
		// Hills of Bethlehem.
		ctx.fillStyle = '#0a1433';
		ctx.beginPath();
		ctx.moveTo(archX, archBottom);
		ctx.quadraticCurveTo(w * 0.35, archBottom - h * 0.08, w * 0.6, archBottom - h * 0.03);
		ctx.quadraticCurveTo(w * 0.8, archBottom - h * 0.07, archX + archW, archBottom - h * 0.02);
		ctx.lineTo(archX + archW, archBottom);
		ctx.closePath();
		ctx.fill();
		ctx.restore();

		ctx.font = `700 ${Math.round(w * 0.36)}px ${DISPLAY_FONT}`;
		ctx.textAlign = 'center';
		ctx.textBaseline = 'middle';
		ctx.shadowColor = colors.inkShadow;
		ctx.shadowBlur = w * 0.03;
		ctx.shadowOffsetY = w * 0.012;
		ctx.fillStyle = '#7a1018';
		ctx.fillText(String(day), w / 2, h * 0.8);
		ctx.shadowColor = 'transparent';
	} else {
		// Raised panel with a gold border.
		ctx.fillStyle = colors.dark;
		roundRect(ctx, inset, inset, w - inset * 2, h - inset * 2, w * 0.06);
		ctx.fill();
		ctx.lineWidth = w * 0.028;
		ctx.strokeStyle = GOLD;
		ctx.stroke();
		ctx.lineWidth = w * 0.01;
		ctx.strokeStyle = 'rgba(255,236,180,0.55)';
		roundRect(ctx, inset * 1.9, inset * 1.9, w - inset * 3.8, h - inset * 3.8, w * 0.04);
		ctx.stroke();

		drawMotif(ctx, day % 5, w / 2, h * 0.25, w * 0.1, colors.motif);

		ctx.font = `700 ${Math.round(w * 0.44)}px ${DISPLAY_FONT}`;
		ctx.textAlign = 'center';
		ctx.textBaseline = 'middle';
		ctx.shadowColor = colors.inkShadow;
		ctx.shadowBlur = w * 0.025;
		ctx.shadowOffsetY = w * 0.012;
		ctx.lineWidth = w * 0.018;
		ctx.strokeStyle = style === 'cream' ? 'rgba(217,169,68,0.9)' : 'rgba(217,169,68,0.75)';
		ctx.strokeText(String(day), w / 2, h * 0.6);
		ctx.shadowColor = 'transparent';
		ctx.fillStyle = colors.ink;
		ctx.fillText(String(day), w / 2, h * 0.6);
	}

	// Gold corner studs.
	ctx.fillStyle = '#f3cf74';
	for (const [x, y] of [
		[inset * 0.55, inset * 0.55],
		[w - inset * 0.55, inset * 0.55],
		[inset * 0.55, h - inset * 0.55],
		[w - inset * 0.55, h - inset * 0.55],
	] as const) {
		ctx.beginPath();
		ctx.arc(x, y, w * 0.018, 0, Math.PI * 2);
		ctx.fill();
	}
}

export interface DoorFaceTexture {
	texture: CanvasTexture;
	repaint(): void;
}

export function createDoorFaceTexture(day: number, style: DoorStyle, aspect: number): DoorFaceTexture {
	const width = 256;
	const height = Math.round(width / aspect);
	const [canvas, ctx] = makeCanvas(width, height);
	paintDoorFace(ctx, width, height, day, style);
	const texture = toTexture(canvas);
	return {
		texture,
		repaint() {
			paintDoorFace(ctx, width, height, day, style);
			texture.needsUpdate = true;
		},
	};
}

/** The inside of every door: cream with a little gold star. */
export function createDoorBackTexture(): CanvasTexture {
	const [canvas, ctx] = makeCanvas(128, 160);
	ctx.fillStyle = '#efe0bd';
	ctx.fillRect(0, 0, 128, 160);
	woodGrain(ctx, 128, 160, seeded(5), 0.05);
	ctx.strokeStyle = '#c9963c';
	ctx.lineWidth = 4;
	roundRect(ctx, 10, 10, 108, 140, 8);
	ctx.stroke();
	ctx.fillStyle = '#d9a944';
	starPath(ctx, 64, 80, 16, 7);
	ctx.fill();
	return toTexture(canvas);
}

/** Subtle lacquered wood grain to multiply over the frame color. */
export function createGrainTexture(): CanvasTexture {
	const [canvas, ctx] = makeCanvas(256, 256);
	ctx.fillStyle = '#ffffff';
	ctx.fillRect(0, 0, 256, 256);
	const rand = seeded(11);
	for (let i = 0; i < 70; i += 1) {
		const y = rand() * 256;
		ctx.strokeStyle = `rgba(90,40,30,${0.05 + rand() * 0.08})`;
		ctx.lineWidth = 1 + rand() * 3;
		ctx.beginPath();
		ctx.moveTo(0, y);
		ctx.bezierCurveTo(80, y + rand() * 6 - 3, 170, y + rand() * 6 - 3, 256, y + rand() * 4 - 2);
		ctx.stroke();
	}
	const texture = toTexture(canvas);
	texture.wrapS = RepeatWrapping;
	texture.wrapT = RepeatWrapping;
	texture.repeat.set(0.6, 0.6);
	return texture;
}

/** Soft rounded-rectangle ring used as the "tap me" halo around today's door. */
export function createHaloTexture(): CanvasTexture {
	const size = 256;
	const [canvas, ctx] = makeCanvas(size, size);
	ctx.clearRect(0, 0, size, size);
	ctx.shadowColor = 'rgba(255,214,120,1)';
	for (let pass = 0; pass < 4; pass += 1) {
		ctx.shadowBlur = 10 + pass * 10;
		ctx.strokeStyle = 'rgba(255,226,150,0.55)';
		ctx.lineWidth = 6;
		roundRect(ctx, 40, 40, size - 80, size - 80, 16);
		ctx.stroke();
	}
	const texture = toTexture(canvas);
	texture.wrapS = ClampToEdgeWrapping;
	texture.wrapT = ClampToEdgeWrapping;
	return texture;
}

/** White radial glow for sprites. */
export function createGlowTexture(): CanvasTexture {
	const size = 128;
	const [canvas, ctx] = makeCanvas(size, size);
	const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
	gradient.addColorStop(0, 'rgba(255,255,255,1)');
	gradient.addColorStop(0.25, 'rgba(255,255,255,0.45)');
	gradient.addColorStop(0.6, 'rgba(255,255,255,0.1)');
	gradient.addColorStop(1, 'rgba(255,255,255,0)');
	ctx.fillStyle = gradient;
	ctx.fillRect(0, 0, size, size);
	return toTexture(canvas);
}

/** Moon disc with soft glow. */
export function createMoonTexture(): CanvasTexture {
	const size = 256;
	const [canvas, ctx] = makeCanvas(size, size);
	const glow = ctx.createRadialGradient(128, 128, 30, 128, 128, 128);
	glow.addColorStop(0, 'rgba(220,230,255,0.5)');
	glow.addColorStop(1, 'rgba(220,230,255,0)');
	ctx.fillStyle = glow;
	ctx.fillRect(0, 0, size, size);
	const disc = ctx.createRadialGradient(118, 118, 4, 128, 128, 40);
	disc.addColorStop(0, '#fffdf2');
	disc.addColorStop(1, '#dfe5f5');
	ctx.fillStyle = disc;
	ctx.beginPath();
	ctx.arc(128, 128, 38, 0, Math.PI * 2);
	ctx.fill();
	ctx.fillStyle = 'rgba(170,180,210,0.25)';
	for (const [x, y, r] of [
		[116, 118, 8],
		[140, 136, 6],
		[132, 108, 4],
	] as const) {
		ctx.beginPath();
		ctx.arc(x, y, r, 0, Math.PI * 2);
		ctx.fill();
	}
	return toTexture(canvas);
}

/** Night sky gradient used as the scene background. */
export function createSkyTexture(): Texture {
	const [canvas, ctx] = makeCanvas(4, 512);
	const gradient = ctx.createLinearGradient(0, 0, 0, 512);
	gradient.addColorStop(0, '#040920');
	gradient.addColorStop(0.45, '#0b1a48');
	gradient.addColorStop(0.75, '#1d2a66');
	gradient.addColorStop(1, '#3a3474');
	ctx.fillStyle = gradient;
	ctx.fillRect(0, 0, 4, 512);
	const texture = toTexture(canvas);
	texture.magFilter = LinearFilter;
	return texture;
}

/** Diagonal red and white stripes for the candy-cane pillars. */
export function createCandyStripeTexture(): CanvasTexture {
	const size = 128;
	const [canvas, ctx] = makeCanvas(size, size);
	ctx.fillStyle = '#fbf6ee';
	ctx.fillRect(0, 0, size, size);
	ctx.fillStyle = '#c8202c';
	for (let i = -2; i < 4; i += 1) {
		ctx.beginPath();
		const x = i * (size / 2);
		ctx.moveTo(x, 0);
		ctx.lineTo(x + size / 4, 0);
		ctx.lineTo(x + size / 4 + size, size);
		ctx.lineTo(x + size, size);
		ctx.closePath();
		ctx.fill();
	}
	const texture = toTexture(canvas);
	texture.wrapS = RepeatWrapping;
	texture.wrapT = RepeatWrapping;
	return texture;
}
