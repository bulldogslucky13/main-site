import { createRandom } from './kit';

export type CoatId = 'red' | 'blackTan' | 'chocolateTan' | 'chocolate' | 'cream' | 'dapple' | 'piebald';

export interface Coat {
	/** Main fur colour. */
	base: number;
	/** Ears and tail tip, usually a shade darker. */
	ear: number;
	/** Tan points: muzzle, brows, chest and paws. */
	tan?: number;
	/** Patches scattered over the back (dapple / piebald). */
	patch?: number;
	/** Second patch colour for a mottled look. */
	patchAlt?: number;
	nose: number;
}

export const COATS: Record<CoatId, Coat> = {
	red: { base: 0xc2622c, ear: 0x9c4520, nose: 0x1d1716 },
	blackTan: { base: 0x2b2629, ear: 0x1f1b1d, tan: 0xc8843f, nose: 0x141012 },
	chocolateTan: { base: 0x5f3522, ear: 0x4b2818, tan: 0xd39c62, nose: 0x3a2018 },
	chocolate: { base: 0x6e3d24, ear: 0x55301b, nose: 0x2d1a12 },
	cream: { base: 0xf0d2a2, ear: 0xdcb27a, nose: 0x2a201c },
	dapple: { base: 0x3b3437, ear: 0x2e2729, tan: 0xc38a4f, patch: 0xb9b2ad, patchAlt: 0x8e8580, nose: 0x161214 },
	piebald: { base: 0xf5ede1, ear: 0xb8672f, patch: 0xb8672f, patchAlt: 0x8f4c22, nose: 0x2a1c18 },
};

/** Small per-dog proportion changes so the 25 pups feel like different dogs. */
export interface DogVariation {
	bodyRadius: number;
	headRadius: number;
	earLength: number;
	earWidth: number;
	snoutLength: number;
	tailLength: number;
	legRadius: number;
}

export function dogVariation(seed: number): DogVariation {
	const rand = createRandom(seed * 7919 + 17);
	const pick = (min: number, max: number) => min + (max - min) * rand();
	return {
		bodyRadius: pick(0.104, 0.118),
		headRadius: pick(0.097, 0.108),
		earLength: pick(0.12, 0.15),
		earWidth: pick(0.06, 0.075),
		snoutLength: pick(0.095, 0.125),
		tailLength: pick(0.9, 1.1),
		legRadius: pick(0.034, 0.04),
	};
}
