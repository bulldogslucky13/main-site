import { Box3, Vector3 } from 'three';
import { createRandom, lerp } from './kit';
import type { DogRig } from './body';

/** Shared, mutated-in-place state handed to costume animators every frame. */
export interface AnimState {
	/** Per-instance time (elapsed + phase offset), seconds. */
	time: number;
	/** 0 at rest, eases to 1 while celebrating. */
	excitement: number;
	/** Current hop height in design units. */
	hop: number;
	/** Current head roll (radians), for props that want to counter it. */
	headRoll: number;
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
}

export interface Animator {
	update(elapsed: number, delta: number): void;
	celebrate(): void;
	/** Reset breathing to its neutral (lowest-reaching) state; used when fitting the dog into its box. */
	neutralBreath(): void;
}

const CELEBRATE_SECONDS = 1.05;
const HOP_HEIGHT = 0.07;
const TWO_PI = Math.PI * 2;

export function createAnimator(rig: DogRig, costumeAnimators: CostumeAnimator[], options: AnimatorOptions): Animator {
	const rand = createRandom(options.seed * 2654435761);
	const phase = rand() * 100 + Math.random() * 50;
	const speedJitter = 0.85 + rand() * 0.3;

	const state: AnimState = { time: 0, excitement: 0, hop: 0, headRoll: 0 };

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

		// ----- celebration envelope -----
		const celebrating = celebrateLeft > 0;
		const progress = celebrating ? 1 - celebrateLeft / CELEBRATE_SECONDS : 1;
		celebrateLeft = Math.max(0, celebrateLeft - delta);
		const targetExcitement = celebrating ? 1 : 0;
		state.excitement += (targetExcitement - state.excitement) * (1 - Math.exp(-delta * (celebrating ? 14 : 3)));
		const ex = state.excitement;

		// two happy hops
		const hop = celebrating ? Math.abs(Math.sin(progress * TWO_PI)) * HOP_HEIGHT * (1 - progress * 0.35) : 0;
		state.hop = hop;
		rig.hop.position.y = hop;
		const stretch = celebrating ? Math.sin(progress * TWO_PI * 2) * 0.035 : 0;
		rig.hop.scale.set(1 - stretch * 0.5, 1 + stretch, 1 - stretch * 0.5);

		// ----- tail wag -----
		wagPhase += delta * lerp(idleWagSpeed, 26, ex);
		if (wagPhase > TWO_PI * 1000) wagPhase -= TWO_PI * 1000;
		const wagAmp = lerp(idleWagAmp, 0.75, ex);
		const wag = Math.sin(wagPhase) * wagAmp;
		rig.tail.rotation.y = rig.tailYaw + wag;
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
		rig.earL.rotation.z = rig.earSplay + earBounce;
		rig.earR.rotation.z = -rig.earSplay - earBounce;
		rig.earL.rotation.x = 0.05 + Math.sin(t * 1.7 + 0.4) * 0.05;
		rig.earR.rotation.x = 0.05 + Math.sin(t * 1.7 + 1.1) * 0.05;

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
		state.headRoll = headRoll;
		rig.head.rotation.z = headRoll;
		const lookAmp = options.sleepy ? 0.02 : 0.09;
		rig.head.rotation.y = Math.sin(t * 0.45) * lookAmp;
		rig.head.rotation.x =
			baseHeadX + Math.sin(t * 0.9) * (options.sleepy ? 0.015 : 0.03) - ex * 0.12 + Math.sin(t * 1.3) * 0.01;

		// ----- blink -----
		let eyeOpen = 1;
		if (options.sleepy) {
			eyeOpen = lerp(sleepyEye, 1, Math.min(1, ex * 1.5));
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
		for (let i = 0; i < rig.eyes.length; i += 1) {
			const eye = rig.eyes[i];
			if (eye) eye.scale.y = eyeOpen;
		}
		const shineVisible = eyeOpen > 0.4;
		for (let i = 0; i < rig.eyeShines.length; i += 1) {
			const shine = rig.eyeShines[i];
			if (shine) shine.visible = shineVisible;
		}

		rig.tongue.visible = options.tongue && ex > 0.35;

		for (let i = 0; i < costumeAnimators.length; i += 1) {
			const animate = costumeAnimators[i];
			if (animate) animate(state, delta);
		}
	}

	function celebrate(): void {
		celebrateLeft = CELEBRATE_SECONDS;
	}

	function neutralBreath(): void {
		rig.torso.scale.x = 1;
		rig.torso.scale.y = 1;
		rig.torso.position.y = torsoBaseY;
	}

	return { update, celebrate, neutralBreath };
}

function blinkCurve(x: number): number {
	// 1 -> 0.08 -> 1
	return 0.08 + 0.92 * Math.abs(Math.cos(x * Math.PI));
}
