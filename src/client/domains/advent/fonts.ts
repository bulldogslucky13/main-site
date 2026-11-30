import { Fraunces, Source_Serif_4 } from 'next/font/google';

/*
 * Self-hosted by next/font, so the faces come with the page instead of from a Google Fonts stylesheet that only
 * started downloading once the calendar code had run. Only the display face is preloaded (it is the title on the
 * loading screen and the door numerals); preloading every face would compete with the calendar code for bandwidth
 * on a phone. The reading face swaps in with a size-matched fallback.
 */
const display = Fraunces({
	subsets: ['latin'],
	weight: ['400', '600', '700'],
	display: 'swap',
});

const reading = Source_Serif_4({
	subsets: ['latin'],
	weight: ['400', '600'],
	style: ['normal', 'italic'],
	display: 'swap',
	preload: false,
});

const FALLBACK_SERIF = '"Iowan Old Style", Georgia, "Times New Roman", serif';

/** CSS `font-family` for headings and the 3D door numerals (canvas text needs the real family name). */
export const DISPLAY_FONT_FAMILY = `${display.style.fontFamily}, ${FALLBACK_SERIF}`;
/** CSS `font-family` for scripture and devotional text. */
export const READING_FONT_FAMILY = `${reading.style.fontFamily}, ${FALLBACK_SERIF}`;
