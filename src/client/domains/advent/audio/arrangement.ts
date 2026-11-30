import type { CarolScore, ParsedCarol } from './notation';
import { parseCarol } from './notation';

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
	events: MusicEvent[];
	/** Tonic used for sound effects that should sit in the music's key (relative major for minor tunes). */
	brightTonicPc: number;
	beatToSeconds(beat: number): number;
}

/** The melody sounds an octave above written pitch, like a music box comb. */
const MELODY_TRANSPOSE = 12;
const BASS_LOW = 45; // A2
const ARP_LOW = 57; // A3
const ARP_HIGH = 70; // B-flat 4
/** Slow down over the last two bars; the final beat is this much longer than a normal beat. */
const RIT_AMOUNT = 0.6;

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

export function arrangeCarol(score: CarolScore): Arrangement {
	const parsed = parseCarol(score);
	const events: MusicEvent[] = [];
	const phraseAt = (beat: number) => {
		let phrase = 0;
		parsed.phraseStarts.forEach((start, i) => {
			if (beat >= start - 1e-6) {
				phrase = i;
			}
		});
		return phrase;
	};

	for (const note of parsed.notes) {
		if (note.midi === null) {
			continue;
		}
		const barStart = parsed.bars[note.bar]?.beat ?? 0;
		const onDownbeat = Math.abs(note.beat - barStart) < 1e-6 && !(note.bar === 0 && score.pickup > 0);
		const shortNote = note.beats < 0.75;
		events.push({
			beat: note.beat,
			beats: note.beats,
			midi: note.midi + MELODY_TRANSPOSE,
			part: 'melody',
			velocity: onDownbeat ? 0.95 : shortNote ? 0.72 : 0.82,
			phrase: note.phrase,
		});
	}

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
		const beatsInSpan = Math.round(chord.beats);
		for (let k = 1; k < beatsInSpan; k += 1) {
			const midi = tones[(k - 1) % tones.length] ?? tones[0] ?? 60;
			events.push({ beat: chord.beat + k, beats: 1, midi, part: 'arp', velocity: k % 2 === 1 ? 0.5 : 0.42, phrase });
		}
	}

	events.sort((a, b) => a.beat - b.beat);

	const secondsPerBeat = 60 / score.tempo;
	const ritBeats = Math.min(score.beatsPerBar * 2, parsed.totalBeats);
	const ritStart = parsed.totalBeats - ritBeats;
	const beatToSeconds = (beat: number) => {
		const over = Math.max(0, beat - ritStart);
		return secondsPerBeat * (beat + (RIT_AMOUNT * over * over) / (2 * ritBeats));
	};

	const brightTonicPc = score.mode === 'minor' ? (parsed.tonicPc + 3) % 12 : parsed.tonicPc;
	return { score, parsed, events, brightTonicPc, beatToSeconds };
}
