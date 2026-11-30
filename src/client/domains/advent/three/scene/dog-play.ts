import { Vector3 } from 'three';
import type { DogManager } from '~/client/domains/advent/three/scene/dogs';
import type { PuffKind, PuffSystem } from '~/client/domains/advent/three/scene/puffs';
import { seeded } from '~/client/domains/advent/three/scene/textures';
import { DACHSHUND_TRICKS } from '~/client/domains/advent/types';
import type { AdventSfx, DachshundTrick } from '~/client/domains/advent/types';

/** Every Nth tap (and the first) is a bark; the taps between work through the pup's own trick bank. */
const BARK_EVERY = 4;
/** A new action may cut the current one short only after it has had this long to read. */
const INTERRUPT_AFTER = 0.6;
/** Taps closer together than this keep a streak going. */
const STREAK_GAP = 0.75;
const STREAK_TAPS = 6;
const STREAK_COOLDOWN = 3;
/** First unprompted trick comes a little after the pup arrives; later ones are rarer. */
const IDLE_FIRST = 5.5;
const IDLE_MIN = 8;
const IDLE_SPREAD = 6;
const IDLE_TRICKS: readonly DachshundTrick[] = ['head-tilt', 'wiggle', 'sit-pretty', 'head-tilt'];
const BARK_PUFFS: readonly PuffKind[] = ['woof', 'arf', 'woof', 'yip'];
const TRICK_PUFFS: readonly PuffKind[] = ['heart', 'paw', 'heart', 'star'];

const PLAY_TRICKS: readonly DachshundTrick[] = DACHSHUND_TRICKS.filter((trick) => trick !== 'bark');

/**
 * Each day's pup gets its own deterministic order of tricks: neighbouring days start on different tricks
 * (3 is coprime with the 7 tricks) and the rest are shuffled with a day-seeded generator.
 */
export function trickBankForDay(day: number): DachshundTrick[] {
	const first = PLAY_TRICKS[(day * 3) % PLAY_TRICKS.length] ?? 'wiggle';
	const rest = PLAY_TRICKS.filter((trick) => trick !== first);
	const rand = seeded(day * 131 + 17);
	for (let i = rest.length - 1; i > 0; i -= 1) {
		const j = Math.floor(rand() * (i + 1));
		const a = rest[i];
		const b = rest[j];
		if (a !== undefined && b !== undefined) {
			rest[i] = b;
			rest[j] = a;
		}
	}
	return [first, ...rest];
}

interface DayPlay {
	taps: number;
	cursor: number;
	bank: DachshundTrick[];
}

export interface DogPlayEvents {
	onSfx(sfx: AdventSfx, day: number): void;
	/** A streak reward: fire the small sparkle burst at this point (only called when motion is allowed). */
	onStreakBurst(origin: Vector3): void;
}

export interface DogPlay {
	/** The visitor tapped (or pressed the button for) the focused pup. Returns the action it will do. */
	pet(day: number, motion: boolean): DachshundTrick | null;
	/** The visitor is turning the pup: counts as attention, so no unprompted tricks for a while. */
	touch(): void;
	setFocus(day: number | null): void;
	update(delta: number, motion: boolean): void;
}

export function createDogPlay(dogs: DogManager, puffs: PuffSystem, events: DogPlayEvents): DogPlay {
	const days = new Map<number, DayPlay>();
	const origin = new Vector3();
	let now = 0;
	let focusDay: number | null = null;
	let activeStart = -Infinity;
	let activeEnd = -Infinity;
	let queued: DachshundTrick | null = null;
	let lastTap = -Infinity;
	let streak = 0;
	let streakReadyAt = 0;
	let idleAt = Infinity;
	let idleCount = 0;
	let puffCount = 0;

	const playFor = (day: number): DayPlay => {
		let play = days.get(day);
		if (!play) {
			play = { taps: 0, cursor: 0, bank: trickBankForDay(day) };
			days.set(day, play);
		}
		return play;
	};

	const scheduleIdle = (first = false) => {
		idleCount += 1;
		// Deterministic but irregular spacing so it never feels like a metronome.
		const jitter = ((idleCount * 0.618034) % 1) * IDLE_SPREAD;
		idleAt = now + (first ? IDLE_FIRST : IDLE_MIN + jitter);
	};

	const start = (day: number, trick: DachshundTrick, silent = false) => {
		const duration = dogs.perform(day, trick);
		if (duration <= 0) {
			return;
		}
		activeStart = now;
		activeEnd = now + duration;
		if (!silent) {
			events.onSfx(trick === 'bark' ? 'bark' : 'trick', day);
		}
	};

	const spawnPuff = (day: number, kind: PuffKind, motion: boolean, spread = 1) => {
		if (!dogs.topOf(day, origin)) {
			return;
		}
		puffCount += 1;
		// Alternate sides so a quick run of taps fans out instead of stacking.
		const drift = (puffCount % 2 === 0 ? 1 : -1) * (0.4 + ((puffCount * 0.37) % 0.6)) * spread;
		origin.x += drift * 0.06;
		puffs.spawn(kind, origin, drift, motion);
	};

	return {
		pet(day, motion) {
			if (!dogs.has(day)) {
				return null;
			}
			const play = playFor(day);
			let action: DachshundTrick;
			if (play.taps % BARK_EVERY === 0) {
				action = 'bark';
			} else {
				action = play.bank[play.cursor % play.bank.length] ?? 'wiggle';
				play.cursor += 1;
			}
			play.taps += 1;

			// Instant feedback on every tap, even when the trick itself has to wait its turn.
			const kinds = action === 'bark' ? BARK_PUFFS : TRICK_PUFFS;
			spawnPuff(day, kinds[play.taps % kinds.length] ?? 'heart', motion);

			streak = now - lastTap < STREAK_GAP ? streak + 1 : 1;
			lastTap = now;
			if (streak >= STREAK_TAPS && now >= streakReadyAt) {
				streak = 0;
				streakReadyAt = now + STREAK_COOLDOWN;
				dogs.cheer(day);
				spawnPuff(day, 'heart', motion, 1.6);
				spawnPuff(day, 'heart', motion, 1.6);
				spawnPuff(day, 'star', motion, 1.2);
				if (motion && dogs.topOf(day, origin)) {
					events.onStreakBurst(origin);
				}
				events.onSfx('star-burst', day);
			}

			const busy = now < activeEnd;
			if (busy && now - activeStart < INTERRUPT_AFTER) {
				// Too soon to cut the current move off: remember only the latest request, but never drop a bark.
				queued = queued === 'bark' ? queued : action;
			} else {
				queued = null;
				start(day, action);
			}
			scheduleIdle();
			return action;
		},
		touch() {
			scheduleIdle();
		},
		setFocus(day) {
			if (day === focusDay) {
				return;
			}
			focusDay = day;
			queued = null;
			activeStart = -Infinity;
			activeEnd = -Infinity;
			streak = 0;
			if (day === null) {
				idleAt = Infinity;
			} else {
				scheduleIdle(true);
			}
		},
		update(delta, motion) {
			now += delta;
			if (focusDay === null) {
				return;
			}
			if (queued !== null && (now >= activeEnd || now - activeStart >= INTERRUPT_AFTER)) {
				const trick = queued;
				queued = null;
				start(focusDay, trick);
			}
			if (now >= idleAt && now >= activeEnd) {
				if (motion && dogs.has(focusDay)) {
					// A quiet, unprompted little move so the pup feels alive (and invites a tap).
					start(focusDay, IDLE_TRICKS[idleCount % IDLE_TRICKS.length] ?? 'head-tilt', true);
				}
				scheduleIdle();
			}
		},
	};
}
