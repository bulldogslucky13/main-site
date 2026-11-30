import type { CarolScore } from './notation';

/**
 * Traditional carol melodies, all long in the public domain, written out note by note.
 * Harmony is a deliberately plain original reduction (one bass root + broken chord per symbol) written for this
 * music box; it is not taken from any published arrangement. No lyrics are stored anywhere.
 * Notation is documented in ./notation.ts; beats are quarter notes. Proofread with the comments, phrase by phrase.
 *
 * Order is the playback rotation: neighbours differ in key and meter (duple and triple alternate where possible),
 * and no two minor-key tunes are adjacent, including the wrap from the last back to the first.
 */
export const CAROLS: readonly CarolScore[] = [
	{
		id: 'veni-emmanuel',
		title: 'O Come, O Come, Emmanuel',
		origin: 'Plainchant melody, 15th-century France (VENI EMMANUEL)',
		tonic: 'E',
		mode: 'minor',
		meter: '4/4',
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
		meter: '3/4',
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
		id: 'antioch',
		title: 'Joy to the World',
		origin: 'Lowell Mason, 1839, after Handel (ANTIOCH)',
		tonic: 'D',
		mode: 'major',
		meter: '4/4',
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
					'F#4:1 F#4:1 F#4:1 F#4:0.5 G4:0.5 | A4:3 G4:0.5 F#4:0.5 | E4:1 E4:1 E4:1 E4:0.5 F#4:0.5 | ' +
					'G4:3 F#4:0.5 E4:0.5',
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
		meter: '3/4',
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
	{
		id: 'mendelssohn',
		title: 'Hark! The Herald Angels Sing',
		origin: 'Felix Mendelssohn, 1840, adapted by W. H. Cummings, 1856 (MENDELSSOHN)',
		tonic: 'F',
		mode: 'major',
		meter: '4/4',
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
		id: 'kings-of-orient',
		title: 'We Three Kings',
		origin: 'John Henry Hopkins Jr., 1857 (KINGS OF ORIENT)',
		tonic: 'E',
		mode: 'minor',
		meter: '6/8',
		tempo: 84,
		pickup: 0,
		phrases: [
			// 1: B A G E, F-sharp G F-sharp E; stated twice
			{
				melody:
					'B4:1 A4:0.5 G4:1 E4:0.5 | F#4:0.5 G4:0.5 F#4:0.5 E4:1.5 | B4:1 A4:0.5 G4:1 E4:0.5 | ' +
					'F#4:0.5 G4:0.5 F#4:0.5 E4:1.5',
				chords: 'Em | B7 Em | Em | B7 Em',
			},
			// 2: G G A A, B B D C B, A B A G F-sharp, E; then F-sharp A leading to G major
			{
				melody:
					'G4:1 G4:0.5 A4:1 A4:0.5 | B4:1 B4:0.5 D5:0.5 C5:0.5 B4:0.5 | A4:0.5 B4:0.5 A4:0.5 G4:1 F#4:0.5 | ' +
					'E4:1.5 R:1.5 | F#4:1.5 A4:1.5',
				chords: 'G D | G D | Am:1.5 Em:1 B7:0.5 | Em | D7',
			},
			// 3: refrain in G, repeated Gs dropping to D, G E G; stated twice
			{
				melody: 'G4:1 G4:0.5 G4:1 D4:0.5 | G4:1 E4:0.5 G4:1.5 | G4:1 G4:0.5 G4:1 D4:0.5 | G4:1 E4:0.5 G4:1.5',
				chords: 'G | C G | G | C G',
			},
			// 4: G G A B, C B A B, then the repeated-G figure to close
			{
				melody: 'G4:1 G4:0.5 A4:1 B4:0.5 | C5:1 B4:0.5 A4:1 B4:0.5 | G4:1 G4:0.5 G4:1 D4:0.5 | G4:1 E4:0.5 G4:1.5',
				chords: 'G D | C D | G | C G',
			},
		],
	},
	{
		id: 'adeste-fideles',
		title: 'O Come, All Ye Faithful',
		origin: 'John Francis Wade, c. 1743 (ADESTE FIDELES)',
		tonic: 'G',
		mode: 'major',
		meter: '4/4',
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
		id: 'willis-carol',
		title: 'It Came Upon the Midnight Clear',
		origin: 'Richard Storrs Willis, 1850 (CAROL)',
		tonic: 'Bb',
		mode: 'major',
		meter: '6/8',
		tempo: 84,
		pickup: 0.5,
		phrases: [
			// 1: pickup F, up to D, A, C B-flat G, F G F F, rising run to a long C
			{
				melody:
					'F4:0.5 | D5:1 A4:0.5 C5:0.5 Bb4:0.5 G4:0.5 | F4:1 G4:0.5 F4:1 F4:0.5 | ' +
					'G4:0.5 A4:0.5 Bb4:0.5 Bb4:0.5 C5:0.5 D5:0.5 | C5:1.5~ C5:1 F4:0.5',
				chords: 'Bb | Bb F | Bb | Eb C7 | F',
			},
			// 2: the opening again, then G G A G F, home to a long B-flat
			{
				melody:
					'D5:1 A4:0.5 C5:0.5 Bb4:0.5 G4:0.5 | F4:1 G4:0.5 F4:1 F4:0.5 | G4:1 G4:0.5 A4:0.5 G4:0.5 F4:0.5 | ' +
					'Bb4:1.5~ Bb4:1 D5:0.5',
				chords: 'Bb F | Bb | Eb F7 | Bb',
			},
			// 3: middle section, high D drops the octave, climbs through F-sharp to G minor, settles on F
			{
				melody:
					'D5:1 D4:0.5 D4:0.5 Eb4:0.5 F#4:0.5 | G4:1 A4:0.5 Bb4:1 D5:0.5 | ' +
					'C5:0.5 Bb4:0.5 A4:0.5 G4:0.5 A4:0.5 G4:0.5 | F4:1.5~ F4:1 F4:0.5',
				chords: 'D7 | Gm | F C7 | F F7',
			},
			// 4: the opening again, closing on B-flat
			{
				melody:
					'D5:1 A4:0.5 C5:0.5 Bb4:0.5 G4:0.5 | F4:1 G4:0.5 F4:1 F4:0.5 | G4:1 G4:0.5 A4:0.5 G4:0.5 F4:0.5 | ' +
					'Bb4:1.5~ Bb4:1',
				chords: 'Bb F | Bb | Eb F7 | Bb',
			},
		],
	},
	{
		id: 'god-rest-ye',
		title: 'God Rest Ye Merry, Gentlemen',
		origin: 'Traditional English, 18th century or earlier',
		tonic: 'D',
		mode: 'minor',
		meter: '4/4',
		tempo: 72,
		pickup: 1,
		phrases: [
			// 1: pickup D, leap to A, stepping down to low C and back up to A
			{
				melody: 'D4:1 | D4:1 A4:1 A4:1 G4:1 | F4:1 E4:1 D4:1 C4:1 | D4:1 E4:1 F4:1 G4:1 | A4:3 D4:1',
				chords: 'Dm | Dm | Dm | Bb | A7',
			},
			// 2: phrase 1 again, ending on A with an A pickup
			{
				melody: 'D4:1 A4:1 A4:1 G4:1 | F4:1 E4:1 D4:1 C4:1 | D4:1 E4:1 F4:1 G4:1 | A4:3 A4:1',
				chords: 'Dm | Dm | Bb | A7',
			},
			// 3: B-flat G A B-flat, up to the high D, down through F D E F to G
			{
				melody: 'Bb4:1 G4:1 A4:1 Bb4:1 | C5:1 D5:1 A4:1 G4:1 | F4:1 D4:1 E4:1 F4:1 | G4:2 F4:1 G4:1',
				chords: 'Gm F | F Dm | Dm C | Gm Bb',
			},
			// 4: refrain, A B-flat A, A G F E, the low D turn, G F G
			{
				melody: 'A4:2 Bb4:1 A4:1 | A4:1 G4:1 F4:1 E4:1 | D4:2 F4:0.5 E4:0.5 D4:1 | G4:2 F4:1 G4:1',
				chords: 'F Gm | Dm Gm Dm A7 | Dm | Gm Bb',
			},
			// 5: A B-flat C D climbing, A G F E falling, home on D
			{ melody: 'A4:1 Bb4:1 C5:1 D5:1 | A4:1 G4:1 F4:1 E4:1 | D4:3', chords: 'F | Dm Gm Dm A7 | Dm' },
		],
	},
	{
		id: 'the-first-nowell',
		title: 'The First Noel',
		origin: 'Traditional English, published 1833 (THE FIRST NOWELL)',
		tonic: 'D',
		mode: 'major',
		meter: '3/4',
		tempo: 92,
		pickup: 1,
		phrases: [
			// 1: pickup F-sharp E, low D climbing the scale to A, B C-sharp, D C-sharp B, A
			{
				melody:
					'F#4:0.5 E4:0.5 | D4:1.5 E4:0.5 F#4:0.5 G4:0.5 | A4:2 B4:0.5 C#5:0.5 | D5:1 C#5:1 B4:1 | A4:2 B4:0.5 C#5:0.5',
				chords: 'D | D | D | G | D',
			},
			// 2: D C-sharp B, A B C-sharp, D A G, F-sharp with the pickup again
			{
				melody: 'D5:1 C#5:1 B4:1 | A4:1 B4:1 C#5:1 | D5:1 A4:1 G4:1 | F#4:2 F#4:0.5 E4:0.5',
				chords: 'G | D G A | D D A7 | D',
			},
			// 3: phrase 1 again
			{
				melody: 'D4:1.5 E4:0.5 F#4:0.5 G4:0.5 | A4:2 B4:0.5 C#5:0.5 | D5:1 C#5:1 B4:1 | A4:2 B4:0.5 C#5:0.5',
				chords: 'D | D | G | D',
			},
			// 4: phrase 2 again
			{
				melody: 'D5:1 C#5:1 B4:1 | A4:1 B4:1 C#5:1 | D5:1 A4:1 G4:1 | F#4:2 F#4:0.5 E4:0.5',
				chords: 'G | D G A | D D A7 | D',
			},
			// 5: refrain, the same climb but up to high D C-sharp, B B, a long A
			{ melody: 'D4:1.5 E4:0.5 F#4:0.5 G4:0.5 | A4:2 D5:0.5 C#5:0.5 | B4:2 B4:1 | A4:3', chords: 'D | D | G | D' },
			// 6: D C-sharp B, A B C-sharp, D A G, home on F-sharp
			{ melody: 'D5:1 C#5:1 B4:1 | A4:1 B4:1 C#5:1 | D5:1 A4:1 G4:1 | F#4:2', chords: 'G | D G A | D D A7 | D' },
		],
	},
	{
		id: 'st-louis',
		title: 'O Little Town of Bethlehem',
		origin: 'Lewis H. Redner, 1868 (ST. LOUIS)',
		tonic: 'F',
		mode: 'major',
		meter: '4/4',
		tempo: 76,
		pickup: 1,
		phrases: [
			// 1: pickup A, A A G-sharp A, up to C B-flat, drop to D G, F E F G C, long A
			{
				melody: 'A4:1 | A4:1 A4:1 G#4:1 A4:1 | C5:1 Bb4:1 D4:1 G4:1 | F4:1 E4:0.5 F4:0.5 G4:1 C4:1 | A4:3 A4:1',
				chords: 'F | F F Ddim F | F Bb Gm C | F:1 C:3 | F',
			},
			// 2: A A up to D C, C B-flat D G, F E F A G, home on F
			{
				melody: 'A4:1 A4:1 D5:1 C5:1 | C5:1 Bb4:1 D4:1 G4:1 | F4:1 E4:0.5 F4:0.5 A4:1 G4:1 | F4:3 A4:1',
				chords: 'F:2 Bb:1 F:1 | F Bb Gm C | F C F C | F',
			},
			// 3: A A G F, repeated Es, D E F G climbing back to A
			{
				melody: 'A4:1 A4:1 G4:1 F4:1 | E4:2 E4:1 E4:1 | D4:1 E4:1 F4:1 G4:1 | A4:3 A4:1',
				chords: 'Dm:2 C:1 Dm:1 | A7 | Dm Bb | Dm',
			},
			// 4: the opening figure, up to the high D, C F A G, home on F
			{
				melody: 'A4:1 A4:1 G#4:1 A4:1 | C5:1 Bb4:1 D4:1 D5:1 | C5:1 F4:1 A4:1.5 G4:0.5 | F4:3',
				chords: 'F F Ddim F | F:1 Bb:1 Gm:2 | F:1 Dm:1 F:1.5 C7:0.5 | F',
			},
		],
	},
	{
		id: 'greensleeves',
		title: 'What Child Is This',
		origin: 'Traditional English, 16th century (GREENSLEEVES)',
		tonic: 'A',
		mode: 'minor',
		meter: '3/4',
		tempo: 88,
		pickup: 1,
		phrases: [
			// 1: pickup A, C D, E F E, D B, G A B
			{
				melody: 'A4:1 | C5:2 D5:1 | E5:1.5 F5:0.5 E5:1 | D5:2 B4:1 | G4:1.5 A4:0.5 B4:1',
				chords: 'Am | Am | C | G | Em',
			},
			// 2: C A, A G-sharp A, B G-sharp, low E (half close)
			{ melody: 'C5:2 A4:1 | A4:1.5 G#4:0.5 A4:1 | B4:2 G#4:1 | E4:2 A4:1', chords: 'F | Dm | E7 | E7' },
			// 3: phrase 1 again
			{ melody: 'C5:2 D5:1 | E5:1.5 F5:0.5 E5:1 | D5:2 B4:1 | G4:1.5 A4:0.5 B4:1', chords: 'Am | C | G | Em' },
			// 4: C B A, G-sharp F-sharp G-sharp, home on A
			{ melody: 'C5:1.5 B4:0.5 A4:1 | G#4:1.5 F#4:0.5 G#4:1 | A4:3~ | A4:2 R:1', chords: 'Am | E7 | Am | Am' },
			// 5: refrain, long high G, G F-sharp E, D B, G A B
			{ melody: 'G5:3 | G5:1.5 F#5:0.5 E5:1 | D5:2 B4:1 | G4:1.5 A4:0.5 B4:1', chords: 'C | C | G | Em' },
			// 6: C A, A G-sharp A, B G-sharp, long low E
			{ melody: 'C5:2 A4:1 | A4:1.5 G#4:0.5 A4:1 | B4:2 G#4:1 | E4:3', chords: 'F | Dm | E7 | E7' },
			// 7: phrase 5 again
			{ melody: 'G5:3 | G5:1.5 F#5:0.5 E5:1 | D5:2 B4:1 | G4:1.5 A4:0.5 B4:1', chords: 'C | C | G | Em' },
			// 8: C B A, G-sharp F-sharp G-sharp, home on A
			{ melody: 'C5:1.5 B4:0.5 A4:1 | G#4:1.5 F#4:0.5 G#4:1 | A4:3~ | A4:2', chords: 'Am | E7 | Am | Am' },
		],
	},
	{
		id: 'gloria',
		title: 'Angels We Have Heard on High',
		origin: 'Traditional French carol, 18th century (GLORIA)',
		tonic: 'G',
		mode: 'major',
		meter: '4/4',
		tempo: 80,
		pickup: 0,
		phrases: [
			// 1: B B B D, dotted D C B, B A B D, dotted B A G
			{
				melody: 'B4:1 B4:1 B4:1 D5:1 | D5:1.5 C5:0.5 B4:2 | B4:1 A4:1 B4:1 D5:1 | B4:1.5 A4:0.5 G4:2',
				chords: 'G | G | G:1 D:1 G:2 | Em:1.5 D7:0.5 G:2',
			},
			// 2: phrase 1 again
			{
				melody: 'B4:1 B4:1 B4:1 D5:1 | D5:1.5 C5:0.5 B4:2 | B4:1 A4:1 B4:1 D5:1 | B4:1.5 A4:0.5 G4:2',
				chords: 'Em G | G | G:1 D:1 G:2 | Em:1.5 D7:0.5 G:2',
			},
			// 3: refrain, the long cascading run from high D down to low D, then G A B C, B A
			{
				melody:
					'D5:2 E5:0.5 D5:0.5 C5:0.5 B4:0.5 | C5:2 D5:0.5 C5:0.5 B4:0.5 A4:0.5 | B4:2 C5:0.5 B4:0.5 A4:0.5 G4:0.5 | ' +
					'A4:1.5 D4:0.5 D4:2 | G4:1 A4:1 B4:1 C5:1 | B4:2 A4:2',
				chords: 'G Em | Am D | G C | D | G D G C | G D',
			},
			// 4: the cascade again, closing on G
			{
				melody:
					'D5:2 E5:0.5 D5:0.5 C5:0.5 B4:0.5 | C5:2 D5:0.5 C5:0.5 B4:0.5 A4:0.5 | B4:2 C5:0.5 B4:0.5 A4:0.5 G4:0.5 | ' +
					'A4:1.5 D4:0.5 D4:2 | G4:1 A4:1 B4:1 C5:1 | B4:2 A4:2 | G4:4',
				chords: 'G Em | Am D | G C | D | G D G C | G D | G',
			},
		],
	},
	{
		id: 'cantique-de-noel',
		title: 'O Holy Night',
		origin: 'Adolphe Adam, 1847 (CANTIQUE DE NOEL); first half of the verse, the middle section and the refrain',
		tonic: 'C',
		mode: 'major',
		meter: '6/8',
		tempo: 90,
		pickup: 0,
		phrases: [
			// 1: repeated Es, a long G, A A F A, up to high C
			{ melody: 'E4:1.5 E4:1 E4:0.5 | G4:1.5~ G4:1 G4:0.5 | A4:1 A4:0.5 F4:1 A4:0.5 | C5:3', chords: 'C | C | F | C' },
			// 2: G G E D, low C E F, G F D, long low C, pickup G (abridged: the second verse half is skipped)
			{
				melody: 'G4:1 G4:0.5 E4:1 D4:0.5 | C4:1.5 E4:1 F4:0.5 | G4:1.5 F4:1 D4:0.5 | C4:3~ | C4:2 R:0.5 G4:0.5',
				chords: 'C | F C | G G7 | C | C',
			},
			// 3: middle section, G A, D G, A G C E, A G G
			{
				melody: 'G4:1.5 A4:1.5 | D4:1.5 G4:1.5 | A4:1 G4:0.5 C5:1 E4:0.5 | A4:1.5 G4:1 G4:0.5',
				chords: 'G D | D G | Am C | D7 G',
			},
			// 4: the same line again, ending on a long G
			{
				melody: 'G4:1.5 A4:1.5 | D4:1.5 G4:1.5 | A4:1 G4:0.5 C5:1 E4:0.5 | G4:1.5~ G4:1 R:0.5',
				chords: 'G D | D G | Am C | G',
			},
			// 5: refrain, long high C, B A, long B, B, long D, A A A, long C
			{
				melody:
					'C5:3~ | C5:1 R:0.5 B4:1 A4:0.5 | B4:3~ | B4:1 R:0.5 B4:1.5 | D5:3~ | D5:0.5 R:0.5 A4:0.5 A4:1 A4:0.5 | ' +
					'C5:3~ | C5:1.5 R:1 C5:0.5',
				chords: 'Am | Am Em | Em | Em G | Dm | Dm | Am | Am C',
			},
			// 6: high E, D, long C, B A, long G, G A G, long G, up to C
			{
				melody:
					'E5:3 | D5:1.5~ D5:1 G4:0.5 | C5:3~ | C5:1 R:0.5 B4:1 A4:0.5 | G4:3~ | G4:0.5 R:0.5 G4:0.5 A4:1 G4:0.5 | ' +
					'G4:3~ | G4:1 R:0.5 C5:1.5',
				chords: 'C | G G7 | C | C G | C | C F | C | C',
			},
			// 7: the climb to the high E, E D, C, B C D, home on a long C
			{
				melody:
					'D5:3~ | D5:1 R:0.5 G4:1.5 | E5:3~ | E5:1.5 D5:1.5 | C5:1.5~ C5:1 R:0.5 | B4:1.5 C5:1 D5:0.5 | C5:3~ | ' +
					'C5:2 R:1',
				chords: 'G | G | Am | Am G | C F | G:1.5 C:1 G7:0.5 | C | C',
			},
		],
	},
	{
		id: 'irby',
		title: "Once in Royal David's City",
		origin: 'Henry John Gauntlett, 1849 (IRBY)',
		tonic: 'Eb',
		mode: 'major',
		meter: '4/4',
		tempo: 72,
		pickup: 0,
		phrases: [
			// 1: low B-flat D E-flat, E-flat D E-flat F F E-flat, E-flat G up to B-flat, G F E-flat D E-flat
			{
				melody:
					'Bb3:1 D4:1 Eb4:1.5 Eb4:0.5 | Eb4:0.5 D4:0.5 Eb4:0.5 F4:0.5 F4:1 Eb4:1 | Eb4:1 G4:1 Bb4:1.5 G4:0.5 | ' +
					'G4:0.5 F4:0.5 Eb4:0.5 D4:0.5 Eb4:2',
				chords: 'Eb | Eb Bb | Cm Eb | Eb:1.5 Bb7:0.5 Eb:2',
			},
			// 2: phrase 1 again
			{
				melody:
					'Bb3:1 D4:1 Eb4:1.5 Eb4:0.5 | Eb4:0.5 D4:0.5 Eb4:0.5 F4:0.5 F4:1 Eb4:1 | Eb4:1 G4:1 Bb4:1.5 G4:0.5 | ' +
					'G4:0.5 F4:0.5 Eb4:0.5 D4:0.5 Eb4:2',
				chords: 'Eb | Ab Bb | Cm Eb | Eb:1.5 Bb7:0.5 Eb:2',
			},
			// 3: high C C B-flat, A-flat A-flat G, C C B-flat G, the closing turn home
			{
				melody:
					'C5:1 C5:1 Bb4:1.5 Eb4:0.5 | Ab4:1 Ab4:1 G4:2 | C5:1 C5:1 Bb4:1.5 G4:0.5 | ' +
					'G4:0.5 F4:0.5 Eb4:0.5 D4:0.5 Eb4:2',
				chords: 'Ab Eb | Fm Eb | Ab Eb | Eb:1.5 Bb7:0.5 Eb:2',
			},
		],
	},
];
