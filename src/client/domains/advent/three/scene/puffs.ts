import { CanvasTexture, Group, SRGBColorSpace, Sprite, SpriteMaterial, Vector3 } from 'three';
import { DISPLAY_FONT } from '~/client/domains/advent/three/scene/textures';

/** Little pop-up reactions that float off a pup when it is tapped. */
export type PuffKind = 'woof' | 'arf' | 'yip' | 'heart' | 'paw' | 'star';

const POOL_SIZE = 10;
const LIFE = 1.15;
const POP_TIME = 0.22;

interface PuffLook {
	/** Width in world units; height follows the texture's aspect. */
	width: number;
	aspect: number;
	draw(ctx: CanvasRenderingContext2D, w: number, h: number): void;
}

function bubble(text: string): PuffLook {
	return {
		width: 0.3,
		aspect: 2,
		draw(ctx, w, h) {
			const r = 40;
			const bodyH = h * 0.78;
			ctx.fillStyle = '#fff6e3';
			ctx.strokeStyle = '#a3212a';
			ctx.lineWidth = 9;
			ctx.beginPath();
			ctx.moveTo(r + 6, 6);
			ctx.lineTo(w - r - 6, 6);
			ctx.quadraticCurveTo(w - 6, 6, w - 6, r + 6);
			ctx.lineTo(w - 6, bodyH - r);
			ctx.quadraticCurveTo(w - 6, bodyH, w - r - 6, bodyH);
			// Speech tail pointing down toward the pup.
			ctx.lineTo(w * 0.36, bodyH);
			ctx.lineTo(w * 0.22, h - 6);
			ctx.lineTo(w * 0.24, bodyH);
			ctx.lineTo(r + 6, bodyH);
			ctx.quadraticCurveTo(6, bodyH, 6, bodyH - r);
			ctx.lineTo(6, r + 6);
			ctx.quadraticCurveTo(6, 6, r + 6, 6);
			ctx.closePath();
			ctx.fill();
			ctx.stroke();
			ctx.fillStyle = '#a3212a';
			ctx.textAlign = 'center';
			ctx.textBaseline = 'middle';
			ctx.font = `700 ${Math.round(bodyH * 0.56)}px ${DISPLAY_FONT}`;
			ctx.fillText(text, w / 2, bodyH / 2 + 4);
		},
	};
}

const LOOKS: Record<PuffKind, PuffLook> = {
	woof: bubble('Woof!'),
	arf: bubble('Arf!'),
	yip: bubble('Yip!'),
	heart: {
		width: 0.13,
		aspect: 1,
		draw(ctx, w) {
			const s = w / 100;
			ctx.save();
			ctx.scale(s, s);
			ctx.beginPath();
			ctx.moveTo(50, 88);
			ctx.bezierCurveTo(14, 64, 4, 40, 18, 22);
			ctx.bezierCurveTo(30, 8, 46, 14, 50, 28);
			ctx.bezierCurveTo(54, 14, 70, 8, 82, 22);
			ctx.bezierCurveTo(96, 40, 86, 64, 50, 88);
			ctx.closePath();
			ctx.fillStyle = '#e0303f';
			ctx.fill();
			ctx.lineWidth = 5;
			ctx.strokeStyle = '#fff6e3';
			ctx.stroke();
			ctx.beginPath();
			ctx.ellipse(31, 32, 7, 4.5, -0.7, 0, Math.PI * 2);
			ctx.fillStyle = 'rgba(255,255,255,0.7)';
			ctx.fill();
			ctx.restore();
		},
	},
	paw: {
		width: 0.12,
		aspect: 1,
		draw(ctx, w) {
			const s = w / 100;
			ctx.save();
			ctx.scale(s, s);
			ctx.fillStyle = '#f3c75a';
			ctx.strokeStyle = '#6b3a17';
			ctx.lineWidth = 4;
			const pad = (x: number, y: number, rx: number, ry: number, rot: number) => {
				ctx.beginPath();
				ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
				ctx.fill();
				ctx.stroke();
			};
			pad(50, 64, 22, 19, 0);
			pad(22, 40, 9, 12, -0.4);
			pad(39, 24, 9, 12, -0.15);
			pad(61, 24, 9, 12, 0.15);
			pad(78, 40, 9, 12, 0.4);
			ctx.restore();
		},
	},
	star: {
		width: 0.12,
		aspect: 1,
		draw(ctx, w) {
			const cx = w / 2;
			const cy = w / 2;
			ctx.beginPath();
			for (let i = 0; i < 10; i += 1) {
				const radius = i % 2 === 0 ? w * 0.46 : w * 0.2;
				const angle = -Math.PI / 2 + (i * Math.PI) / 5;
				ctx.lineTo(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius);
			}
			ctx.closePath();
			ctx.fillStyle = '#ffd45c';
			ctx.fill();
			ctx.lineWidth = w * 0.04;
			ctx.strokeStyle = '#fff6e3';
			ctx.stroke();
		},
	},
};

interface Puff {
	sprite: Sprite;
	material: SpriteMaterial;
	origin: Vector3;
	age: number;
	width: number;
	height: number;
	drift: number;
	sway: number;
}

export interface PuffSystem {
	group: Group;
	/** Float a reaction up from `origin` (world space). `drift` nudges it sideways (-1..1). */
	spawn(kind: PuffKind, origin: Vector3, drift: number, motion: boolean): void;
	update(delta: number, motion: boolean): void;
	dispose(): void;
}

function easeOutBack(t: number): number {
	const c1 = 2.2;
	const c3 = c1 + 1;
	return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

export function createPuffs(): PuffSystem {
	const group = new Group();
	group.name = 'puffs';
	const textures = new Map<PuffKind, CanvasTexture>();
	const puffs: Puff[] = [];
	for (let i = 0; i < POOL_SIZE; i += 1) {
		const material = new SpriteMaterial({ transparent: true, depthTest: false, depthWrite: false });
		const sprite = new Sprite(material);
		sprite.visible = false;
		// Draw over the cubby frame so a puff rising past the top bar stays readable.
		sprite.renderOrder = 12;
		group.add(sprite);
		puffs.push({ sprite, material, origin: new Vector3(), age: LIFE, width: 0, height: 0, drift: 0, sway: 0 });
	}
	let next = 0;

	// Textures are painted on first use, by which point the display font has normally loaded.
	const textureFor = (kind: PuffKind): CanvasTexture => {
		const existing = textures.get(kind);
		if (existing) {
			return existing;
		}
		const look = LOOKS[kind];
		const canvas = document.createElement('canvas');
		canvas.width = 256;
		canvas.height = Math.round(256 / look.aspect);
		const ctx = canvas.getContext('2d');
		if (ctx) {
			look.draw(ctx, canvas.width, canvas.height);
		}
		const texture = new CanvasTexture(canvas);
		texture.colorSpace = SRGBColorSpace;
		textures.set(kind, texture);
		return texture;
	};

	return {
		group,
		spawn(kind, origin, drift, motion) {
			const puff = puffs[next];
			next = (next + 1) % POOL_SIZE;
			if (!puff) {
				return;
			}
			const look = LOOKS[kind];
			if (!puff.material.map) {
				// The first map switches the sprite shader to its textured variant.
				puff.material.needsUpdate = true;
			}
			puff.material.map = textureFor(kind);
			puff.origin.copy(origin);
			puff.age = 0;
			puff.width = look.width;
			puff.height = look.width / look.aspect;
			puff.drift = drift;
			puff.sway = (next * 1.7) % 6.28;
			puff.sprite.visible = true;
			puff.sprite.position.copy(origin);
			puff.sprite.scale.set(motion ? 0.001 : puff.width, motion ? 0.001 : puff.height, 1);
			puff.material.opacity = 1;
		},
		update(delta, motion) {
			for (const puff of puffs) {
				if (puff.age >= LIFE) {
					continue;
				}
				puff.age += delta;
				const t = Math.min(1, puff.age / LIFE);
				if (t >= 1) {
					puff.sprite.visible = false;
					continue;
				}
				const pop = motion ? easeOutBack(Math.min(1, puff.age / POP_TIME)) : 1;
				const shrink = 1 - 0.12 * t;
				puff.sprite.scale.set(
					Math.max(0.001, puff.width * pop * shrink),
					Math.max(0.001, puff.height * pop * shrink),
					1,
				);
				const rise = motion ? 0.3 * (1 - (1 - t) * (1 - t)) : 0.04 * t;
				const side = motion ? puff.drift * 0.12 * t + Math.sin(puff.sway + t * 7) * 0.012 : 0;
				puff.sprite.position.set(puff.origin.x + side, puff.origin.y + rise, puff.origin.z);
				puff.material.opacity = t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4;
			}
		},
		dispose() {
			puffs.forEach((puff) => puff.material.dispose());
			textures.forEach((texture) => texture.dispose());
			textures.clear();
		},
	};
}
