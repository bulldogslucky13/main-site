import { Euler, Matrix4, Mesh, Quaternion, Vector3 } from 'three';
import type { DachshundTrick } from '~/client/domains/advent/types';
import type { DogRig } from './body';
import { CURL_TORUS } from './poses';
import type { PoseKind } from './poses';

/**
 * Every number a trick can drive. All are offsets from the idle pose (0 = no change), except the pivot, which says
 * where the body rotates about (dog space, x = 0).
 */
export const TRICK_CHANNELS = [
	/** Body lift, design units. */
	'lift',
	/** Body rotation about the pivot: nose-down pitch, turn (nose toward +X) and roll (+X side up). */
	'pitch',
	'yaw',
	'roll',
	'pivotY',
	'pivotZ',
	/** Squash (< 0) and stretch (> 0) of the whole dog, from the floor. */
	'squash',
	/** Head on top of the body: nose-down pitch, turn, tilt. */
	'headPitch',
	'headYaw',
	'headRoll',
	/** Lower jaw opening, radians. */
	'jaw',
	/** Mouth action for dogs holding something in the mouth (0..1): toots, waves, jiggles. */
	'mouth',
	/** Ears: lift outward, swing together (+ toward +X), flop back. */
	'earFlap',
	'earSwing',
	'earBack',
	/** Tail raise (radians) and turn; wag boosts the idle wag toward its excited speed (0..1). */
	'tailLift',
	'tailYaw',
	'wag',
	/** Front leg swing (< 0 brings the paws forward and up) and fold (0..1 shortens them); rear leg swing. */
	'frontLeg',
	'frontFold',
	'rearLeg',
	/** Happy squint (0..1), eyes opening on a sleepy dog (0..1), panting tongue (0..1). */
	'squint',
	'wake',
	'tongue',
	/** Liveliness for costume animators (wings, bells, sparkles), 0..1. */
	'energy',
] as const;

export type TrickChannel = (typeof TRICK_CHANNELS)[number];
export type TrickPose = Record<TrickChannel, number>;

/** Per-costume adjustments so tricks respect props and poses. */
export interface TrickStyle {
	/** Sitting inside something (a gift box): bounce and peek inside it instead of turning or leaning out. */
	confined?: boolean;
	/**
	 * Props stand close on this side (+1 = +X, the dog's left; -1 = -X): no full turns (they would sweep through
	 * them); turns and look-backs go the other way.
	 */
	propsSide?: 1 | -1;
	/** Front paws hold something (a candle): they stay where they are. */
	pawsBusy?: boolean;
	/** Something sits right under the chin (a candle flame): the nose never dips below its rest angle. */
	noseUpOnly?: boolean;
	/** Scale for play-bow depth (something hangs from the mouth and must not reach the floor). */
	bowDepth?: number;
}

export interface TrickTraits {
	pose: PoseKind;
	sleepy: boolean;
	calm: boolean;
	mouthBusy: boolean;
	style: TrickStyle;
}

type PivotKey = 'center' | 'hip' | 'paws' | 'shoulder' | 'torso';

interface Slot {
	variant: TrickVariant | null;
	time: number;
	ctx: TrickContext;
}

interface TrickContext {
	/** Preferred turning direction of this dog (+1 / -1). */
	dir: number;
	/** Side for this head tilt (alternates per tilt). */
	side: number;
	/** Duration, seconds. */
	d: number;
}

type Evaluate = (t: number, o: TrickPose, c: TrickContext) => void;

export interface TrickVariant {
	/** Readable name, e.g. 'spin' or 'yawn' when the pose plays an equivalent. */
	name: string;
	duration: number;
	pivot: PivotKey;
	evaluate: Evaluate;
}

// ---------------------------------------------------------------------------------------------------------------------
// curve helpers (all allocation free)

const TAU = Math.PI * 2;

function clamp01(x: number): number {
	return x < 0 ? 0 : x > 1 ? 1 : x;
}

function smooth(x: number): number {
	const c = clamp01(x);
	return c * c * (3 - 2 * c);
}

/** 0 before a, eases to 1 at b. */
function ramp(t: number, a: number, b: number): number {
	return smooth((t - a) / (b - a));
}

/** Sine hump: 0 at a, 1 halfway, 0 at b. */
function hump(t: number, a: number, b: number): number {
	if (t <= a || t >= b) return 0;
	return Math.sin((Math.PI * (t - a)) / (b - a));
}

/** Asymmetric bump: eases from 0 at a to 1 at peak, back to 0 at b. */
function bell(t: number, a: number, peak: number, b: number): number {
	if (t <= a || t >= b) return 0;
	return t < peak ? smooth((t - a) / (peak - a)) : 1 - smooth((t - peak) / (b - peak));
}

/** Trapezoid: rises a..b, holds, falls c..d. */
function hold(t: number, a: number, b: number, c: number, d: number): number {
	return ramp(t, a, b) * (1 - ramp(t, c, d));
}

/** Rise with a springy overshoot (ease-out-back, eased in so it starts gently) a..b, hold, fall c..d. */
function holdBack(t: number, a: number, b: number, c: number, d: number): number {
	const x = smooth((t - a) / (b - a));
	const k = 1.9;
	const back = x <= 0 ? 0 : 1 + (k + 1) * (x - 1) ** 3 + k * (x - 1) ** 2;
	return back * (1 - ramp(t, c, d));
}

/** Damped oscillation that starts at 0 heading positive at `start`. */
function wobble(t: number, start: number, freq: number, decay: number): number {
	if (t <= start) return 0;
	const s = t - start;
	return Math.exp(-decay * s) * Math.sin(TAU * freq * s);
}

function easeInOut(x: number): number {
	const c = clamp01(x);
	return c < 0.5 ? 4 * c * c * c : 1 - (-2 * c + 2) ** 3 / 2;
}

/** Parabolic jump arc between a and b, 1 at the top. */
function arc(t: number, a: number, b: number): number {
	if (t <= a || t >= b) return 0;
	const x = (t - a) / (b - a);
	return 4 * x * (1 - x);
}

// ---------------------------------------------------------------------------------------------------------------------
// tricks

/** Two quick yips: anticipation dip, head pops up with each, ears flick, settle nod. */
function bark(pop: number, bounce: number, paws: number): Evaluate {
	return (t, o) => {
		const antic = bell(t, 0, 0.1, 0.2);
		const y1 = bell(t, 0.16, 0.22, 0.4);
		const y2 = bell(t, 0.43, 0.49, 0.7);
		const yips = y1 + y2;
		o.jaw = 0.62 * yips;
		o.headPitch = 0.1 * antic - pop * yips + 0.08 * wobble(t, 0.62, 2.4, 6);
		o.headRoll = 0.05 * (y1 - y2);
		o.lift = bounce * yips;
		o.pitch = -0.05 * yips * (bounce > 0 ? 1 : 0) + 0.025 * antic;
		o.squash = -0.035 * antic + 0.03 * yips;
		o.frontLeg = -paws * yips;
		o.earFlap = 0.38 * yips - 0.1 * antic;
		o.earBack = 0.18 * antic;
		o.squint = 0.55 * Math.max(y1, y2);
		o.wag = hold(t, 0.05, 0.2, 0.7, 0.95);
		o.tailLift = 0.25 * hold(t, 0.1, 0.25, 0.65, 0.9);
		o.energy = 0.6 * hold(t, 0.1, 0.2, 0.6, 0.9);
	};
}

/** Sleepy pups yawn instead: slow wide jaw, nose up, ears relax, a little smack at the end. */
const yawn: Evaluate = (t, o) => {
	const open = bell(t, 0.15, 0.62, 1.1);
	o.jaw = 0.75 * open + 0.12 * hump(t, 1.12, 1.32);
	o.headPitch = -0.28 * bell(t, 0.05, 0.58, 1.18);
	o.headRoll = 0.1 * bell(t, 0.2, 0.62, 1.2);
	o.earBack = 0.25 * open;
	o.earFlap = 0.12 * open;
	o.squash = 0.03 * open;
};

/** Full turn on the spot: wind-up, head leads, tail trails, ears fly out, overshoot and settle. */
function spin(steps: number): Evaluate {
	return (t, o, c) => {
		const wind = bell(t, 0, 0.14, 0.28);
		const p = easeInOut((t - 0.16) / 0.82);
		const turning = hold(t, 0.14, 0.3, 0.86, 1.02);
		const fade = 1 - ramp(t, c.d - 0.18, c.d);
		o.yaw = c.dir * (TAU * p - 0.3 * wind + 0.2 * wobble(t, 0.98, 1.5, 4.5) * fade);
		o.lift = steps * Math.abs(Math.sin(Math.PI * 4 * clamp01((t - 0.16) / 0.82))) * turning;
		o.squash = -0.06 * wind + 0.025 * turning;
		o.headYaw = c.dir * (0.42 * turning - 0.15 * wind) - 0.12 * c.dir * wobble(t, 0.98, 1.8, 5) * fade;
		o.headPitch = 0.05 * wind - 0.06 * turning;
		o.tailYaw = -c.dir * 0.45 * turning;
		o.earFlap = 0.42 * turning;
		o.earBack = 0.22 * turning + 0.1 * wind;
		o.squint = 0.35 * turning;
		o.wag = hold(t, 0.1, 0.3, 1, 1.25);
		o.energy = 0.85 * hold(t, 0.1, 0.3, 0.95, 1.2);
	};
}

/**
 * Rears up on the hind legs and pirouettes away from nearby props and back (a turn that never sweeps through
 * them), paws paddling.
 */
function pirouette(rear: number, fold: number, turn: number): Evaluate {
	return (t, o, c) => {
		const up = holdBack(t, 0.12, 0.38, 1.2, 1.45);
		const swing = easeInOut((t - 0.34) / 0.42) - easeInOut((t - 0.78) / 0.42);
		o.pitch = -rear * up;
		o.rearLeg = rear * up;
		o.frontLeg = -0.7 * up + 0.16 * Math.sin(TAU * 2.4 * t) * hold(t, 0.4, 0.5, 1.1, 1.2);
		o.frontFold = fold * up;
		o.headPitch = rear * 0.7 * up;
		o.yaw = c.dir * (turn * swing + 0.1 * wobble(t, 1.2, 1.6, 5));
		o.lift = 0.012 * up;
		o.squash = -0.05 * bell(t, 0, 0.1, 0.2) - 0.04 * bell(t, 1.38, 1.46, 1.58);
		o.headYaw = 0.3 * c.dir * (hump(t, 0.34, 0.8) - hump(t, 0.78, 1.22));
		// tail held up along the back so it does not sweep out behind
		o.tailLift = rear * 1.1 * up;
		o.earFlap = 0.35 * hold(t, 0.4, 0.55, 1.1, 1.3);
		o.earBack = 0.15 * up;
		o.squint = 0.3 * up;
		o.wag = hold(t, 0.1, 0.3, 1.25, 1.5);
		o.energy = 0.8 * up;
	};
}

/** In a box: crouch, pop up, peek left and right, drop back in. */
const popPeek: Evaluate = (t, o, c) => {
	const crouch = bell(t, 0, 0.16, 0.28);
	o.squash = -0.1 * crouch + 0.07 * bell(t, 0.24, 0.32, 0.48) - 0.07 * bell(t, 0.9, 0.98, 1.12);
	o.lift = 0.14 * hold(t, 0.24, 0.4, 0.82, 0.98);
	o.headYaw = c.dir * 0.6 * (hump(t, 0.36, 0.7) - hump(t, 0.62, 0.98));
	o.headPitch = 0.1 * crouch - 0.06 * hold(t, 0.3, 0.4, 0.85, 1);
	o.earFlap = 0.45 * hold(t, 0.26, 0.36, 0.85, 1) - 0.15 * crouch;
	o.earSwing = -0.25 * c.dir * (hump(t, 0.36, 0.7) - hump(t, 0.62, 0.98));
	o.squint = 0.3 * crouch;
	o.wag = hold(t, 0.1, 0.25, 1, 1.2);
	o.energy = 0.7 * hold(t, 0.2, 0.35, 0.9, 1.1);
};

/** Lying dogs roll over: a full roll along the spine (the floor solver lifts it just enough to clear the floor). */
const rollOver: Evaluate = (t, o, c) => {
	const wind = bell(t, 0, 0.12, 0.24);
	const p = easeInOut((t - 0.2) / 0.95);
	const fade = 1 - ramp(t, c.d - 0.15, c.d);
	const angle = TAU * p;
	o.roll = c.dir * (angle - 0.15 * wind + 0.12 * wobble(t, 1.15, 1.6, 5) * fade);
	const rolling = hold(t, 0.18, 0.35, 1.0, 1.2);
	o.headPitch = 0.25 * rolling;
	o.earFlap = 0.35 * rolling;
	o.frontLeg = -0.3 * rolling;
	o.squint = 0.6 * rolling;
	o.wag = hold(t, 0.1, 0.3, 1.1, 1.4);
	o.tongue = rolling;
	o.energy = 0.7 * rolling;
};

/** Curled sleeper: a sleepy shuffle round in its bed. */
const snuggleTurn: Evaluate = (t, o, c) => {
	o.yaw = -c.dir * 0.45 * bell(t, 0.1, 0.6, 1.1) + 0.06 * wobble(t, 1.1, 1.5, 6) * c.dir;
	o.squash = 0.025 * hump(t, 0.1, 0.6) - 0.02 * hump(t, 0.6, 1.0);
	o.lift = 0.012 * hump(t, 0.15, 0.55);
	o.headPitch = -0.15 * hump(t, 0.2, 1.1);
	o.earFlap = 0.1 * hump(t, 0.3, 1);
	o.wake = 0.35 * hold(t, 0.3, 0.5, 0.8, 1.05);
};

/** Swaddled pup: rocks and wriggles in the blanket. */
const swaddleRock: Evaluate = (t, o) => {
	const env = hold(t, 0.05, 0.25, 0.9, 1.2);
	const w = Math.sin(TAU * 2 * (t - 0.05));
	o.roll = 0.12 * w * env;
	o.yaw = 0.05 * Math.sin(TAU * 2 * (t - 0.05) + 1.3) * env;
	o.headRoll = -0.1 * w * env;
	o.headYaw = 0.12 * Math.sin(TAU * (t - 0.05)) * env;
	o.earFlap = 0.15 * Math.abs(w) * env;
	o.squash = 0.02 * env;
};

/** Happy jump: crouch, launch, tuck, land with a squash, settle. */
function hop(height: number, front: number, rear: number): Evaluate {
	return (t, o) => {
		const crouch = bell(t, 0, 0.18, 0.28);
		const air = arc(t, 0.27, 0.66);
		const land = bell(t, 0.64, 0.7, 0.84);
		o.lift = height * air;
		o.squash = -0.12 * crouch + 0.08 * bell(t, 0.24, 0.3, 0.44) - 0.1 * land;
		o.pitch = 0.05 * crouch - 0.1 * hump(t, 0.27, 0.48) + 0.07 * hump(t, 0.46, 0.68) + 0.03 * land;
		o.frontLeg = -front * hump(t, 0.28, 0.68);
		o.rearLeg = rear * hump(t, 0.3, 0.66);
		o.headPitch = 0.12 * crouch - 0.08 * hump(t, 0.27, 0.5) + 0.1 * land + 0.06 * wobble(t, 0.78, 2.4, 6);
		o.earFlap = -0.18 * hump(t, 0.27, 0.45) + 0.6 * hump(t, 0.44, 0.7) - 0.25 * land;
		o.earBack = 0.2 * crouch;
		o.tailLift = 0.4 * hump(t, 0.25, 0.75);
		o.squint = 0.4 * land + 0.3 * hump(t, 0.35, 0.6);
		o.wag = hold(t, 0.2, 0.35, 0.8, 1);
		o.energy = hump(t, 0.25, 0.85);
	};
}

/** Sleepy pups give a little "boop" bounce and peek. */
function snuggleHop(height: number): Evaluate {
	return (t, o) => {
		o.lift = height * arc(t, 0.25, 0.6);
		o.squash = -0.05 * bell(t, 0.05, 0.2, 0.3) + 0.04 * bell(t, 0.25, 0.35, 0.55) - 0.04 * bell(t, 0.58, 0.65, 0.8);
		o.headPitch = -0.14 * hump(t, 0.2, 0.8);
		o.earFlap = 0.25 * hump(t, 0.35, 0.7);
		o.wake = 0.6 * hold(t, 0.25, 0.4, 0.65, 0.85);
	};
}

/** Long curious tilt to one side, a quick flip to the other, back to centre. Ears swing with gravity. */
function headTilt(amount: number, peek: boolean): Evaluate {
	return (t, o, c) => {
		const s = c.side;
		const perk = bell(t, 0, 0.12, 0.25);
		const first = holdBack(t, 0.15, 0.42, 0.88, 1.05);
		const second = holdBack(t, 0.98, 1.15, 1.28, 1.5);
		o.headRoll = s * amount * (first - 0.65 * second - 0.15 * perk);
		o.headYaw = 0.12 * s * hold(t, 0.15, 0.4, 1.3, 1.55);
		o.headPitch = -0.07 * hold(t, 0.1, 0.3, 1.3, 1.55);
		if (!peek) o.roll = 0.04 * s * (first - 0.6 * second);
		o.earBack = -0.2 * perk - 0.12 * hold(t, 0.15, 0.35, 1.3, 1.55);
		o.earFlap = 0.1 * perk;
		if (peek) {
			o.wake = hold(t, 0.15, 0.35, 1.2, 1.45);
			o.headPitch -= 0.1 * hold(t, 0.1, 0.3, 1.3, 1.55);
		}
		else o.wag = 0.4 * hold(t, 0.2, 0.4, 1.2, 1.5);
	};
}

/** Whole-body happy wiggle: rump swings, body rocks, head keeps looking, tail goes wild. */
function wiggle(yaw: number, roll: number, freq: number, happy: boolean): Evaluate {
	return (t, o) => {
		const env = hold(t, 0, 0.15, 1.05, 1.35);
		const w = Math.sin(TAU * freq * t);
		const r = Math.sin(TAU * freq * t + 1.2);
		o.yaw = yaw * w * env;
		o.roll = roll * r * env;
		o.lift = 0.01 * Math.abs(w) * env;
		o.headYaw = -0.55 * yaw * w * env + 0.08 * Math.sin(TAU * freq * 0.5 * t) * env;
		o.headRoll = 0.12 * r * env;
		o.earFlap = 0.25 * Math.abs(r) * env;
		o.tailYaw = 0.45 * Math.sin(TAU * freq * 2 * t) * env;
		o.squash = 0.02 * Math.abs(w) * env;
		if (happy) {
			o.wag = env;
			o.squint = 0.5 * env;
			o.tongue = env;
			o.energy = env;
		}
	};
}

/** Standing play-bow: front drops onto the forearms, rear stays up, tail wags, then a playful pounce up. */
function playBowStand(depth: number): Evaluate {
	return (t, o) => {
		const antic = bell(t, 0, 0.1, 0.2);
		const down = holdBack(t, 0.16, 0.42, 1.02, 1.28);
		// the forelegs reach forward slightly ahead of the chest dropping onto them
		const reach = holdBack(t, 0.1, 0.32, 1.02, 1.24);
		const pounce = bell(t, 1.05, 1.18, 1.38);
		const bob = Math.sin(TAU * 3 * t) * hold(t, 0.45, 0.55, 0.95, 1.05);
		o.pitch = 0.27 * depth * down - 0.05 * antic - 0.08 * pounce;
		o.lift = 0.03 * pounce;
		// enough fold that the paws stay on the floor as the chest drops (shallow bows need relatively more)
		o.frontLeg = -(0.55 + depth) * reach - 0.2 * pounce;
		o.rearLeg = -0.27 * depth * down;
		o.headPitch = -0.3 * down + 0.05 * bob + 0.06 * wobble(t, 1.3, 2.2, 6);
		o.headRoll = 0.08 * bob;
		o.earBack = -0.3 * down;
		o.earFlap = 0.15 * bob + 0.3 * pounce;
		o.tailLift = 0.5 * down;
		o.tailYaw = 0.25 * Math.sin(TAU * 4 * t) * down;
		o.wag = hold(t, 0.1, 0.3, 1.2, 1.5);
		o.squint = 0.3 * down;
		o.tongue = down;
		o.energy = 0.8 * Math.max(down, pounce);
	};
}

/** Sitting or lying play-bow: pivots over the front paws so the rump rises, head stays up. */
function playBowFromPaws(angle: number, rearPlant: number): Evaluate {
	return (t, o) => {
		const antic = bell(t, 0, 0.1, 0.2);
		const down = holdBack(t, 0.16, 0.42, 1.02, 1.28);
		const pounce = bell(t, 1.05, 1.18, 1.38);
		const bob = Math.sin(TAU * 3 * t) * hold(t, 0.45, 0.55, 0.95, 1.05);
		o.pitch = angle * down - 0.03 * antic - 0.05 * pounce;
		o.rearLeg = -angle * rearPlant * down;
		o.headPitch = -angle * 0.85 * down + 0.05 * bob + 0.06 * wobble(t, 1.3, 2.2, 6);
		o.headRoll = 0.08 * bob;
		o.lift = 0.02 * pounce;
		o.earBack = -0.25 * down;
		o.earFlap = 0.15 * bob + 0.3 * pounce;
		o.tailLift = 0.5 * down;
		o.wag = hold(t, 0.1, 0.3, 1.2, 1.5);
		o.squint = 0.3 * down;
		o.tongue = down;
		o.energy = 0.8 * Math.max(down, pounce);
	};
}

/** Begging dogs (and candle bearers) bow politely from the hips, chin up. */
function politeBow(angle: number, paws: number): Evaluate {
	return (t, o) => {
		const down = holdBack(t, 0.15, 0.45, 0.95, 1.25);
		o.pitch = angle * down - 0.04 * bell(t, 0, 0.1, 0.2);
		o.rearLeg = -angle * down;
		o.headPitch = -angle * 0.9 * down + 0.05 * wobble(t, 1.2, 2.2, 6);
		o.frontLeg = -paws * down;
		o.earBack = -0.2 * down;
		o.tailLift = 0.3 * down;
		o.wag = hold(t, 0.1, 0.3, 1.1, 1.4);
		o.squint = 0.4 * down;
		o.energy = 0.6 * down;
	};
}

/** In a box: duck down out of sight (eyes shut, ears flat) and pop back up. Peekaboo! */
const duckPop: Evaluate = (t, o) => {
	const duck = hold(t, 0.08, 0.32, 0.62, 0.76);
	const pop = bell(t, 0.68, 0.8, 1.0);
	o.squash = -0.2 * duck + 0.09 * pop;
	o.lift = 0.08 * arc(t, 0.7, 1.08);
	o.headPitch = 0.16 * duck - 0.14 * pop + 0.06 * wobble(t, 1.05, 2.4, 6);
	o.earBack = 0.4 * duck;
	// tail up out of the way of the back wall while crouched
	o.tailLift = 0.7 * duck;
	o.earFlap = -0.2 * duck + 0.55 * hump(t, 0.72, 1.12);
	o.squint = 0.9 * duck;
	o.wag = hold(t, 0.7, 0.85, 1.15, 1.4);
	o.tongue = hold(t, 0.8, 0.9, 1.15, 1.35);
	o.energy = 0.8 * hump(t, 0.68, 1.3);
};

/** Sleepy stretch: nose forward and up, a small yawn, rump lifts a touch. */
function sleepyStretch(rump: number): Evaluate {
	return (t, o) => {
		const s = holdBack(t, 0.15, 0.55, 0.95, 1.35);
		o.pitch = rump * s;
		o.squash = 0.045 * s;
		o.headPitch = -0.24 * s;
		o.jaw = 0.25 * bell(t, 0.45, 0.7, 1.0);
		o.earBack = 0.2 * s;
		o.wake = 0.3 * hold(t, 0.9, 1.05, 1.25, 1.45);
	};
}

/** Chases its own tail: notices it, curls, one quick circle, a dizzy head wobble. */
function tailChase(steps: number): Evaluate {
	return (t, o, c) => {
		const notice = holdBack(t, 0.04, 0.28, 1.28, 1.55);
		const curl = hold(t, 0.1, 0.32, 1.22, 1.55);
		const p = easeInOut((t - 0.32) / 0.96);
		const chase = hold(t, 0.3, 0.45, 1.15, 1.3);
		const fade = 1 - ramp(t, c.d - 0.15, c.d);
		o.yaw = c.dir * (TAU * p + 0.25 * curl + 0.12 * wobble(t, 1.28, 1.6, 5) * fade);
		o.headYaw = c.dir * 0.95 * notice;
		o.headPitch = 0.08 * notice;
		o.headRoll = 0.22 * wobble(t, 1.3, 1.6, 3.2) * fade;
		o.tailYaw = -c.dir * 0.55 * curl;
		o.lift = steps * Math.abs(Math.sin(Math.PI * 5 * clamp01((t - 0.32) / 0.96))) * chase;
		o.squash = -0.04 * bell(t, 0, 0.12, 0.25) + 0.02 * chase;
		o.earFlap = 0.4 * chase + 0.15 * notice;
		o.earSwing = -0.2 * c.dir * chase;
		o.squint = 0.3 * chase;
		o.wag = hold(t, 0.05, 0.2, 1.4, 1.7);
		o.energy = hold(t, 0.1, 0.3, 1.3, 1.6);
	};
}

/**
 * Twists to look back at its tail on one side, then the other (or a double-take on the same side when props stand
 * on the other); the tail flicks away. No full circle.
 */
function lookBack(twist: number, oneSided: boolean): Evaluate {
	return (t, o, c) => {
		const a = holdBack(t, 0.05, 0.3, 0.6, 0.78);
		const b = holdBack(t, 0.7, 0.92, 1.2, 1.42) * (oneSided ? -0.85 : 1);
		o.yaw = c.dir * twist * (a - b);
		o.headYaw = c.dir * 1.05 * (a - b);
		o.headPitch = -0.1 * (a + Math.abs(b));
		o.tailYaw = c.dir * 0.5 * (a - b);
		o.earFlap = 0.25 * (a + Math.abs(b));
		o.earSwing = -0.2 * c.dir * (a - b);
		o.squint = 0.25 * (a + Math.abs(b));
		o.wag = hold(t, 0.05, 0.2, 1.25, 1.5);
		o.energy = 0.7 * (a + Math.abs(b));
	};
}

/** Swaddled: squirms and looks around. */
const squirm: Evaluate = (t, o) => {
	const env = hold(t, 0.05, 0.2, 1.05, 1.35);
	o.roll = 0.09 * Math.sin(TAU * 2.6 * t) * env;
	o.headYaw = 0.35 * Math.sin(TAU * 1.2 * t) * env;
	o.headRoll = 0.12 * Math.sin(TAU * 2.6 * t + 1) * env;
	o.earFlap = 0.2 * Math.abs(Math.sin(TAU * 2.6 * t)) * env;
	o.squash = 0.02 * Math.abs(Math.sin(TAU * 2.6 * t)) * env;
	o.wake = 0.4 * hold(t, 0.4, 0.55, 0.8, 1);
};

/** Curled up: boops the tail by its nose, peeks, flicks the tail. */
const tailBoop: Evaluate = (t, o, c) => {
	const look = holdBack(t, 0.1, 0.4, 0.95, 1.25);
	o.headYaw = c.dir * 0.25 * look;
	o.headPitch = 0.12 * look - 0.1 * hump(t, 0.5, 0.75);
	o.tailYaw = 0.35 * Math.sin(TAU * 3 * t) * hold(t, 0.3, 0.45, 0.95, 1.15);
	o.wag = hold(t, 0.3, 0.45, 0.95, 1.15);
	o.squash = 0.03 * hump(t, 0.45, 0.8);
	o.earFlap = 0.2 * hump(t, 0.45, 0.85);
	o.wake = 0.7 * hold(t, 0.3, 0.45, 0.95, 1.15);
};

/** Standing dogs rise onto the hind legs, paws tucked, balance wobble, then drop down with a little squash. */
function sitPrettyStand(rise: number, tuck: number): Evaluate {
	return (t, o) => {
		const antic = bell(t, 0, 0.12, 0.22);
		const up = holdBack(t, 0.18, 0.5, 1.22, 1.52);
		const balance = Math.sin(TAU * 1.6 * (t - 0.5)) * hold(t, 0.5, 0.6, 1.1, 1.22);
		o.pitch = -rise * up + 0.04 * balance;
		o.rearLeg = rise * up - 0.04 * balance;
		o.frontLeg = -tuck * up + 0.15 * Math.sin(TAU * 2.2 * t) * hold(t, 0.55, 0.65, 1.05, 1.15);
		o.frontFold = (0.35 + (0.65 - tuck) * 0.6) * up;
		o.headPitch = rise * 0.72 * up + 0.1 * antic - 0.03 * balance + 0.05 * wobble(t, 1.55, 2.4, 6);
		o.lift = 0.012 * up;
		o.squash = -0.06 * antic - 0.06 * bell(t, 1.46, 1.54, 1.68);
		o.tailLift = 0.6 * up;
		o.earBack = 0.15 * up;
		o.earFlap = 0.25 * bell(t, 1.46, 1.54, 1.75);
		o.squint = 0.25 * up;
		o.wag = 0.7 * up;
		o.energy = 0.6 * up;
	};
}

/** Sitting dogs rise into a beg: torso upright, paws tucked to the chest. */
function sitPrettySit(rise: number, lift: number, tuck: number, tail: number): Evaluate {
	return (t, o) => {
		const antic = bell(t, 0, 0.1, 0.2);
		const up = holdBack(t, 0.15, 0.45, 1.1, 1.38);
		const paddle = 0.14 * Math.sin(TAU * 2.2 * t) * hold(t, 0.5, 0.6, 0.95, 1.05);
		o.pitch = -rise * up + 0.04 * antic;
		o.rearLeg = rise * up;
		o.frontLeg = -tuck * up + paddle;
		o.frontFold = (0.5 + (0.95 - tuck) * 0.5) * up;
		o.headPitch = rise * 0.6 * up + 0.05 * antic + 0.05 * wobble(t, 1.38, 2.4, 6);
		o.lift = lift * up;
		o.squash = -0.04 * antic - 0.04 * bell(t, 1.3, 1.38, 1.5);
		o.tailLift = tail * up;
		o.earBack = 0.12 * up;
		o.squint = 0.3 * up;
		o.wag = 0.7 * up;
		o.energy = 0.6 * up;
	};
}

/** Already begging: stretches up tall, chin up, paws bob. */
function reachTall(paws: number): Evaluate {
	return (t, o) => {
		const up = holdBack(t, 0.12, 0.42, 0.95, 1.25);
		o.squash = 0.07 * up - 0.04 * bell(t, 0, 0.08, 0.15);
		o.pitch = -0.1 * up;
		o.lift = 0.012 * up;
		o.headPitch = -0.14 * up + 0.05 * wobble(t, 1.25, 2.4, 6);
		o.frontLeg = -paws * (0.3 * up + 0.12 * Math.sin(TAU * 2.4 * t) * hold(t, 0.4, 0.5, 0.85, 0.95));
		o.earBack = 0.12 * up;
		o.squint = 0.35 * up;
		o.wag = 0.7 * up;
		o.energy = 0.6 * up;
	};
}

/** Lying dogs push up onto the front legs (sphinx), look around, lie back down. */
const sphinxUp: Evaluate = (t, o, c) => {
	const up = holdBack(t, 0.15, 0.45, 1.1, 1.4);
	o.pitch = -0.32 * up;
	// forelegs counter the body lift and reach down to the floor
	o.frontLeg = 0.82 * up;
	o.headPitch = 0.12 * up;
	o.headYaw = 0.25 * c.dir * Math.sin(TAU * 0.9 * (t - 0.45)) * hold(t, 0.45, 0.55, 1, 1.15);
	o.earFlap = 0.2 * bell(t, 0.4, 0.5, 0.7);
	o.tailLift = 0.3 * up;
	o.wag = 0.7 * up;
	o.squint = 0.2 * up;
	o.energy = 0.5 * up;
};

/** Sleepy pups peek up: head lifts, eyes open, a little look, settle back. */
function peekUp(body: number): Evaluate {
	return (t, o, c) => {
		const up = holdBack(t, 0.12, 0.45, 1.05, 1.4);
		o.pitch = -body * up;
		o.headPitch = -0.34 * up;
		o.headYaw = 0.2 * c.dir * hold(t, 0.4, 0.6, 1.0, 1.2);
		o.headRoll = 0.12 * c.dir * wobble(t, 0.45, 1.2, 2.5);
		o.earFlap = 0.2 * up;
		o.wake = hold(t, 0.3, 0.5, 1.05, 1.3);
		o.jaw = 0.22 * bell(t, 1.15, 1.3, 1.5);
	};
}

// ---------------------------------------------------------------------------------------------------------------------
// choosing a variant per pose

function variant(name: string, duration: number, pivot: PivotKey, evaluate: Evaluate): TrickVariant {
	return { name, duration, pivot, evaluate };
}

/** The animation a dog with these traits plays for `trick` (its literal trick or the closest cute equivalent). */
export function resolveTrickVariant(trick: DachshundTrick, traits: TrickTraits): TrickVariant {
	const { pose, sleepy, style, mouthBusy } = traits;
	const confined = style.confined === true;
	const tight = style.propsSide !== undefined;
	const pawsBusy = style.pawsBusy === true;
	const swaddled = pose === 'lie' && sleepy;
	const curled = pose === 'curl';
	const sitting = pose === 'sit';
	const begging = pose === 'beg';

	switch (trick) {
		case 'bark': {
			if (sleepy) return variant('yawn', 1.45, 'hip', yawn);
			const name = mouthBusy ? 'muffled boof' : 'bark';
			if (pose === 'stand') return variant(name, 1.0, 'hip', bark(0.22, 0.014, 0.12));
			if (pose === 'lie') return variant(name, 1.0, 'hip', bark(0.22, 0.008, 0));
			return variant(name, 1.0, 'hip', bark(0.22, 0.012, begging && !pawsBusy ? 0.3 : 0));
		}
		case 'spin': {
			if (curled) return variant('snuggle turn', 1.3, 'center', snuggleTurn);
			if (swaddled) return variant('blanket rock', 1.3, 'torso', swaddleRock);
			if (confined) return variant('pop-up peek', 1.3, 'center', popPeek);
			if (pose === 'lie') return variant('roll over', 1.5, 'torso', rollOver);
			if (tight) {
				if (pose === 'stand') return variant('hind-leg pirouette', 1.6, 'hip', pirouette(0.9, 0.35, 2.5));
				return variant('beg pirouette', 1.6, 'hip', pirouette(begging ? 0.1 : 0.4, 0.6, 1.3));
			}
			return variant('spin', 1.3, pose === 'sit' ? 'hip' : 'center', spin(0.016));
		}
		case 'hop': {
			if (swaddled) return variant('boop bounce', 1.0, 'hip', snuggleHop(0.03));
			if (curled) return variant('boop bounce', 1.0, 'center', snuggleHop(0.018));
			if (confined) return variant('hop', 1.0, 'center', hop(0.14, 0, 0));
			if (pose === 'stand') return variant('hop', 1.0, 'center', hop(0.22, 0.55, 0.45));
			if (pose === 'lie') return variant('pounce hop', 1.0, 'center', hop(0.08, 0.2, 0.1));
			if (begging) return variant('hop', 1.0, 'hip', hop(0.12, pawsBusy ? 0 : 0.3, 0.15));
			return variant('hop', 1.0, 'center', hop(0.17, 0.2, 0.2));
		}
		case 'head-tilt': {
			if (sleepy) return variant('sleepy peek tilt', 1.6, 'hip', headTilt(0.35, true));
			return variant('head tilt', 1.6, 'hip', headTilt(traits.calm ? 0.45 : 0.55, false));
		}
		case 'wiggle': {
			if (swaddled) return variant('blanket wiggle', 1.4, 'torso', wiggle(0.05, 0.1, 3, false));
			if (curled) return variant('snuggle wiggle', 1.4, 'center', wiggle(0.07, 0.03, 3, false));
			if (confined) return variant('wiggle', 1.4, 'hip', wiggle(0.08, 0.05, 4, true));
			if (pose === 'stand') return variant('wiggle', 1.4, 'shoulder', wiggle(0.16, 0.07, 4.2, true));
			if (pose === 'lie') return variant('wiggle', 1.4, 'shoulder', wiggle(0.12, 0.05, 4, true));
			return variant('wiggle', 1.4, 'hip', wiggle(0.13, pawsBusy ? 0.04 : 0.07, 4, true));
		}
		case 'play-bow': {
			const depth = style.bowDepth ?? 1;
			if (swaddled) return variant('stretch', 1.5, 'paws', sleepyStretch(0.05));
			if (curled) return variant('stretch', 1.5, 'center', sleepyStretch(0));
			if (confined) return variant('peekaboo duck', 1.4, 'center', duckPop);
			if (pose === 'stand') return variant('play bow', 1.6, 'hip', playBowStand(depth));
			if (pose === 'lie') return variant('play bow', 1.6, 'paws', playBowFromPaws(0.2 * depth, 1));
			if (begging || pawsBusy) return variant('polite bow', 1.4, 'hip', politeBow(0.2 * depth, pawsBusy ? 0 : 0.3));
			return variant('play bow', 1.6, 'paws', playBowFromPaws(0.3 * depth, 0.5));
		}
		case 'tail-chase': {
			if (swaddled) return variant('squirm', 1.4, 'torso', squirm);
			if (curled) return variant('tail boop', 1.3, 'center', tailBoop);
			if (confined) return variant('look back', 1.5, 'hip', lookBack(0.12, false));
			if (pose === 'lie') return variant('look back', 1.5, 'shoulder', lookBack(0.15, false));
			if (tight) return variant('look back', 1.5, pose === 'stand' ? 'shoulder' : 'hip', lookBack(0.2, true));
			return variant('tail chase', 1.8, sitting ? 'hip' : 'center', tailChase(0.016));
		}
		case 'sit-pretty': {
			if (swaddled) return variant('peek up', 1.6, 'hip', peekUp(0.08));
			if (curled) return variant('peek up', 1.6, 'center', peekUp(0));
			// a lantern hangs in front of the chest: keep the paws tucked close
			if (pose === 'stand') return variant('sit pretty', 1.75, 'hip', sitPrettyStand(0.9, mouthBusy ? 0.3 : 0.65));
			if (pose === 'lie') return variant('sphinx up', 1.6, 'hip', sphinxUp);
			if (begging) return variant('reach tall', 1.4, 'hip', reachTall(pawsBusy ? 0 : 1));
			// in the box the paws tuck in against the chest instead of reaching over the front wall
			if (confined) return variant('sit pretty', 1.6, 'hip', sitPrettySit(0.42, 0.025, -0.15, 0.9));
			return variant('sit pretty', 1.6, 'hip', sitPrettySit(0.42, 0.025, 0.95, 0.5));
		}
		default:
			return variant('none', 0.7, 'hip', () => undefined);
	}
}

// ---------------------------------------------------------------------------------------------------------------------
// floor contact

interface FloorMesh {
	mesh: Mesh;
	positions: ArrayLike<number>;
	count: number;
	radius: number;
	cx: number;
	cy: number;
	cz: number;
}

export interface FloorSolver {
	/** Take the current pose as the rest pose whose lowest point is the floor. */
	calibrate(): void;
	/** How far the dog currently reaches below its rest floor (root space, >= 0). Updates matrices of the dog. */
	depth(): number;
}

/**
 * Finds the lowest vertex of the dog (root space) so tricks that rotate the body about a raised pivot can lift it
 * just enough to stay on the floor. Only touches world matrices; allocation free after creation.
 */
export function createFloorSolver(rig: DogRig): FloorSolver {
	const meshes: FloorMesh[] = [];
	rig.hop.traverse((object) => {
		if (!(object instanceof Mesh)) return;
		const position = object.geometry.getAttribute('position');
		if (!position || position.itemSize !== 3 || !('array' in position)) return;
		if (!object.geometry.boundingSphere) object.geometry.computeBoundingSphere();
		const sphere = object.geometry.boundingSphere;
		if (!sphere) return;
		meshes.push({
			mesh: object,
			positions: position.array as ArrayLike<number>,
			count: position.count,
			radius: sphere.radius,
			cx: sphere.center.x,
			cy: sphere.center.y,
			cz: sphere.center.z,
		});
	});
	const rootInverse = new Matrix4();
	const relative = new Matrix4();
	let limit = Infinity;

	function lowest(): number {
		rig.hop.updateWorldMatrix(false, true);
		rootInverse.copy(rig.root.matrixWorld).invert();
		let min = Infinity;
		for (let i = 0; i < meshes.length; i += 1) {
			const entry = meshes[i];
			if (!entry || !entry.mesh.visible) continue;
			relative.multiplyMatrices(rootInverse, entry.mesh.matrixWorld);
			const e = relative.elements;
			const m1 = e[1] ?? 0;
			const m5 = e[5] ?? 0;
			const m9 = e[9] ?? 0;
			const m13 = e[13] ?? 0;
			// quick reject: bounding sphere entirely above the current lowest point (and near the floor)
			let frobenius = 0;
			for (let j = 0; j < 11; j += 1) if (j % 4 !== 3) frobenius += (e[j] ?? 0) ** 2;
			const scale = Math.sqrt(frobenius);
			const centerY = m1 * entry.cx + m5 * entry.cy + m9 * entry.cz + m13;
			if (centerY - entry.radius * scale > Math.min(min, limit)) continue;
			const p = entry.positions;
			for (let k = 0; k < entry.count; k += 1) {
				const y = m1 * (p[k * 3] ?? 0) + m5 * (p[k * 3 + 1] ?? 0) + m9 * (p[k * 3 + 2] ?? 0) + m13;
				if (y < min) min = y;
			}
		}
		return min;
	}

	let floor = 0;
	function calibrate(): void {
		limit = Infinity;
		floor = lowest();
		limit = floor + 0.02;
	}
	calibrate();
	return {
		calibrate,
		depth: () => Math.max(0, floor - lowest()),
	};
}

// ---------------------------------------------------------------------------------------------------------------------
// player

export interface TrickPlayer {
	/** Start (or restart / replace) a trick; returns its duration in seconds. */
	perform(trick: DachshundTrick): number;
	/** Advance and evaluate; returns the pose to apply this frame (shared object, read-only). */
	step(delta: number): Readonly<TrickPose>;
	/** Ear and tail follow-through, already including the pose's ear / tail channels. */
	readonly follow: { earFlap: number; earSwing: number; earBack: number; tailYaw: number };
	/** Turn rate of the body this frame, rad/s. */
	readonly spinRate: number;
	/** Pose the body groups (trick pivot, ground, leg hinges, hop squash). Call after the idle hop is set. */
	applyBody(pose: Readonly<TrickPose>): void;
	/**
	 * Lift the body just enough that nothing dips below the floor. Call last, after costume animators.
	 * Returns the lift added (design units).
	 */
	settle(): number;
	/** Record the current (rest) pose as the one that touches the floor. */
	calibrate(): void;
	/** Name of the animation `perform(trick)` plays for this dog. */
	variantName(trick: DachshundTrick): string;
}

interface Spring {
	x: number;
	v: number;
}

function stepSpring(s: Spring, target: number, dt: number, freq: number, damping: number): void {
	const w = TAU * freq;
	let left = dt;
	while (left > 1e-6) {
		const h = Math.min(left, 1 / 120);
		s.v += (w * w * (target - s.x) - 2 * damping * w * s.v) * h;
		s.x += s.v * h;
		left -= h;
	}
}

function zeroPose(pose: TrickPose): void {
	for (let i = 0; i < TRICK_CHANNELS.length; i += 1) {
		const key = TRICK_CHANNELS[i];
		if (key && key !== 'pivotY' && key !== 'pivotZ') pose[key] = 0;
	}
}

function createPose(): TrickPose {
	const pose = {} as TrickPose;
	for (const key of TRICK_CHANNELS) pose[key] = 0;
	return pose;
}

/** Channels that raise or lower the body: they blend in after turns have unwound. */
const LOWERING: Partial<Record<TrickChannel, true>> = {
	pitch: true,
	rearLeg: true,
	frontLeg: true,
	frontFold: true,
	headPitch: true,
	pivotY: true,
	pivotZ: true,
};

function wrapAngle(a: number): number {
	let x = a % TAU;
	if (x > Math.PI) x -= TAU;
	else if (x < -Math.PI) x += TAU;
	return x;
}

export function createTrickPlayer(rig: DogRig, traits: TrickTraits, seed: number): TrickPlayer {
	const pivots = computePivots(rig);
	const variants = new Map<DachshundTrick, TrickVariant>();
	const variantFor = (trick: DachshundTrick): TrickVariant => {
		let found = variants.get(trick);
		if (!found) {
			found = resolveTrickVariant(trick, traits);
			variants.set(trick, found);
		}
		return found;
	};

	const propsSide = traits.style.propsSide;
	const dir = propsSide ? -propsSide : seed % 2 === 0 ? 1 : -1;
	let tiltSide = seed % 3 === 0 ? 1 : -1;
	const solver = createFloorSolver(rig);

	const pose = createPose();
	const target = createPose();
	const from = createPose();
	/** Difference between the interrupted trick's live pose and where the body actually was (non-zero mid-blend). */
	const offset = createPose();
	const current: Slot = { variant: null, time: 0, ctx: { dir, side: tiltSide, d: 1 } };
	const previous: Slot = { variant: null, time: 0, ctx: { dir, side: tiltSide, d: 1 } };
	let blend = 0;
	let yawShift = 0;
	let rollShift = 0;
	let lastYaw = 0;
	let spinRate = 0;

	const ears = { flap: { x: 0, v: 0 }, swing: { x: 0, v: 0 }, back: { x: 0, v: 0 } };
	const tail: Spring = { x: 0, v: 0 };
	const follow = { earFlap: 0, earSwing: 0, earBack: 0, tailYaw: 0 };

	const euler = new Euler(0, 0, 0, 'YXZ');
	const quat = new Quaternion();
	const pivot = new Vector3();
	const turned = new Vector3();
	const restFront = rig.frontLegRoot.position.clone();
	const restRear = rig.rearLegRoot.position.clone();
	// squash bulges sideways, except inside a box whose walls are close
	const xzSquash = traits.style.confined ? 0 : 0.4;

	/** Evaluate a trick at time t (clamped to its end) into `out`, with the per-costume adjustments applied. */
	function evaluateSlot(slot: Slot, out: TrickPose): void {
		zeroPose(out);
		const variant = slot.variant;
		if (!variant) return;
		const t = Math.min(slot.time, variant.duration);
		const pv = pivots[variant.pivot];
		out.pivotY = pv[0];
		out.pivotZ = pv[1];
		variant.evaluate(t, out, slot.ctx);
		// every trick lands exactly on rest at its end (turns land on a whole number of turns)
		const fade = 1 - ramp(t, variant.duration - 0.15, variant.duration);
		if (fade < 1) {
			for (let i = 0; i < TRICK_CHANNELS.length; i += 1) {
				const key = TRICK_CHANNELS[i];
				if (!key || key === 'pivotY' || key === 'pivotZ') continue;
				const value = out[key];
				const whole = key === 'yaw' || key === 'roll' ? Math.round(value / TAU) * TAU : 0;
				out[key] = whole + (value - whole) * fade;
			}
		}
		const style = traits.style;
		if (style.noseUpOnly) {
			out.headPitch = Math.min(0, out.headPitch) - 0.5 * out.jaw;
			out.headRoll *= 0.4;
			out.headYaw *= 0.5;
		}
		if (style.pawsBusy) {
			out.frontLeg = 0;
			out.frontFold = 0;
		}
		if (traits.mouthBusy) {
			out.mouth = clamp01(out.jaw / 0.6);
			out.jaw = 0;
		}
	}

	function perform(trick: DachshundTrick): number {
		const next = variantFor(trick);
		if (trick === 'head-tilt') tiltSide = -tiltSide;
		// keep the interrupted trick playing underneath while the new one fades in, so motion carries through
		if (current.variant) {
			previous.variant = current.variant;
			previous.time = current.time;
			previous.ctx.d = current.ctx.d;
			previous.ctx.side = current.ctx.side;
			evaluateSlot(previous, from);
			for (let i = 0; i < TRICK_CHANNELS.length; i += 1) {
				const key = TRICK_CHANNELS[i];
				if (key) offset[key] = pose[key] - from[key];
			}
		} else {
			previous.variant = null;
			zeroPose(offset);
		}
		// land the new trick on the whole turn nearest to where the body is facing now
		yawShift = Math.round(pose.yaw / TAU) * TAU;
		rollShift = Math.round(pose.roll / TAU) * TAU;
		const big = Math.max(
			Math.abs(wrapAngle(pose.yaw)),
			Math.abs(wrapAngle(pose.roll)),
			Math.abs(pose.pitch) * 2,
		);
		blend = current.variant || big > 1e-4 ? Math.min(0.45, 0.16 + big * 0.12) : 0;
		current.variant = next;
		current.time = 0;
		current.ctx.d = next.duration;
		current.ctx.side = tiltSide;
		return next.duration;
	}

	function evaluate(): void {
		if (!current.variant) {
			zeroPose(pose);
			return;
		}
		evaluateSlot(current, target);
		target.yaw += yawShift;
		target.roll += rollShift;
		const time = current.time;
		if (blend <= 0 || time >= blend) {
			for (let i = 0; i < TRICK_CHANNELS.length; i += 1) {
				const key = TRICK_CHANNELS[i];
				if (key) pose[key] = target[key];
			}
			return;
		}
		evaluateSlot(previous, from);
		// turns unwind first, then the body comes down (a dog interrupted mid rear-up turns back before landing)
		const w = smooth(time / blend);
		const early = smooth(time / (blend * 0.6));
		const late = smooth((time - blend * 0.4) / (blend * 0.6));
		for (let i = 0; i < TRICK_CHANNELS.length; i += 1) {
			const key = TRICK_CHANNELS[i];
			if (!key) continue;
			const k = key === 'yaw' || key === 'roll' ? early : LOWERING[key] ? late : w;
			const a = from[key] + offset[key];
			pose[key] = a + (target[key] - a) * k;
		}
	}

	function step(delta: number): Readonly<TrickPose> {
		if (current.variant) {
			current.time += delta;
			previous.time += delta;
			if (current.time >= current.variant.duration) {
				current.variant = null;
				previous.variant = null;
				current.time = 0;
			}
		}
		evaluate();
		// body turn rate (for swinging props and ear / tail drag)
		spinRate = delta > 1e-5 ? wrapAngle(pose.yaw - lastYaw) / delta : 0;
		lastYaw = pose.yaw;

		// follow-through: ears hang with gravity against head tilts and flare out on turns; tail drags behind
		const drag = Math.min(1.2, Math.abs(spinRate) * 0.06);
		stepSpring(ears.flap, pose.earFlap + drag * 0.5, delta, 3.2, 0.32);
		stepSpring(ears.swing, pose.earSwing - 0.75 * (pose.headRoll + pose.roll), delta, 2.6, 0.28);
		stepSpring(ears.back, pose.earBack + drag * 0.3 - 0.4 * pose.pitch, delta, 3, 0.35);
		stepSpring(tail, pose.tailYaw - Math.max(-0.6, Math.min(0.6, spinRate * 0.05)), delta, 3.5, 0.4);
		follow.earFlap = ears.flap.x;
		follow.earSwing = ears.swing.x;
		follow.earBack = ears.back.x;
		follow.tailYaw = tail.x;
		return pose;
	}

	function applyBody(p: Readonly<TrickPose>): void {
		const dog = rig.dog.position;
		pivot.set(dog.x, p.pivotY + dog.y, p.pivotZ + dog.z);
		euler.set(p.pitch, p.yaw, p.roll, 'YXZ');
		quat.setFromEuler(euler);
		rig.trick.quaternion.copy(quat);
		turned.copy(pivot).applyQuaternion(quat);
		rig.trick.position.copy(pivot).sub(turned);
		rig.trick.position.y += p.lift;

		// floor props turn with the dog but stay on the floor
		euler.set(0, p.yaw, 0, 'YXZ');
		quat.setFromEuler(euler);
		rig.ground.quaternion.copy(quat);
		pivot.y = 0;
		turned.copy(pivot).applyQuaternion(quat);
		rig.ground.position.copy(pivot).sub(turned);

		const sy = 1 + p.squash;
		const sxz = 1 - p.squash * xzSquash;
		rig.hop.scale.x *= sxz;
		rig.hop.scale.y *= sy;
		rig.hop.scale.z *= sxz;

		rig.frontLegRoot.position.copy(restFront);
		rig.frontLegRoot.rotation.x = p.frontLeg;
		rig.frontLegRoot.scale.y = 1 - 0.45 * clamp01(p.frontFold);
		rig.rearLegRoot.position.copy(restRear);
		rig.rearLegRoot.rotation.x = p.rearLeg;
	}

	function settle(): number {
		// depth is measured in root space; the trick group sits inside the (possibly squashed) hop group
		const lift = current.variant ? solver.depth() / Math.max(0.2, rig.hop.scale.y) : 0;
		rig.trick.position.y += lift;
		rig.trick.userData.floorLift = lift;
		return lift;
	}

	return {
		perform,
		step,
		settle,
		calibrate: () => solver.calibrate(),
		follow,
		get spinRate() {
			return spinRate;
		},
		applyBody,
		variantName: (trick) => variantFor(trick).name,
	};
}

/** Named pivots in dog space as [y, z]. */
function computePivots(rig: DogRig): Record<PivotKey, [number, number]> {
	const pose = rig.pose;
	const hip = pose.hip;
	const shoulder = pose.shoulder;
	const paw = pose.frontLeg?.paw ?? pose.shoulder;
	if (pose.kind === 'curl') {
		const c = CURL_TORUS.center;
		return {
			center: [0, c[2]],
			hip: [c[1], c[2]],
			paws: [0, c[2]],
			shoulder: [0, c[2]],
			torso: [c[1], c[2]],
		};
	}
	const upright = pose.kind === 'sit' || pose.kind === 'beg';
	const centerZ = upright ? (hip[2] + paw[2]) / 2 : (hip[2] + shoulder[2]) / 2;
	return {
		center: [0, centerZ],
		hip: [hip[1], hip[2]],
		paws: [0, paw[2]],
		shoulder: [0, shoulder[2]],
		torso: [(hip[1] + shoulder[1]) / 2, (hip[2] + shoulder[2]) / 2],
	};
}
