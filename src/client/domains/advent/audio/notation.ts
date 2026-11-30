/**
 * Compact, proofreadable tune notation.
 *
 * Melody: space-separated `PITCH:BEATS` tokens, bars separated by `|`.
 *   - PITCH is a letter, optional `#` or `b`, and an octave (`C4` = middle C), or `R` for a rest.
 *   - BEATS is in quarter notes (`1` = quarter, `0.5` = eighth, `1.5` = dotted quarter).
 *   - A trailing `~` ties the note into the next one (which must be the same pitch).
 * Chords: one group per melody bar, separated by `|`. A group of several symbols splits its bar evenly,
 *   e.g. `F C7` in 4/4 is two beats of F then two of C7.
 *   Symbols: `C`, `Dm`, `G7`, `F#m`, `Bb`, `Cmaj7`, `Bdim`, `Dsus4`.
 */

export interface CarolPhrase {
	melody: string;
	chords: string;
}

export interface CarolScore {
	id: string;
	title: string;
	/** Composer / source and date, to show the tune is public domain. */
	origin: string;
	tonic: string;
	mode: 'major' | 'minor';
	beatsPerBar: number;
	/** Quarter notes per minute. */
	tempo: number;
	/** Beats in the opening partial bar, 0 when the tune starts on a downbeat. The final bar completes it. */
	pickup: number;
	phrases: CarolPhrase[];
}

export interface ParsedNote {
	/** MIDI note number, null for a rest. */
	midi: number | null;
	name: string;
	/** Start, in beats from the first note of the tune. */
	beat: number;
	beats: number;
	bar: number;
	phrase: number;
}

export interface ChordSpan {
	symbol: string;
	root: number;
	/** Pitch classes 0..11. */
	pcs: number[];
	beat: number;
	beats: number;
	bar: number;
}

export interface ParsedBar {
	index: number;
	phrase: number;
	beat: number;
	length: number;
}

export interface ParsedCarol {
	notes: ParsedNote[];
	chords: ChordSpan[];
	bars: ParsedBar[];
	phraseStarts: number[];
	totalBeats: number;
	tonicPc: number;
}

const LETTER_PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const PITCH_RE = /^([A-G])([#b]?)(\d)$/;
const CHORD_RE = /^([A-G])([#b]?)(maj7|m7|m|7|dim|sus4)?$/;
const CHORD_INTERVALS: Record<string, number[]> = {
	'': [0, 4, 7],
	m: [0, 3, 7],
	'7': [0, 4, 7, 10],
	m7: [0, 3, 7, 10],
	maj7: [0, 4, 7, 11],
	dim: [0, 3, 6],
	sus4: [0, 5, 7],
};
const EPSILON = 1e-6;

function pitchClass(letter: string, accidental: string): number {
	const base = LETTER_PC[letter] ?? 0;
	const shift = accidental === '#' ? 1 : accidental === 'b' ? -1 : 0;
	return (base + shift + 12) % 12;
}

/** `C4` -> 60, `R` -> null. Throws on anything else. */
export function noteToMidi(name: string): number | null {
	if (name === 'R') {
		return null;
	}
	const match = PITCH_RE.exec(name);
	if (!match) {
		throw new Error(`Bad pitch "${name}"`);
	}
	const [, letter = 'C', accidental = '', octave = '4'] = match;
	const base = LETTER_PC[letter] ?? 0;
	const shift = accidental === '#' ? 1 : accidental === 'b' ? -1 : 0;
	return (Number(octave) + 1) * 12 + base + shift;
}

export function parseChordSymbol(symbol: string): { root: number; pcs: number[] } {
	const match = CHORD_RE.exec(symbol);
	if (!match) {
		throw new Error(`Bad chord "${symbol}"`);
	}
	const [, letter = 'C', accidental = '', quality = ''] = match;
	const root = pitchClass(letter, accidental);
	const intervals = CHORD_INTERVALS[quality] ?? [0, 4, 7];
	return { root, pcs: intervals.map((interval) => (root + interval) % 12) };
}

export function tonicPitchClass(score: Pick<CarolScore, 'tonic'>): number {
	const match = /^([A-G])([#b]?)$/.exec(score.tonic);
	if (!match) {
		throw new Error(`Bad tonic "${score.tonic}"`);
	}
	return pitchClass(match[1] ?? 'C', match[2] ?? '');
}

function splitBars(line: string): string[] {
	return line
		.split('|')
		.map((bar) => bar.trim())
		.filter((bar) => bar.length > 0);
}

/** Parse and validate a carol. Throws a descriptive Error when anything does not add up. */
export function parseCarol(score: CarolScore): ParsedCarol {
	const notes: ParsedNote[] = [];
	const chords: ChordSpan[] = [];
	const bars: ParsedBar[] = [];
	const phraseStarts: number[] = [];
	let beat = 0;
	let tiePending = false;

	score.phrases.forEach((phrase, phraseIndex) => {
		phraseStarts.push(beat);
		const melodyBars = splitBars(phrase.melody);
		const chordBars = splitBars(phrase.chords);
		if (melodyBars.length !== chordBars.length) {
			throw new Error(
				`${score.id} phrase ${phraseIndex + 1}: ${melodyBars.length} melody bars but ${chordBars.length} chord bars`,
			);
		}
		melodyBars.forEach((barText, barInPhrase) => {
			const barIndex = bars.length;
			const barStart = beat;
			for (const token of barText.split(/\s+/)) {
				const tie = token.endsWith('~');
				const [name = '', durationText = ''] = (tie ? token.slice(0, -1) : token).split(':');
				const beats = Number(durationText);
				if (!Number.isFinite(beats) || beats <= 0) {
					throw new Error(`${score.id} bar ${barIndex + 1}: bad duration in "${token}"`);
				}
				const midi = noteToMidi(name);
				const previous = notes[notes.length - 1];
				if (tiePending) {
					if (!previous || previous.midi !== midi) {
						throw new Error(`${score.id} bar ${barIndex + 1}: tie into a different pitch at "${token}"`);
					}
					previous.beats += beats;
				} else {
					notes.push({ midi, name, beat, beats, bar: barIndex, phrase: phraseIndex });
				}
				tiePending = tie;
				beat += beats;
			}
			const length = beat - barStart;
			bars.push({ index: barIndex, phrase: phraseIndex, beat: barStart, length });

			const symbols = (chordBars[barInPhrase] ?? '').split(/\s+/);
			const share = length / symbols.length;
			symbols.forEach((symbol, i) => {
				const parsed = parseChordSymbol(symbol);
				chords.push({ symbol, ...parsed, beat: barStart + share * i, beats: share, bar: barIndex });
			});
		});
	});

	if (tiePending) {
		throw new Error(`${score.id}: tune ends on an open tie`);
	}
	const expectedLast = score.pickup > 0 ? score.beatsPerBar - score.pickup : score.beatsPerBar;
	bars.forEach((bar, i) => {
		const isPickup = i === 0 && score.pickup > 0;
		const expected = isPickup ? score.pickup : i === bars.length - 1 ? expectedLast : score.beatsPerBar;
		if (Math.abs(bar.length - expected) > EPSILON) {
			throw new Error(`${score.id} bar ${i + 1}: has ${bar.length} beats, expected ${expected}`);
		}
	});

	return { notes, chords, bars, phraseStarts, totalBeats: beat, tonicPc: tonicPitchClass(score) };
}
