import type { Arrangement, MusicEvent } from './arrangement';
import type { Partial } from './synth';
import { midiToHz, panner, playPartials } from './synth';
import type { VoicePool } from './voices';

/** How far ahead notes are handed to the audio clock, and how often the scheduler wakes. */
export const LOOKAHEAD = 0.3;
export const TICK_MS = 50;
/** Pause between one carol and the next, after the final chord has mostly rung out. */
const REST_BETWEEN = 1.8;
/** The final chord is allowed this long to ring before the rest starts, however long its written value. */
const FINAL_RING = 2.5;
/** Notes that are this late (tab throttled, laptop asleep) are skipped instead of played in a clump. */
const LATE = 0.06;

/** Music box / celesta: a pure fundamental, a faint detuned twin for shimmer and a quick metallic tine. */
const MUSIC_BOX: readonly Partial[] = [
	{ ratio: 1, gain: 1, decay: 1 },
	{ ratio: 1, gain: 0.35, decay: 0.8, detune: 4 },
	{ ratio: 2, gain: 0.2, decay: 0.45 },
	{ ratio: 3.96, gain: 0.06, decay: 0.14 },
	{ ratio: 5.43, gain: 0.025, decay: 0.05 },
];

/** Soft bell for the broken chords. */
const CELESTA: readonly Partial[] = [
	{ ratio: 1, gain: 1, decay: 1 },
	{ ratio: 2, gain: 0.16, decay: 0.4 },
	{ ratio: 4, gain: 0.04, decay: 0.15 },
];

/** Warm low bell for the bass: fundamental plus octave so small speakers still hear it. */
const BASS: readonly Partial[] = [
	{ ratio: 1, gain: 1, decay: 1 },
	{ ratio: 2, gain: 0.45, decay: 0.6 },
	{ ratio: 3, gain: 0.08, decay: 0.3 },
];

function decayFor(hz: number, base: number): number {
	return Math.min(2.6, Math.max(0.4, base * Math.sqrt(440 / hz)));
}

export function playMusicEvent(
	ctx: BaseAudioContext,
	pool: VoicePool,
	event: MusicEvent,
	at: number,
	beatSeconds: number,
): void {
	const voice = pool.begin(at, event.part);
	const hz = midiToHz(event.midi);
	if (event.part === 'melody') {
		const pan = panner(ctx, voice, 0.08, at);
		pan.connect(voice.out);
		playPartials(ctx, voice, pan, at, hz, 0.2 * event.velocity, decayFor(hz, 1.9), MUSIC_BOX, 0.003);
	} else if (event.part === 'arp') {
		const pan = panner(ctx, voice, -0.3 + (event.midi % 7) * 0.08, at);
		pan.connect(voice.out);
		playPartials(ctx, voice, pan, at, hz, 0.1 * event.velocity, decayFor(hz, 1.3), CELESTA, 0.005);
	} else {
		const ring = Math.min(3, Math.max(0.8, event.beats * beatSeconds * 1.3));
		playPartials(ctx, voice, voice.out, at, hz, 0.2 * event.velocity, ring, BASS, 0.012);
	}
}

export interface MusicSequencer {
	/** Schedule anything due within the look-ahead window. Call from a timer. */
	tick(): void;
	/** Begin playing at `at` (context time) from the start of `phrase` of the current carol. */
	startAt(at: number, phrase: number): void;
	/** Phrase that is sounding now (for resuming later). */
	currentPhrase(): number;
	nextCarol(at: number): void;
	readonly current: Arrangement | null;
}

export function createMusicSequencer(
	ctx: BaseAudioContext,
	pool: VoicePool,
	carols: readonly Arrangement[],
	firstIndex: number,
	random: () => number,
): MusicSequencer {
	let index = carols.length > 0 ? ((firstIndex % carols.length) + carols.length) % carols.length : 0;
	let origin = 0;
	let cursor = 0;
	let running = false;

	const current = () => carols[index] ?? null;

	const seek = (arrangement: Arrangement, at: number, phrase: number) => {
		const fromBeat = arrangement.parsed.phraseStarts[phrase] ?? 0;
		origin = at - arrangement.beatToSeconds(fromBeat);
		cursor = arrangement.events.findIndex((event) => event.beat >= fromBeat - 1e-6);
		if (cursor < 0) {
			cursor = arrangement.events.length;
		}
	};

	return {
		get current() {
			return current();
		},
		startAt(at, phrase) {
			const arrangement = current();
			if (!arrangement) {
				return;
			}
			seek(arrangement, at, phrase);
			running = true;
		},
		nextCarol(at) {
			if (carols.length === 0) {
				return;
			}
			index = (index + 1) % carols.length;
			const arrangement = current();
			if (arrangement) {
				seek(arrangement, at, 0);
				running = true;
			}
		},
		currentPhrase() {
			const arrangement = current();
			if (!arrangement || !running) {
				return 0;
			}
			const now = ctx.currentTime;
			let phrase = 0;
			arrangement.parsed.phraseStarts.forEach((beat, i) => {
				if (origin + arrangement.beatToSeconds(beat) <= now) {
					phrase = i;
				}
			});
			return phrase;
		},
		tick() {
			if (!running) {
				return;
			}
			const now = ctx.currentTime;
			const horizon = now + LOOKAHEAD;
			// Bounded loop: at most a carol change plus one window of notes per tick.
			for (let guard = 0; guard < 400; guard += 1) {
				const arrangement = current();
				if (!arrangement) {
					return;
				}
				const event = arrangement.events[cursor];
				if (!event) {
					const lastBeat = arrangement.events[arrangement.events.length - 1]?.beat ?? 0;
					const end = Math.min(
						origin + arrangement.beatToSeconds(arrangement.parsed.totalBeats),
						origin + arrangement.beatToSeconds(lastBeat) + FINAL_RING,
					);
					const nextStart = Math.max(end + REST_BETWEEN, now + 0.05);
					if (nextStart > horizon) {
						return;
					}
					index = (index + 1) % carols.length;
					const next = current();
					if (!next) {
						return;
					}
					seek(next, nextStart, 0);
					continue;
				}
				const at = origin + arrangement.beatToSeconds(event.beat);
				if (at > horizon) {
					return;
				}
				cursor += 1;
				if (at < now - LATE) {
					continue;
				}
				const beatSeconds = arrangement.beatToSeconds(event.beat + 1) - arrangement.beatToSeconds(event.beat);
				const humanize = event.part === 'melody' ? (random() - 0.5) * 0.012 : (random() - 0.5) * 0.006;
				const velocity = event.velocity * (0.94 + random() * 0.08);
				playMusicEvent(ctx, pool, { ...event, velocity }, Math.max(now, at + humanize), beatSeconds);
			}
		},
	};
}
