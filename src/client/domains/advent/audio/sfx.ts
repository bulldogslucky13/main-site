import type { AdventSfx } from '~/client/domains/advent/types';
import type { Partial } from './synth';
import {
	SILENT,
	filter,
	midiToHz,
	noiseSource,
	panner,
	playPartials,
	pluckEnvelope,
	seededRandom,
} from './synth';
import type { Voice } from './voices';

export interface SfxKit {
	ctx: BaseAudioContext;
	voice: Voice;
	noise: AudioBuffer;
	/** Pitch class (0..11) of the key the music is in, so chimes agree with it. */
	tonicPc: number;
	random: () => number;
}

type SfxFn = (kit: SfxKit, t: number, day: number | undefined) => void;

const PENTATONIC = [0, 2, 4, 7, 9];

const BELL: readonly Partial[] = [
	{ ratio: 1, gain: 1, decay: 1 },
	{ ratio: 2, gain: 0.32, decay: 0.5 },
	{ ratio: 3.01, gain: 0.12, decay: 0.3 },
	{ ratio: 4.18, gain: 0.06, decay: 0.16 },
];

const TWINKLE: readonly Partial[] = [
	{ ratio: 1, gain: 1, decay: 1 },
	{ ratio: 2.76, gain: 0.18, decay: 0.35 },
];

const JINGLE: readonly Partial[] = [
	{ ratio: 1, gain: 1, decay: 1 },
	{ ratio: 1.58, gain: 0.6, decay: 0.7 },
	{ ratio: 2.31, gain: 0.35, decay: 0.45 },
];

function vary(random: () => number, value: number, amount: number): number {
	return value * (1 + (random() * 2 - 1) * amount);
}

/** MIDI note of the key's tonic in the octave starting at `low`. */
function tonicNear(tonicPc: number, low: number): number {
	return low + ((tonicPc - (low % 12) + 12) % 12);
}

/** Short filtered noise burst. */
function noiseHit(
	kit: SfxKit,
	t: number,
	type: BiquadFilterType,
	frequency: number,
	q: number,
	peak: number,
	decay: number,
	destination: AudioNode,
): void {
	const { ctx, voice } = kit;
	const band = filter(ctx, voice, type, frequency, q, t);
	const amp = voice.keep(ctx.createGain());
	const end = pluckEnvelope(amp.gain, t, peak, 0.002, decay);
	noiseSource(ctx, voice, kit.noise, t, end + 0.01).connect(band);
	band.connect(amp);
	amp.connect(destination);
}

/** Sine "knock" whose pitch drops quickly, like a small wooden body resonating. */
function knock(kit: SfxKit, t: number, from: number, to: number, peak: number, decay: number, dest: AudioNode): void {
	const { ctx, voice } = kit;
	const osc = ctx.createOscillator();
	osc.type = 'sine';
	osc.frequency.setValueAtTime(from, t);
	osc.frequency.exponentialRampToValueAtTime(to, t + decay * 0.8);
	const amp = voice.keep(ctx.createGain());
	const end = pluckEnvelope(amp.gain, t, peak, 0.002, decay);
	osc.connect(amp);
	amp.connect(dest);
	voice.run(osc, t, end + 0.01);
}

/** Wooden creak (stick-slip friction through two body resonances) into a soft latch click. */
const doorOpen: SfxFn = (kit, t) => {
	const { ctx, voice, random } = kit;
	const out = voice.out;
	const length = vary(random, 0.42, 0.12);
	const slipLow = vary(random, 46, 0.15);
	const slipHigh = vary(random, 92, 0.15);

	const friction = ctx.createOscillator();
	friction.type = 'sawtooth';
	friction.frequency.setValueAtTime(slipLow, t);
	friction.frequency.linearRampToValueAtTime(slipHigh, t + length * 0.45);
	friction.frequency.linearRampToValueAtTime(vary(random, 64, 0.15), t + length);

	// Irregular wobble in the stick-slip rate, so it creaks rather than buzzes.
	const wobble = ctx.createOscillator();
	wobble.type = 'triangle';
	wobble.frequency.setValueAtTime(vary(random, 11, 0.3), t);
	const wobbleDepth = voice.keep(ctx.createGain());
	wobbleDepth.gain.setValueAtTime(vary(random, 16, 0.25), t);
	wobble.connect(wobbleDepth);
	wobbleDepth.connect(friction.frequency);

	const bodyLow = filter(ctx, voice, 'bandpass', vary(random, 640, 0.15), 7, t);
	bodyLow.frequency.linearRampToValueAtTime(vary(random, 760, 0.1), t + length);
	const bodyHigh = filter(ctx, voice, 'bandpass', vary(random, 1500, 0.15), 9, t);
	const lowMix = voice.keep(ctx.createGain());
	lowMix.gain.setValueAtTime(0.9, t);
	const highMix = voice.keep(ctx.createGain());
	highMix.gain.setValueAtTime(0.45, t);

	const creakAmp = voice.keep(ctx.createGain());
	creakAmp.gain.setValueAtTime(0, t);
	creakAmp.gain.linearRampToValueAtTime(0.5, t + 0.05);
	creakAmp.gain.linearRampToValueAtTime(0.38, t + length * 0.7);
	creakAmp.gain.exponentialRampToValueAtTime(SILENT, t + length);
	creakAmp.gain.setValueAtTime(0, t + length + 0.001);

	friction.connect(bodyLow);
	friction.connect(bodyHigh);
	bodyLow.connect(lowMix);
	bodyHigh.connect(highMix);
	lowMix.connect(creakAmp);
	highMix.connect(creakAmp);
	creakAmp.connect(out);
	voice.run(friction, t, t + length + 0.02);
	voice.run(wobble, t, t + length + 0.02);

	// A breath of wood-on-wood rub under the creak.
	const rub = filter(ctx, voice, 'bandpass', 900, 0.8, t);
	const rubAmp = voice.keep(ctx.createGain());
	rubAmp.gain.setValueAtTime(0, t);
	rubAmp.gain.linearRampToValueAtTime(0.05, t + length * 0.4);
	rubAmp.gain.exponentialRampToValueAtTime(SILENT, t + length);
	rubAmp.gain.setValueAtTime(0, t + length + 0.001);
	noiseSource(ctx, voice, kit.noise, t, t + length + 0.02).connect(rub);
	rub.connect(rubAmp);
	rubAmp.connect(out);

	// Latch click as the door reaches its stop: a bright tick, a tiny metal tock and a soft wooden thump.
	const click = t + length - 0.02;
	noiseHit(kit, click, 'bandpass', vary(random, 3200, 0.15), 3, 0.45, 0.03, out);
	knock(kit, click, vary(random, 1750, 0.08), 1250, 0.16, 0.04, out);
	knock(kit, click + 0.006, vary(random, 185, 0.1), 120, 0.3, 0.09, out);
};

/** Two quick pairs of wooden taps: a locked door being tried. */
const doorLocked: SfxFn = (kit, t) => {
	const { random } = kit;
	const out = kit.voice.out;
	const taps: [number, number][] = [
		[0, 0.55],
		[vary(random, 0.032, 0.15), 0.36],
		[vary(random, 0.16, 0.1), 0.42],
		[vary(random, 0.19, 0.08), 0.28],
	];
	for (const [offset, gain] of taps) {
		const at = t + offset;
		noiseHit(kit, at, 'bandpass', vary(random, 1050, 0.15), 5, gain * 0.8, 0.05, out);
		noiseHit(kit, at, 'bandpass', vary(random, 2600, 0.1), 4, gain * 0.25, 0.02, out);
		knock(kit, at, vary(random, 240, 0.1), 165, gain * 0.55, 0.07, out);
	}
};

/** The magic moment: a rising glissando of bells, a soft "ta-da" chord and a long twinkling tail. */
const starBurst: SfxFn = (kit, t) => {
	const { ctx, voice, random } = kit;
	const out = voice.out;
	const top = tonicNear(kit.tonicPc, 79); // G5..F#6
	const start = top - 12;

	// Glissando up two octaves of the major pentatonic.
	const count = 9 + Math.floor(random() * 3);
	const step = vary(random, 0.037, 0.12);
	const firstDegree = Math.floor(random() * 2);
	for (let i = 0; i < count; i += 1) {
		const degree = firstDegree + i;
		const octave = Math.floor(degree / PENTATONIC.length);
		const midi = start + 12 * octave + (PENTATONIC[degree % PENTATONIC.length] ?? 0);
		const at = t + i * step + (random() - 0.5) * 0.006;
		const pan = panner(ctx, voice, -0.6 + (1.2 * i) / Math.max(1, count - 1), at);
		pan.connect(out);
		playPartials(ctx, voice, pan, at, midiToHz(midi), 0.08 + (0.07 * i) / count, vary(random, 0.75, 0.15), BELL);
	}

	// "Ta-da": the tonic chord high and soft, as the gliss lands.
	const land = t + count * step;
	[top, top + 4, top + 7, top + 12].forEach((midi, i) => {
		const pan = panner(ctx, voice, (i - 1.5) * 0.25, land);
		pan.connect(out);
		playPartials(ctx, voice, pan, land + i * 0.012, midiToHz(midi), 0.08, 1.4, BELL);
	});

	// A warm glow underneath so it feels magical rather than only bright.
	[top - 24, top - 17].forEach((midi) => {
		const osc = ctx.createOscillator();
		osc.type = 'sine';
		osc.frequency.setValueAtTime(midiToHz(midi), t);
		const amp = voice.keep(ctx.createGain());
		amp.gain.setValueAtTime(0, t);
		amp.gain.linearRampToValueAtTime(0.06, t + 0.25);
		amp.gain.exponentialRampToValueAtTime(SILENT, t + 1.5);
		amp.gain.setValueAtTime(0, t + 1.501);
		osc.connect(amp);
		amp.connect(out);
		voice.run(osc, t, t + 1.52);
	});

	// Shimmer tail: twinkles thinning out over the sparkle's lifetime (about 1.8 s).
	const twinkles = 16 + Math.floor(random() * 5);
	for (let i = 0; i < twinkles; i += 1) {
		const at = t + 0.22 + 1.35 * random() ** 1.6;
		const degree = Math.floor(random() * 10);
		const midi = top + 12 * Math.floor(degree / 5) + (PENTATONIC[degree % 5] ?? 0);
		const pan = panner(ctx, voice, random() * 1.6 - 0.8, at);
		pan.connect(out);
		const level = vary(random, 0.045, 0.4);
		playPartials(ctx, voice, pan, at, midiToHz(midi), level, vary(random, 0.28, 0.3), TWINKLE, 0.002);
	}

	// Airy whoosh rising with the gliss.
	const air = filter(ctx, voice, 'bandpass', 2000, 0.9, t);
	air.frequency.exponentialRampToValueAtTime(7500, t + 0.6);
	const airAmp = voice.keep(ctx.createGain());
	airAmp.gain.setValueAtTime(0, t);
	airAmp.gain.linearRampToValueAtTime(0.07, t + 0.25);
	airAmp.gain.exponentialRampToValueAtTime(SILENT, t + 0.95);
	airAmp.gain.setValueAtTime(0, t + 0.951);
	noiseSource(ctx, voice, kit.noise, t, t + 0.97).connect(air);
	air.connect(airAmp);
	airAmp.connect(out);
};

export interface BarkVoice {
	pitch: number;
	formant: number;
	length: number;
	gap: number;
	secondPitch: number;
	secondLength: number;
	brightness: number;
}

/** Each day's dog has its own voice: higher puppies, lower grown-ups, all small dogs. Deterministic per day. */
export function barkVoiceForDay(day: number | undefined): BarkVoice {
	const d = Number.isFinite(day) ? Math.min(25, Math.max(1, Math.round(day as number))) : 13;
	const rng = seededRandom(d * 9973 + 17);
	const height = rng();
	return {
		pitch: 430 + height * 390,
		formant: 0.86 + height * 0.28 + (rng() - 0.5) * 0.08,
		length: 0.135 - height * 0.045 + (rng() - 0.5) * 0.01,
		gap: 0.05 + rng() * 0.07,
		secondPitch: 0.94 + rng() * 0.1,
		secondLength: 0.85 + rng() * 0.15,
		brightness: 2600 + height * 1400,
	};
}

function yip(
	kit: SfxKit,
	at: number,
	pitch: number,
	length: number,
	formant: number,
	brightness: number,
	gain: number,
): void {
	const { ctx, voice } = kit;
	const out = voice.out;
	const end = at + length;

	// Voiced part: a quick up-then-down pitch contour.
	const glottis = ctx.createOscillator();
	glottis.type = 'sawtooth';
	glottis.frequency.setValueAtTime(pitch * 0.78, at);
	glottis.frequency.exponentialRampToValueAtTime(pitch * 1.22, at + length * 0.28);
	glottis.frequency.exponentialRampToValueAtTime(pitch * 0.7, end);

	const soften = filter(ctx, voice, 'lowpass', brightness, 0.7, at);
	// Two vocal-tract formants that open with the mouth and close again.
	const f1 = filter(ctx, voice, 'bandpass', 760 * formant, 3.5, at);
	f1.frequency.linearRampToValueAtTime(1250 * formant, at + length * 0.3);
	f1.frequency.linearRampToValueAtTime(820 * formant, end);
	const f2 = filter(ctx, voice, 'bandpass', 1900 * formant, 5, at);
	f2.frequency.linearRampToValueAtTime(2500 * formant, at + length * 0.3);
	f2.frequency.linearRampToValueAtTime(2000 * formant, end);
	const f1Mix = voice.keep(ctx.createGain());
	f1Mix.gain.setValueAtTime(1.6, at);
	const f2Mix = voice.keep(ctx.createGain());
	f2Mix.gain.setValueAtTime(1.0, at);
	const body = voice.keep(ctx.createGain());
	body.gain.setValueAtTime(0.22, at);

	const amp = voice.keep(ctx.createGain());
	amp.gain.setValueAtTime(0, at);
	amp.gain.linearRampToValueAtTime(gain, at + 0.008);
	amp.gain.linearRampToValueAtTime(gain * 0.8, at + length * 0.45);
	amp.gain.exponentialRampToValueAtTime(SILENT, end);
	amp.gain.setValueAtTime(0, end + 0.001);

	glottis.connect(soften);
	soften.connect(f1);
	soften.connect(f2);
	soften.connect(body);
	f1.connect(f1Mix);
	f2.connect(f2Mix);
	f1Mix.connect(amp);
	f2Mix.connect(amp);
	body.connect(amp);
	amp.connect(out);
	voice.run(glottis, at, end + 0.02);

	// Breathy onset, then a little breath through the yip.
	noiseHit(kit, at, 'bandpass', 1800 * formant, 1.2, gain * 0.3, 0.025, out);
	const breath = filter(ctx, voice, 'bandpass', 1300 * formant, 0.8, at);
	const breathAmp = voice.keep(ctx.createGain());
	pluckEnvelope(breathAmp.gain, at, gain * 0.06, length * 0.3, length * 0.7);
	noiseSource(ctx, voice, kit.noise, at, end + 0.02).connect(breath);
	breath.connect(breathAmp);
	breathAmp.connect(out);
}

/** Yip-yip: two quick small-dog barks in this day's voice, with a little per-play variation. */
const bark: SfxFn = (kit, t, day) => {
	const { random } = kit;
	const dog = barkVoiceForDay(day);
	const pitch = vary(random, dog.pitch, 0.03);
	const firstLength = vary(random, dog.length, 0.06);
	yip(kit, t, pitch, firstLength, dog.formant, dog.brightness, 0.5);
	const second = t + firstLength + vary(random, dog.gap, 0.08);
	yip(kit, second, pitch * dog.secondPitch, firstLength * dog.secondLength, dog.formant, dog.brightness, 0.42);
};

/** A playful jingle-bell shake, sometimes with a soft spring boing underneath. */
const trick: SfxFn = (kit, t) => {
	const { ctx, voice, random } = kit;
	const out = voice.out;
	const shakes = random() < 0.4 ? 3 : 2;
	for (let s = 0; s < shakes; s += 1) {
		const shakeAt = t + s * vary(random, 0.13, 0.1);
		const hits = 5 + Math.floor(random() * 3);
		const level = s === shakes - 1 ? 0.75 : 1;
		const pan = panner(ctx, voice, s % 2 === 0 ? -0.25 : 0.25, shakeAt);
		pan.connect(out);
		for (let h = 0; h < hits; h += 1) {
			const at = shakeAt + random() * 0.045;
			const hz = 2300 + random() * 1500;
			playPartials(ctx, voice, pan, at, hz, 0.07 * level, vary(random, 0.12, 0.3), JINGLE, 0.001);
			noiseHit(kit, at, 'highpass', 5000, 0.7, 0.04 * level, 0.02, pan);
		}
	}
	if (random() < 0.5) {
		const osc = ctx.createOscillator();
		osc.type = 'sine';
		osc.frequency.setValueAtTime(vary(random, 190, 0.08), t);
		osc.frequency.exponentialRampToValueAtTime(vary(random, 470, 0.08), t + 0.16);
		osc.frequency.exponentialRampToValueAtTime(420, t + 0.4);
		const wobble = ctx.createOscillator();
		wobble.type = 'sine';
		wobble.frequency.setValueAtTime(13, t);
		const depth = voice.keep(ctx.createGain());
		depth.gain.setValueAtTime(0, t);
		depth.gain.linearRampToValueAtTime(28, t + 0.16);
		depth.gain.exponentialRampToValueAtTime(1, t + 0.4);
		wobble.connect(depth);
		depth.connect(osc.frequency);
		const amp = voice.keep(ctx.createGain());
		const end = pluckEnvelope(amp.gain, t, 0.16, 0.02, 0.38);
		osc.connect(amp);
		amp.connect(out);
		voice.run(osc, t, end + 0.01);
		voice.run(wobble, t, end + 0.01);
	}
};

function chime(kit: SfxKit, t: number, intervals: number[], gain: number, decay: number, sweepUp: boolean): void {
	const { ctx, voice, random } = kit;
	const out = voice.out;
	const root = tonicNear(kit.tonicPc, 72); // C5..B5
	intervals.forEach((interval, i) => {
		const at = t + i * vary(random, 0.075, 0.1);
		const level = gain * (sweepUp ? 0.85 + 0.15 * i : 1 - 0.12 * i);
		playPartials(ctx, voice, out, at, midiToHz(root + interval), level, decay, BELL);
	});
	// A soft page whoosh.
	const page = filter(ctx, voice, 'bandpass', sweepUp ? 900 : 2400, 0.9, t);
	page.frequency.exponentialRampToValueAtTime(sweepUp ? 2600 : 800, t + 0.22);
	const amp = voice.keep(ctx.createGain());
	pluckEnvelope(amp.gain, t, 0.045, 0.06, 0.2);
	noiseSource(ctx, voice, kit.noise, t, t + 0.3).connect(page);
	page.connect(amp);
	amp.connect(out);
}

const sheetOpen: SfxFn = (kit, t) => chime(kit, t, [0, 4, 7], 0.13, 0.9, true);
const sheetClose: SfxFn = (kit, t) => chime(kit, t, [7, 4, 0], 0.1, 0.7, false);

export const SFX: Record<AdventSfx, SfxFn> = {
	'door-open': doorOpen,
	'door-locked': doorLocked,
	'star-burst': starBurst,
	bark,
	trick,
	'sheet-open': sheetOpen,
	'sheet-close': sheetClose,
};

/** Rough length of each effect, used to keep repeats from piling up. */
export const SFX_MIN_INTERVAL: Record<AdventSfx, number> = {
	'door-open': 0.08,
	'door-locked': 0.08,
	'star-burst': 0.15,
	bark: 0.1,
	trick: 0.08,
	'sheet-open': 0.06,
	'sheet-close': 0.06,
};
