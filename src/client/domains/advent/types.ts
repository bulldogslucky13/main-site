import type { Group } from 'three';

/** One costume per calendar day, index 0 = Dec 1. */
export const DACHSHUND_COSTUMES = [
	'candle-light', // 1  the Word, light shining in the darkness: holding a glowing candle
	'gift-box', // 2  the eternal "I AM" as the gift: sitting in an open present
	'scroll-and-bow', // 3  all Scripture is a wrapped gift pointing to Jesus: scroll tied with a big bow
	'starry-scarf', // 4  promise to Abraham: scarf covered in stars, gazing up
	'ram-horns', // 5  God provides the substitute: curly ram horns, small thicket
	'ladder-angel', // 6  Jacob's ladder: angel wings beside a little golden ladder
	'lion-mane', // 7  Lion of the tribe of Judah
	'crown', // 8  David's throne forever: crown and royal robe
	'serpent-stomper', // 9  offspring crushes the serpent: little boots on a squashed toy snake
	'lantern', // 10 a great light dawns: lantern glowing in the dark
	'swaddled-pup', // 11 to us a child is born: pup bundled in a blanket
	'jesse-sprout', // 12 shoot from the stump of Jesse: green sprout growing from a stump
	'gentle-reed', // 13 will not break a bruised reed: gently tending a bent reed
	'lamb-fleece', // 14 Lamb of God: woolly fleece
	'cross-sash', // 15 Psalm 22 and the cross: purple sash, small wooden cross, quiet pose
	'palm-branch', // 16 Psalm 118 / hosanna: waving a palm branch
	'globe-lights', // 17 light for the nations: globe wrapped in twinkling lights
	'lily-and-blue', // 18 the sign, a virgin shall conceive: blue scarf, white lily
	'immanuel-sweater', // 19 Immanuel, God with us: sweater with a big heart
	'bethlehem-traveler', // 20 born in Bethlehem: traveler's pack, "Bethlehem" signpost
	'hourglass', // 21 the fullness of time: golden hourglass
	'manger', // 22 the sign of the manger: curled up beside a manger of hay
	'shepherd', // 23 the shepherds believe: headcloth and crook
	'wise-man', // 24 the star and the Magi: turban, gift, star
	'trumpet-herald', // 25 He is coming again: gold halo and trumpet
] as const;

export type DachshundCostume = (typeof DACHSHUND_COSTUMES)[number];

export const DACHSHUND_TRICKS = [
	'bark', // mouth opens, head bobs up, little front-paw bounce
	'spin', // full turn on the spot
	'hop', // happy jump
	'head-tilt', // long curious tilt, ears swing
	'wiggle', // whole-body happy wiggle, tail going wild
	'play-bow', // front down, rear up, tail wagging
	'tail-chase', // quick circle after its own tail
	'sit-pretty', // rises up on haunches, paws tucked
] as const;

export type DachshundTrick = (typeof DACHSHUND_TRICKS)[number];

export type AdventSfx =
	| 'door-open' // wooden creak + latch as a door swings open
	| 'door-locked' // short wooden rattle
	| 'star-burst' // bright magical shimmer matching the sparkle burst
	| 'bark' // cute small-dog yip; pitch varies by day
	| 'trick' // playful boing / jingle when a trick starts
	| 'sheet-open' // soft page / chime
	| 'sheet-close';

export interface AdventAudio {
	/** False until the visitor turns sound on. Persisted by the UI, not here. */
	readonly enabled: boolean;
	/** Turn all audio on or off. Must be called from a user gesture when enabling (creates/resumes the AudioContext). */
	setEnabled(on: boolean): Promise<void>;
	/** Play a sound effect. No-op when disabled. `day` (1..25) varies pitch/character, e.g. each dog's bark. */
	play(sfx: AdventSfx, options?: { day?: number }): void;
	/** Pause or resume background music without changing `enabled` (tab hidden, reader focus). */
	setMusicPaused(paused: boolean): void;
	dispose(): void;
}

export interface DachshundInstance {
	/** Root object. Sits on y = 0, faces +Z, fits inside a 1 x 1 x 1 box centered on x/z. */
	group: Group;
	/** Call every frame. Drives idle animation (tail wag, ear flop, head tilt, breathing). */
	update(elapsedSeconds: number, deltaSeconds: number): void;
	/** Trigger a one-shot happy reaction (hop, fast wag). Safe to call repeatedly. */
	celebrate(): void;
	/**
	 * Play a one-shot trick, then blend back to idle. Safe to call mid-trick (restarts or replaces).
	 * Poses that cannot do a trick literally (swaddled, curled, in a box) play their closest cute equivalent.
	 * Returns the trick's duration in seconds.
	 */
	perform(trick: DachshundTrick): number;
	/** Dispose geometries and materials created for this instance. */
	dispose(): void;
}

export interface AdventDay {
	/** 1..25 */
	day: number;
	/** Short display title, e.g. "A Star Out of Jacob". */
	title: string;
	/** Old Testament promise in a few words. */
	theme: string;
	/** Scripture references exactly as listed in the plan. */
	references: string[];
	/** One or two original sentences inviting the reader in. */
	teaser: string;
	/** Full devotional paragraphs. Absent until the church approves republishing. */
	body?: string[];
	/** Link to this day on bible.com. */
	planUrl: string;
	costume: DachshundCostume;
}

export interface PassageResult {
	reference: string;
	/** Passage text as plain paragraphs. Absent when the ESV API is unavailable. */
	paragraphs?: string[];
	/** Link to read this passage on esv.org. */
	url: string;
}

/** Response of GET /api/advent/passage?day=N */
export interface PassageResponse {
	day: number;
	/** False when ESV_API_KEY is missing or the upstream call failed; UI then shows links only. */
	available: boolean;
	passages: PassageResult[];
	/** Required ESV copyright line; show under the passages. */
	copyright: string;
}
