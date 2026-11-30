import type { Vec3 } from './kit';

export type PoseKind = 'stand' | 'sit' | 'beg' | 'lie' | 'curl';

/**
 * Key points of a pose in dog space (y up, +Z forward, units ~ final metres before fitting).
 * Leg points are for the dog's +X side and get mirrored.
 */
export interface PoseSpec {
	kind: PoseKind;
	hip: Vec3;
	shoulder: Vec3;
	neckBase: Vec3;
	head: Vec3;
	/** Positive pitches the nose down. */
	headPitch: number;
	/** Positive turns the nose toward +X. */
	headYaw: number;
	frontLeg: { top: Vec3; paw: Vec3 } | null;
	/** Standing rear leg. */
	rearLeg: { top: Vec3; paw: Vec3 } | null;
	/** Folded rear leg (sitting / lying): thigh bulge and a paw resting on the ground. */
	haunch: { thigh: Vec3; paw: Vec3 } | null;
	tailBase: Vec3;
	/** Angle above horizontal, radians. */
	tailElevation: number;
	/** Extra yaw of the tail around world up (pi points it forward). */
	tailYaw: number;
}

const STAND: PoseSpec = {
	kind: 'stand',
	hip: [0, 0.205, -0.16],
	shoulder: [0, 0.215, 0.14],
	neckBase: [0, 0.25, 0.19],
	head: [0, 0.37, 0.27],
	headPitch: -0.08,
	headYaw: 0,
	frontLeg: { top: [0.065, 0.16, 0.16], paw: [0.065, 0.028, 0.19] },
	rearLeg: { top: [0.065, 0.16, -0.17], paw: [0.065, 0.028, -0.17] },
	haunch: null,
	tailBase: [0, 0.25, -0.265],
	tailElevation: 0.6,
	tailYaw: 0,
};

const SIT: PoseSpec = {
	kind: 'sit',
	hip: [0, 0.12, -0.1],
	shoulder: [0, 0.366, 0.072],
	neckBase: [0, 0.42, 0.1],
	head: [0, 0.52, 0.15],
	headPitch: 0.05,
	headYaw: 0,
	frontLeg: { top: [0.06, 0.3, 0.1], paw: [0.06, 0.028, 0.15] },
	rearLeg: null,
	haunch: { thigh: [0.085, 0.09, -0.06], paw: [0.085, 0.022, 0.06] },
	tailBase: [0, 0.05, -0.2],
	tailElevation: 0.05,
	tailYaw: 0,
};

const BEG: PoseSpec = {
	kind: 'beg',
	hip: [0, 0.12, -0.08],
	shoulder: [0, 0.413, -0.018],
	neckBase: [0, 0.47, 0.0],
	head: [0, 0.57, 0.05],
	headPitch: 0.02,
	headYaw: 0,
	frontLeg: { top: [0.06, 0.38, 0.03], paw: [0.06, 0.32, 0.11] },
	rearLeg: null,
	haunch: { thigh: [0.085, 0.09, -0.05], paw: [0.085, 0.022, 0.06] },
	tailBase: [0, 0.05, -0.19],
	tailElevation: 0.05,
	tailYaw: 0,
};

const LIE: PoseSpec = {
	kind: 'lie',
	hip: [0, 0.105, -0.17],
	shoulder: [0, 0.11, 0.13],
	neckBase: [0, 0.14, 0.19],
	head: [0, 0.2, 0.28],
	headPitch: 0.15,
	headYaw: 0,
	frontLeg: { top: [0.07, 0.06, 0.16], paw: [0.07, 0.025, 0.29] },
	rearLeg: null,
	haunch: { thigh: [0.08, 0.08, -0.15], paw: [0.09, 0.022, -0.06] },
	tailBase: [0, 0.12, -0.27],
	tailElevation: 0.1,
	tailYaw: 0,
};

/** Curled up like a cinnamon bun. Torso is a torus arc; hip/shoulder are its two ends. */
const CURL: PoseSpec = {
	kind: 'curl',
	hip: [-0.082, 0.1, 0.113],
	shoulder: [0.082, 0.1, 0.113],
	neckBase: [0.09, 0.12, 0.14],
	head: [0.05, 0.15, 0.22],
	headPitch: 0.25,
	headYaw: -0.45,
	frontLeg: null,
	rearLeg: null,
	haunch: { thigh: [-0.17, 0.09, -0.02], paw: [0.0, 0.025, 0.25] },
	tailBase: [-0.1, 0.07, 0.13],
	tailElevation: 0,
	tailYaw: Math.PI + 0.6,
};

export const POSES: Record<PoseKind, PoseSpec> = { stand: STAND, sit: SIT, beg: BEG, lie: LIE, curl: CURL };

export type PoseTweaks = Partial<Pick<PoseSpec, 'headPitch' | 'headYaw' | 'tailElevation' | 'tailYaw'>>;

export function resolvePose(kind: PoseKind, tweaks?: PoseTweaks): PoseSpec {
	return { ...POSES[kind], ...tweaks };
}

/** Torus parameters for the curled pose. */
export const CURL_TORUS = { center: [0, 0.1, 0] as Vec3, radius: 0.14, arc: Math.PI * 1.6, start: Math.PI * 1.7 };
