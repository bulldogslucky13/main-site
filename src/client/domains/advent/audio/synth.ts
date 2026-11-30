import type { Voice } from './voices';

/** Smallest value used as an exponential ramp target (exponential ramps cannot reach 0). */
export const SILENT = 0.0001;

export function midiToHz(midi: number): number {
	return 440 * 2 ** ((midi - 69) / 12);
}

/** Small seeded PRNG (mulberry32) so a given day always yields the same dog voice. */
export function seededRandom(seed: number): () => number {
	let a = Math.floor(seed) >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

export function finite(value: number, fallback: number): number {
	return Number.isFinite(value) ? value : fallback;
}

/** Linear attack to `peak`, then exponential decay to silence. Returns the time the envelope ends. */
export function pluckEnvelope(param: AudioParam, t: number, peak: number, attack: number, decay: number): number {
	const top = Math.max(finite(peak, 0), SILENT * 2);
	param.setValueAtTime(0, t);
	param.linearRampToValueAtTime(top, t + attack);
	param.exponentialRampToValueAtTime(SILENT, t + attack + decay);
	param.setValueAtTime(0, t + attack + decay + 0.001);
	return t + attack + decay + 0.002;
}

export interface Partial {
	ratio: number;
	gain: number;
	/** Fraction of the note's decay time this partial lasts. */
	decay: number;
	/** Detune in cents, for a gentle chorus shimmer. */
	detune?: number;
	type?: OscillatorType;
}

/** Struck-metal / music-box tone from sine partials, each with its own decay. Returns the end time. */
export function playPartials(
	ctx: BaseAudioContext,
	voice: Voice,
	destination: AudioNode,
	t: number,
	frequency: number,
	gain: number,
	decay: number,
	partials: readonly Partial[],
	attack = 0.004,
): number {
	const nyquistGuard = ctx.sampleRate * 0.45;
	let end = t;
	for (const partial of partials) {
		const hz = frequency * partial.ratio;
		if (!Number.isFinite(hz) || hz <= 0 || hz >= nyquistGuard || partial.gain <= 0) {
			continue;
		}
		const osc = ctx.createOscillator();
		osc.type = partial.type ?? 'sine';
		osc.frequency.setValueAtTime(hz, t);
		if (partial.detune) {
			osc.detune.setValueAtTime(partial.detune, t);
		}
		const amp = voice.keep(ctx.createGain());
		const stop = pluckEnvelope(amp.gain, t, gain * partial.gain, attack, Math.max(0.02, decay * partial.decay));
		osc.connect(amp);
		amp.connect(destination);
		voice.run(osc, t, stop + 0.02);
		end = Math.max(end, stop + 0.02);
	}
	return end;
}

/** One second of white noise, shared by every noisy sound. */
export function createNoiseBuffer(ctx: BaseAudioContext): AudioBuffer {
	const length = Math.floor(ctx.sampleRate);
	const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
	const data = buffer.getChannelData(0);
	for (let i = 0; i < length; i += 1) {
		data[i] = Math.random() * 2 - 1;
	}
	return buffer;
}

/** A looping noise source started at a random point of the shared buffer. */
export function noiseSource(ctx: BaseAudioContext, voice: Voice, noise: AudioBuffer, t: number, stop: number) {
	const source = ctx.createBufferSource();
	source.buffer = noise;
	source.loop = true;
	voice.runBuffer(source, t, stop, Math.random() * Math.max(0, noise.duration - 0.05));
	return source;
}

export function filter(
	ctx: BaseAudioContext,
	voice: Voice,
	type: BiquadFilterType,
	frequency: number,
	q: number,
	t: number,
): BiquadFilterNode {
	const node = voice.keep(ctx.createBiquadFilter());
	node.type = type;
	node.frequency.setValueAtTime(Math.min(frequency, ctx.sampleRate * 0.45), t);
	node.Q.setValueAtTime(q, t);
	return node;
}

/** Stereo placement when supported (StereoPannerNode is missing in older Safari); otherwise a pass-through. */
export function panner(ctx: BaseAudioContext, voice: Voice, pan: number, t: number): AudioNode {
	const maybe = ctx as BaseAudioContext & { createStereoPanner?: () => StereoPannerNode };
	if (typeof maybe.createStereoPanner === 'function') {
		const node = voice.keep(maybe.createStereoPanner());
		node.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), t);
		return node;
	}
	return voice.keep(ctx.createGain());
}

/**
 * A soft hall impulse response: decaying stereo noise, darker as it fades, with a short pre-delay.
 * Generated once per AudioContext; no sample files.
 */
export function createImpulseResponse(ctx: BaseAudioContext, seconds = 2.4, preDelay = 0.018): AudioBuffer {
	const rate = ctx.sampleRate;
	const length = Math.floor(rate * seconds);
	const buffer = ctx.createBuffer(2, length, rate);
	const start = Math.floor(rate * preDelay);
	for (let channel = 0; channel < 2; channel += 1) {
		const data = buffer.getChannelData(channel);
		let low = 0;
		for (let i = start; i < length; i += 1) {
			const progress = (i - start) / (length - start);
			// One-pole low-pass whose cutoff falls over time: bright early reflections, warm tail.
			const smoothing = 0.25 + 0.7 * progress;
			low = low * smoothing + (Math.random() * 2 - 1) * (1 - smoothing);
			const decay = (1 - progress) ** 3.2;
			data[i] = low * decay * (1.6 + progress);
		}
	}
	return buffer;
}
