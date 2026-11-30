import type { CarolScore, MeterInfo, ParsedCarol } from './notation';
import { meterInfo, parseCarol } from './notation';

export type MusicPart = 'melody' | 'bass' | 'arp';

export interface MusicEvent {
	beat: number;
	beats: number;
	midi: number;
	part: MusicPart;
	/** 0..1 */
	velocity: number;
	phrase: number;
}

export interface Arrangement {
	score: CarolScore;
	parsed: ParsedCarol;
	meter: MeterInfo;
	events: MusicEvent[];
	/** Tonic used for sound effects that should sit in the music's key (relative major for minor tunes). */
	brightTonicPc: number;
	/** Gain applied to every note so busy and sparse carols come out about equally loud. */
	levelScale: number;
	beatToSeconds(beat: number): number;
}

/** The melody sounds an octave above written pitch, like a music box comb. */
const MELODY_TRANSPOSE = 12;
const BASS_LOW = 45; // A2
const ARP_LOW = 57; // A3
const ARP_HIGH = 70; // B-flat 4
/** Slow down over the last two bars; the final beat is this much longer than a normal beat. */
const RIT_AMOUNT = 0.6;
const EPSILON = 1e-6;
/** Relative output of each part, matching the instrument levels in music.ts. */
export const PART_GAIN: Record<MusicPart, number> = { melody: 0.2, arp: 0.1, bass: 0.2 };
/** Loudness target (sum of squared note levels per second) that every carol is scaled towards. */
const TARGET_ENERGY = 0.05;

function bassNote(rootPc: number): number {
	let midi = BASS_LOW + ((rootPc - (BASS_LOW % 12) + 12) % 12);
	if (midi > BASS_LOW + 11) {
		midi -= 12;
	}
	return midi;
}

function arpTones(pcs: number[], rootPc: number): number[] {
	const tones: number[] = [];
	for (let midi = ARP_LOW; midi <= ARP_HIGH; midi += 1) {
		if (pcs.includes(midi % 12)) {
			tones.push(midi);
		}
	}
	// Start the broken chord on the third or fifth rather than doubling the bass root straight away.
	const firstNonRoot = tones.findIndex((midi) => midi % 12 !== rootPc);
	return firstNonRoot > 0 ? [...tones.slice(firstNonRoot), ...tones.slice(0, firstNonRoot)] : tones;
}

/** Estimated loudness: squared note levels per second of music. */
function energyPerSecond(events: MusicEvent[], seconds: number): number {
	let sum = 0;
	for (const event of events) {
		const level = PART_GAIN[event.part] * event.velocity;
		sum += level * level;
	}
	return seconds > 0 ? sum / seconds : 0;
}

export function arrangeCarol(score: CarolScore): Arrangement {
	const parsed = parseCarol(score);
	const meter = meterInfo(score.meter);
	const events: MusicEvent[] = [];
	const phraseAt = (beat: number) => {
		let phrase = 0;
		parsed.phraseStarts.forEach((start, i) => {
			if (beat >= start - EPSILON) {
				phrase = i;
			}
		});
		return phrase;
	};
	// Downbeat of the first full bar; the metric grid is measured from here so pickups line up.
	const anchor = score.pickup;
	const offsetInBar = (beat: number) =>
		(((beat - anchor) % meter.beatsPerBar) + meter.beatsPerBar) % meter.beatsPerBar;
	const isStrong = (beat: number) =>
		meter.strongBeats.some((strong) => Math.abs(offsetInBar(beat) - strong) < EPSILON);

	for (const note of parsed.notes) {
		if (note.midi === null) {
			continue;
		}
		const downbeat = Math.abs(offsetInBar(note.beat)) < EPSILON;
		const shortNote = note.beats < 0.75;
		events.push({
			beat: note.beat,
			beats: note.beats,
			midi: note.midi + MELODY_TRANSPOSE,
			part: 'melody',
			velocity: downbeat ? 0.95 : isStrong(note.beat) ? 0.86 : shortNote ? 0.72 : 0.8,
			phrase: note.phrase,
		});
	}

	// Broken chords move in quarters for simple meters and in eighths for compound (rocking) meters.
	const arpStep = meter.pulse === 1.5 ? 0.5 : meter.pulse;
	const lastChord = parsed.chords[parsed.chords.length - 1];
	for (const chord of parsed.chords) {
		const phrase = phraseAt(chord.beat);
		const isFinal = chord === lastChord;
		events.push({
			beat: chord.beat,
			beats: chord.beats,
			midi: bassNote(chord.root),
			part: 'bass',
			velocity: isFinal ? 0.8 : 0.68,
			phrase,
		});
		const tones = arpTones(chord.pcs, chord.root);
		if (tones.length === 0) {
			continue;
		}
		if (isFinal) {
			// Final chord: a gentle upward roll instead of a broken-chord pattern.
			tones.forEach((midi, i) => {
				const beat = chord.beat + 0.12 * (i + 1);
				events.push({ beat, beats: chord.beats, midi, part: 'arp', velocity: 0.5, phrase });
			});
			continue;
		}
		const end = chord.beat + chord.beats;
		const firstSlot = Math.floor((chord.beat - anchor) / arpStep + EPSILON) + 1;
		let k = 0;
		for (let slot = firstSlot; anchor + slot * arpStep < end - EPSILON; slot += 1) {
			const beat = anchor + slot * arpStep;
			const midi = tones[k % tones.length] ?? 60;
			const accent = isStrong(beat) ? 0.5 : meter.pulse === 1.5 ? 0.36 : 0.44;
			events.push({ beat, beats: arpStep, midi, part: 'arp', velocity: accent, phrase });
			k += 1;
		}
	}

	events.sort((a, b) => a.beat - b.beat);

	const secondsPerBeat = 60 / score.tempo;
	const ritBeats = Math.min(meter.beatsPerBar * 2, parsed.totalBeats);
	const ritStart = parsed.totalBeats - ritBeats;
	const beatToSeconds = (beat: number) => {
		const over = Math.max(0, beat - ritStart);
		return secondsPerBeat * (beat + (RIT_AMOUNT * over * over) / (2 * ritBeats));
	};

	// Even out loudness between sparse and busy carols (within a gentle range).
	const energy = energyPerSecond(events, beatToSeconds(parsed.totalBeats));
	const levelScale = energy > 0 ? Math.min(1.2, Math.max(0.75, Math.sqrt(TARGET_ENERGY / energy))) : 1;
	for (const event of events) {
		event.velocity = Math.min(1, event.velocity * levelScale);
	}

	const brightTonicPc = score.mode === 'minor' ? (parsed.tonicPc + 3) % 12 : parsed.tonicPc;
	return { score, parsed, meter, events, brightTonicPc, levelScale, beatToSeconds };
}
