import type { CarolScore } from './notation';

/**
 * Traditional carol melodies, all long in the public domain, written out note by note.
 * Harmony is a deliberately plain original reduction (one bass root + broken chord per symbol) written for this
 * music box; it is not taken from any published arrangement. No lyrics are stored anywhere.
 * Notation is documented in ./notation.ts; beats are quarter notes. Proofread with the comments, phrase by phrase.
 */
export const CAROLS: readonly CarolScore[] = [
	{
		id: 'veni-emmanuel',
		title: 'O Come, O Come, Emmanuel',
		origin: 'Plainchant melody, 15th-century France (VENI EMMANUEL)',
		tonic: 'E',
		mode: 'minor',
		beatsPerBar: 4,
		tempo: 66,
		pickup: 1,
		phrases: [
			// 1: pickup from the tonic, rises to B, turns around C and settles on G
			{ melody: 'E4:1 | G4:1 B4:1 B4:1 B4:1 | A4:1 C5:1 B4:1 A4:1 | G4:3 A4:1', chords: 'Em | Em G | Am G | G' },
			// 2: falls back through E to the low D and closes on the tonic
			{ melody: 'B4:1 G4:1 E4:1 G4:1 | A4:1 F#4:1 E4:1 D4:1 | E4:3 A4:1', chords: 'Em | D Em | Em' },
			// 3: from A drops to E, steps up to G and down to D
			{ melody: 'A4:1 E4:1 E4:1 F#4:1 | G4:2 F#4:1 E4:1 | D4:3 G4:1', chords: 'Am | C D | G' },
			// 4: phrase 1 again from A, ending on G with a pickup to high D
			{ melody: 'A4:1 B4:1 B4:1 B4:1 | A4:1 C5:1 B4:1 A4:1 | G4:3 D5:1', chords: 'D G | Am G | G' },
			// 5: refrain, the held high D then B, then the familiar turn down to G
			{ melody: 'D5:3 B4:1 | B4:3 B4:1 | A4:1 C5:1 B4:1 A4:1 | G4:3 A4:1', chords: 'G | Em | Am G | C G' },
			// 6: refrain close, same as phrase 2, ending on the tonic
			{ melody: 'B4:1 G4:1 E4:1 G4:1 | A4:1 F#4:1 E4:1 D4:1 | E4:3', chords: 'Em | D Em | Em' },
		],
	},
	{
		id: 'mueller',
		title: 'Away in a Manger',
		origin: 'James R. Murray, 1887 (MUELLER)',
		tonic: 'F',
		mode: 'major',
		beatsPerBar: 3,
		tempo: 84,
		pickup: 1,
		phrases: [
			// 1: pickup from low C, rocking on F, climbs to D and leans on B-flat
			{
				melody: 'C4:1 | F4:1 F4:1 G4:0.5 A4:0.5 | F4:1 F4:1 A4:0.5 Bb4:0.5 | C5:1 C5:1 D5:1 | Bb4:2 G4:0.5 A4:0.5',
				chords: 'C7 | F | F | F F Dm | Bb',
			},
			// 2: B-flat B-flat C, then down to F, and a half close on E
			{
				melody: 'Bb4:1 Bb4:1 C5:1 | A4:1 A4:1 F4:0.5 A4:0.5 | G4:1 D4:1 F4:1 | E4:2 C4:1',
				chords: 'Bb Bb C7 | F | Gm7 | C7',
			},
			// 3: same as phrase 1 without the pickup
			{
				melody: 'F4:1 F4:1 G4:0.5 A4:0.5 | F4:1 F4:1 A4:0.5 Bb4:0.5 | C5:1 C5:1 D5:1 | Bb4:2 G4:0.5 A4:0.5',
				chords: 'F | F | F F Dm | Bb',
			},
			// 4: like phrase 2 but G D E resolves home to F
			{
				melody: 'Bb4:1 Bb4:1 C5:1 | A4:1 A4:1 F4:0.5 A4:0.5 | G4:1 D4:1 E4:1 | F4:2',
				chords: 'Bb Bb C7 | F | Gm Gm C7 | F',
			},
		],
	},
	{
		id: 'mendelssohn',
		title: 'Hark! The Herald Angels Sing',
		origin: 'Felix Mendelssohn, 1840, adapted by W. H. Cummings, 1856 (MENDELSSOHN)',
		tonic: 'F',
		mode: 'major',
		beatsPerBar: 4,
		tempo: 88,
		pickup: 0,
		phrases: [
			// 1: C up to F, dotted F E F, A A G; then three high Cs stepping down to A
			{
				melody: 'C4:1 F4:1 F4:1.5 E4:0.5 | F4:1 A4:1 A4:1 G4:1 | C5:1 C5:1 C5:1.5 Bb4:0.5 | A4:1 G4:1 A4:2',
				chords: 'F | F F F C | F C7 | F C F F',
			},
			// 2: opening again, then C G G F E D down to the low C (half close)
			{
				melody: 'C4:1 F4:1 F4:1.5 E4:0.5 | F4:1 A4:1 A4:1 G4:1 | C5:1 G4:1 G4:1.5 F4:0.5 | E4:1 D4:1 C4:2',
				chords: 'F | F F F C | F C | C Gm C C',
			},
			// 3: repeated Cs dropping to F, B-flat A A G; stated twice
			{
				melody: 'C5:1 C5:1 C5:1 F4:1 | Bb4:1 A4:1 A4:1 G4:1 | C5:1 C5:1 C5:1 F4:1 | Bb4:1 A4:1 A4:1 G4:1',
				chords: 'F | Bb F F C | F | Bb F F C',
			},
			// 4: three high Ds, B-flat A B-flat; G A-B-flat C, F F G A
			{
				melody: 'D5:1 D5:1 D5:1 C5:1 | Bb4:1 A4:1 Bb4:2 | G4:1 A4:0.5 Bb4:0.5 C5:1.5 F4:0.5 | F4:1 G4:1 A4:2',
				chords: 'Bb Bb Bb F | Gm F Bb Bb | C F F F | Bb C F F',
			},
			// 5: refrain, dotted high D, same shape as phrase 4, ending F G F
			{
				melody: 'D5:1.5 D5:0.5 D5:1 C5:1 | Bb4:1 A4:1 Bb4:2 | G4:1 A4:0.5 Bb4:0.5 C5:1.5 F4:0.5 | F4:1 G4:1 F4:2',
				chords: 'Bb Bb Bb F | Gm F Bb Bb | C F F F | Bb C F F',
			},
		],
	},
	{
		id: 'adeste-fideles',
		title: 'O Come, All Ye Faithful',
		origin: 'John Francis Wade, c. 1743 (ADESTE FIDELES)',
		tonic: 'G',
		mode: 'major',
		beatsPerBar: 4,
		tempo: 84,
		pickup: 1,
		phrases: [
			// 1: pickup G, G-D-G, A-D, B A B C, B A G
			{
				melody: 'G4:1 | G4:2 D4:1 G4:1 | A4:2 D4:2 | B4:1 A4:1 B4:1 C5:1 | B4:2 A4:1 G4:1',
				chords: 'G | G | D | G D G C | G D',
			},
			// 2: G F-sharp E, F-sharp G A B, F-sharp E D, rest
			{
				melody: 'G4:2 F#4:1 E4:1 | F#4:1 G4:1 A4:1 B4:1 | F#4:2 E4:1.5 D4:0.5 | D4:3 R:1',
				chords: 'Em D | D G D G | D A7 | D',
			},
			// 3: high D C B, C B, A B G A, F-sharp E D, pickup G
			{
				melody: 'D5:2 C5:1 B4:1 | C5:2 B4:2 | A4:1 B4:1 G4:1 A4:1 | F#4:1.5 E4:0.5 D4:1 G4:1',
				chords: 'G G Am G | Am G | D G Em A7 | D D D G',
			},
			// 4: refrain, G F-sharp G A, G D B, B A B C, B A B
			{
				melody: 'G4:1 F#4:1 G4:1 A4:1 | G4:2 D4:1 B4:1 | B4:1 A4:1 B4:1 C5:1 | B4:2 A4:1 B4:1',
				chords: 'G D G D | G | G D G Am | G G D G',
			},
			// 5: C B A G, F-sharp G C, B A G, home on G
			{
				melody: 'C5:1 B4:1 A4:1 G4:1 | F#4:2 G4:1 C5:1 | B4:2 A4:1.5 G4:0.5 | G4:3',
				chords: 'C G D G | D D G C | G D | G',
			},
		],
	},
	{
		id: 'antioch',
		title: 'Joy to the World',
		origin: 'Lowell Mason, 1839, after Handel (ANTIOCH)',
		tonic: 'D',
		mode: 'major',
		beatsPerBar: 4,
		tempo: 100,
		pickup: 0,
		phrases: [
			// 1: the descending D major scale from high D to low D, pickup A
			{ melody: 'D5:2 C#5:1.5 B4:0.5 | A4:3 G4:1 | F#4:2 E4:2 | D4:3 A4:1', chords: 'D A | D D D A7 | D A | D' },
			// 2: climbs B, C-sharp, to a long high D (tied), pickup D
			{ melody: 'B4:3 B4:1 | C#5:3 C#5:1 | D5:4~ | D5:3 D5:1', chords: 'G | A | D | G D' },
			// 3: D C-sharp B A, A G F-sharp, twice (second time ending on F-sharp pickup)
			{
				melody: 'D5:1 C#5:1 B4:1 A4:1 | A4:1.5 G4:0.5 F#4:1 D5:1 | D5:1 C#5:1 B4:1 A4:1 | A4:1.5 G4:0.5 F#4:1 F#4:1',
				chords: 'D A G D | D | D A G D | D',
			},
			// 4: repeated F-sharps up to A, repeated Es up to G
			{
				melody:
					'F#4:1 F#4:1 F#4:1 F#4:0.5 G4:0.5 | A4:3 G4:0.5 F#4:0.5 | E4:1 E4:1 E4:1 E4:0.5 F#4:0.5 | G4:3 F#4:0.5 E4:0.5',
				chords: 'D | D | A | A7',
			},
			// 5: low D leaps the octave, B A G F-sharp G, F-sharp E, home on D
			{ melody: 'D4:1 D5:2 B4:1 | A4:1.5 G4:0.5 F#4:1 G4:1 | F#4:2 E4:2 | D4:4', chords: 'D G | D D D Em | D A7 | D' },
		],
	},
	{
		id: 'stille-nacht',
		title: 'Silent Night',
		origin: 'Franz Xaver Gruber, 1818 (STILLE NACHT)',
		tonic: 'C',
		mode: 'major',
		beatsPerBar: 3,
		tempo: 72,
		pickup: 0,
		phrases: [
			// 1: the rocking G A G down to E, stated twice
			{ melody: 'G4:1.5 A4:0.5 G4:1 | E4:3 | G4:1.5 A4:0.5 G4:1 | E4:3', chords: 'C | C | C | C' },
			// 2: D D B (dominant), then C C G (tonic)
			{ melody: 'D5:2 D5:1 | B4:3 | C5:2 C5:1 | G4:3', chords: 'G | G | C | C' },
			// 3: A A, C B A, G A G, E
			{ melody: 'A4:2 A4:1 | C5:1.5 B4:0.5 A4:1 | G4:1.5 A4:0.5 G4:1 | E4:3', chords: 'F | F | C | C' },
			// 4: same as phrase 3
			{ melody: 'A4:2 A4:1 | C5:1.5 B4:0.5 A4:1 | G4:1.5 A4:0.5 G4:1 | E4:3', chords: 'F | F | C | C' },
			// 5: D D, the high F D B, C, up to E (the climax)
			{ melody: 'D5:2 D5:1 | F5:1.5 D5:0.5 B4:1 | C5:3 | E5:3', chords: 'G | G7 | C | C' },
			// 6: C G E, G F D, long low C (tied over two bars)
			{ melody: 'C5:1 G4:1 E4:1 | G4:1.5 F4:0.5 D4:1 | C4:3~ | C4:3', chords: 'C | G7 | C | C' },
		],
	},
];
