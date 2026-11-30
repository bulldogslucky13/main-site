import { Box3, Vector3 } from 'three';
import type { DachshundTrick } from '~/client/domains/advent/types';
import { createRandom, lerp } from './kit';
import type { DogRig } from './body';
import { createTrickPlayer } from './tricks';
import type { TrickStyle } from './tricks';

/** Shared, mutated-in-place state handed to costume animators every frame. */
export interface AnimState {
	/** Per-instance time (elapsed + phase offset), seconds. */
	time: number;
	/** 0 at rest, eases to 1 while celebrating. */
	excitement: number;
	/** Current hop height in design units (celebrate hop plus any trick lift). */
	hop: number;
	/** Current head roll (radians), for props that want to counter it. Includes trick tilts. */
	headRoll: number;
	/** Body rotation added by the current trick (radians): nose-down pitch, roll, turn. */
	bodyPitch: number;
	bodyRoll: number;
	bodyYaw: number;
	/** Extra nose-down head pitch from the current trick, on top of the body pitch. */
	headPitch: number;
	/** Turn rate of the body (rad/s), for things that swing outward while spinning. */
	spinRate: number;
	/** Mouth action for dogs holding something in the mouth (0..1): a toot, a wave, a jiggle. */
	mouthAction: number;
	/** Trick squash (< 0) or stretch (> 0) of the whole dog. */
	stretch: number;
}

export type CostumeAnimator = (state: AnimState, delta: number) => void;

export interface AnimatorOptions {
	seed: number;
	/** Eyes closed, slow breathing, no head tilts (wakes up while celebrating). */
	sleepy: boolean;
	/** Quieter idle: slower wag, gentler tilts. */
	calm: boolean;
	/** Show the tongue while celebrating (false when the mouth holds something). */
	tongue: boolean;
	/** Pose-specific trick adjustments from the costume. */
	tricks?: TrickStyle;
}

export interface Animator {
	update(elapsed: number, delta: number): void;
	celebrate(): void;
	/** Start a one-shot trick (replacing any running one); returns its duration in seconds. */
	perform(trick: DachshundTrick): number;
	/** Name of the animation this dog plays for a trick (the trick itself or its closest equivalent). */
	trickName(trick: DachshundTrick): string;
	/** Reset breathing to its neutral (lowest-reaching) state; used when fitting the dog into its box. */
	neutralBreath(): void;
	/** Record the current pose as the one resting on the floor (tricks never dip below it). */
	calibrateFloor(): void;
}

const CELEBRATE_SECONDS = 1.05;
const HOP_HEIGHT = 0.07;
const TWO_PI = Math.PI * 2;

export function createAnimator(rig: DogRig, costumeAnimators: CostumeAnimator[], options: AnimatorOptions): Animator {
	const rand = createRandom(options.seed * 2654435761);
	const phase = rand() * 100 + Math.random() * 50;
	const speedJitter = 0.85 + rand() * 0.3;

	const state: AnimState = {
		time: 0,
		excitement: 0,
		hop: 0,
		headRoll: 0,
		bodyPitch: 0,
		bodyRoll: 0,
		bodyYaw: 0,
		headPitch: 0,
		spinRate: 0,
		mouthAction: 0,
		stretch: 0,
	};
	let excitement = 0;
	const tricks = createTrickPlayer(
		rig,
		{
			pose: rig.pose.kind,
			sleepy: options.sleepy,
			calm: options.calm,
			mouthBusy: !options.tongue,
			style: options.tricks ?? {},
		},
		options.seed,
	);
	const jawRest = rig.jaw.rotation.x;

	let celebrateLeft = 0;
	let wagPhase = rand() * TWO_PI;

	let tiltTarget = 0;
	let nextTiltAt = 1 + rand() * 4;
	let headRoll = 0;

	let nextBlinkAt = 0.5 + rand() * 3;
	let blinkStart = -10;
	let doubleBlink = false;

	const baseHeadX = 0;
	const torsoBaseY = rig.torso.position.y;
	// How far the torso (and anything worn on it) reaches below its origin; breathing swells it by this much.
	rig.root.updateWorldMatrix(true, true);
	const torsoDepth = Math.max(
		0,
		rig.torso.getWorldPosition(new Vector3()).y - new Box3().setFromObject(rig.torso, true).min.y,
	);
	const idleWagSpeed = (options.sleepy ? 2.2 : options.calm ? 5 : 8) * speedJitter;
	const idleWagAmp = options.sleepy ? 0.12 : options.calm ? 0.28 : 0.42;
	const breathRate = (options.sleepy ? 1.3 : 2.1) * speedJitter;
	const breathAmp = options.sleepy ? 0.035 : 0.018;
	const sleepyEye = 0.12;

	function update(elapsed: number, rawDelta: number): void {
		const delta = Math.min(Math.max(rawDelta, 0), 0.1);
		const t = elapsed + phase;
		state.time = t;
		const trick = tricks.step(delta);
		const follow = tricks.follow;

		// ----- celebration envelope -----
		const celebrating = celebrateLeft > 0;
		const progress = celebrating ? 1 - celebrateLeft / CELEBRATE_SECONDS : 1;
		celebrateLeft = Math.max(0, celebrateLeft - delta);
		const targetExcitement = celebrating ? 1 : 0;
		excitement += (targetExcitement - excitement) * (1 - Math.exp(-delta * (celebrating ? 14 : 3)));
		const ex = excitement;

		// two happy hops
		const hop = celebrating ? Math.abs(Math.sin(progress * TWO_PI)) * HOP_HEIGHT * (1 - progress * 0.35) : 0;
		rig.hop.position.y = hop;
		const stretch = celebrating ? Math.sin(progress * TWO_PI * 2) * 0.035 : 0;
		rig.hop.scale.set(1 - stretch * 0.5, 1 + stretch, 1 - stretch * 0.5);
		tricks.applyBody(trick);

		// ----- tail wag -----
		const wagEx = Math.max(ex, trick.wag);
		wagPhase += delta * lerp(idleWagSpeed, 26, wagEx);
		if (wagPhase > TWO_PI * 1000) wagPhase -= TWO_PI * 1000;
		const wagAmp = lerp(idleWagAmp, 0.75, wagEx);
		const wag = Math.sin(wagPhase) * wagAmp;
		rig.tail.rotation.y = rig.tailYaw + wag + follow.tailYaw;
		rig.tail.rotation.x = trick.tailLift;
		rig.tailMid.rotation.z = Math.sin(wagPhase - 0.9) * wagAmp * 0.6;

		// ----- breathing -----
		const breath = 1 + Math.sin(t * breathRate) * breathAmp + ex * Math.sin(t * 18) * 0.015;
		rig.torso.scale.x = breath;
		rig.torso.scale.y = breath;
		// shift by the swell so the underside stays on (never in) the floor; the 10% margin covers tilted torsos
		const swell = breath - 1;
		rig.torso.position.y = torsoBaseY + swell * torsoDepth * (swell > 0 ? 1.1 : 0.9);

		// ----- ears -----
		const earBounce = Math.sin(t * 2.3) * (options.sleepy ? 0.02 : 0.06) + hop * 5 + ex * Math.sin(t * 17) * 0.12;
		rig.earL.rotation.z = rig.earSplay + earBounce + follow.earFlap + follow.earSwing;
		rig.earR.rotation.z = -rig.earSplay - earBounce - follow.earFlap + follow.earSwing;
		rig.earL.rotation.x = 0.05 + Math.sin(t * 1.7 + 0.4) * 0.05 + follow.earBack;
		rig.earR.rotation.x = 0.05 + Math.sin(t * 1.7 + 1.1) * 0.05 + follow.earBack;

		// ----- head tilt / look around -----
		if (!options.sleepy && t >= nextTiltAt) {
			if (tiltTarget === 0) {
				const size = options.calm ? 0.12 + rand() * 0.1 : 0.18 + rand() * 0.14;
				tiltTarget = rand() < 0.5 ? -size : size;
				nextTiltAt = t + 1.1 + rand() * 1.2;
			} else {
				tiltTarget = 0;
				nextTiltAt = t + 2.5 + rand() * 4;
			}
		}
		const rollTarget = tiltTarget * (1 - ex) + (celebrating ? Math.sin(t * 9) * 0.12 : 0);
		headRoll += (rollTarget - headRoll) * (1 - Math.exp(-delta * 6));
		state.headRoll = headRoll + trick.headRoll;
		rig.head.rotation.z = headRoll + trick.headRoll;
		const lookAmp = options.sleepy ? 0.02 : 0.09;
		rig.head.rotation.y = Math.sin(t * 0.45) * lookAmp + trick.headYaw;
		rig.head.rotation.x =
			baseHeadX +
			Math.sin(t * 0.9) * (options.sleepy ? 0.015 : 0.03) -
			ex * 0.12 +
			Math.sin(t * 1.3) * 0.01 +
			trick.headPitch;
		rig.jaw.rotation.x = jawRest + Math.max(0, trick.jaw);
		const mouthOpen = trick.jaw > 0.06;
		for (let i = 0; i < rig.mouthParts.length; i += 1) {
			const part = rig.mouthParts[i];
			if (part) part.visible = mouthOpen;
		}

		// ----- blink -----
		let eyeOpen = 1;
		if (options.sleepy) {
			eyeOpen = lerp(sleepyEye, 1, Math.min(1, Math.max(ex * 1.5, trick.wake)));
		} else {
			if (t >= nextBlinkAt) {
				blinkStart = t;
				doubleBlink = rand() < 0.25;
				nextBlinkAt = t + 2 + rand() * 3.5;
			}
			const since = t - blinkStart;
			const blinkLength = 0.16;
			if (since < blinkLength) eyeOpen = blinkCurve(since / blinkLength);
			else if (doubleBlink && since > 0.24 && since < 0.24 + blinkLength)
				eyeOpen = blinkCurve((since - 0.24) / blinkLength);
		}
		eyeOpen *= 1 - 0.8 * Math.min(1, trick.squint);
		for (let i = 0; i < rig.eyes.length; i += 1) {
			const eye = rig.eyes[i];
			if (eye) eye.scale.y = eyeOpen;
		}
		const shineVisible = eyeOpen > 0.4;
		for (let i = 0; i < rig.eyeShines.length; i += 1) {
			const shine = rig.eyeShines[i];
			if (shine) shine.visible = shineVisible;
		}

		rig.tongue.visible = options.tongue && (ex > 0.35 || trick.tongue > 0.5);

		// ----- shared state for costume animators -----
		state.excitement = Math.max(ex, trick.energy * 0.7);
		state.hop = hop + trick.lift;
		state.bodyPitch = trick.pitch;
		state.bodyRoll = trick.roll;
		state.bodyYaw = trick.yaw;
		state.headPitch = trick.headPitch;
		state.spinRate = tricks.spinRate;
		state.mouthAction = trick.mouth;
		state.stretch = trick.squash;
		for (let i = 0; i < costumeAnimators.length; i += 1) {
			const animate = costumeAnimators[i];
			if (animate) animate(state, delta);
		}
		tricks.settle();
	}

	function celebrate(): void {
		celebrateLeft = CELEBRATE_SECONDS;
	}

	function neutralBreath(): void {
		rig.torso.scale.x = 1;
		rig.torso.scale.y = 1;
		rig.torso.position.y = torsoBaseY;
	}

	return {
		update,
		celebrate,
		perform: (trick) => tricks.perform(trick),
		trickName: (trick) => tricks.variantName(trick),
		neutralBreath,
		calibrateFloor: () => tricks.calibrate(),
	};
}

function blinkCurve(x: number): number {
	// 1 -> 0.08 -> 1
	return 0.08 + 0.92 * Math.abs(Math.cos(x * Math.PI));
}
