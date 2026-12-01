import { motion, Variants } from 'framer-motion';
import React, { FC } from 'react';
import { Detail, DetailProps } from '~/client/domains/portfolio/home-page/components/details/types';
import { EASE, INSTANT } from '~/client/domains/portfolio/home-page/hooks/use-reveal';

/** The phone screenshot's size in pixels. It was taken at 2x, so one app CSS pixel is two of these. */
const SHOT = { width: 780, height: 1688 };

/**
 * The Bananas row, first in the store's walking order, in screenshot pixels. Everything is measured against a 2x render
 * of the app's own checked row (its CSS, same font), which lines up with the screenshot's unchecked row to a hundredth
 * of a pixel.
 */
const ROW = {
	/** The 26px round checkbox. */
	box: { x: 88, y: 396, r: 26 },
	/** The item name, redrawn in the app's muted checked colour (`loaves-checked-name.png`, cropped from this box). */
	name: { href: '/work/web/loaves-checked-name.png', x: 134, y: 376, width: 138, height: 38 },
	/** The line-through Chrome draws across the name: 1px thick, the full advance of the word. */
	strike: { x: 138, y: 394, width: 130, height: 2 },
};

/** The app's light theme colours (the screenshot is light whatever the page's theme is). */
const COLOR = { accent: '#a84c14', onAccent: '#fffdf8', muted: '#76664f' };

/**
 * The app's check mark: a 6x12 box with 2.5px right and bottom borders, turned 45° and nudged up 1px, drawn as the
 * borders' centre line in app CSS px from the middle of the checkbox. Short arm first, the way a hand ticks.
 */
const TICK = '-5.48,0.24 -2.12,3.6 5.48,-4';

/** A beat after the phone settles, as if a thumb found the row. */
const PAUSE = 0.15;

/**
 * The checkbox fills from its middle and pops a little past its ring, like the real one under a thumb. A per-value
 * transition does not inherit the outer `delay`, so each one carries its own.
 */
const boxFills = (at: number): Variants => ({
	hidden: { opacity: 0, scale: 0.4, transition: INSTANT },
	shown: {
		opacity: 1,
		scale: 1,
		transition: {
			opacity: { delay: at, duration: 0.08, ease: 'linear' },
			scale: { delay: at, type: 'spring', duration: 0.4, bounce: 0.5 },
		},
	},
});

const tickDraws = (at: number): Variants => ({
	hidden: { pathLength: 0, opacity: 0, transition: INSTANT },
	shown: {
		pathLength: 1,
		opacity: 1,
		transition: {
			pathLength: { delay: at + 0.14, duration: 0.24, ease: 'easeOut' },
			opacity: { delay: at + 0.14, duration: 0.01 },
		},
	},
});

/** The line-through is drawn left to right like a pen stroke, and the name greys as it goes. */
const strikeDraws = (at: number): Variants => ({
	hidden: { scaleX: 0, transition: INSTANT },
	shown: { scaleX: 1, transition: { delay: at + 0.3, duration: 0.3, ease: EASE } },
});

const nameDims = (at: number): Variants => ({
	hidden: { opacity: 0, transition: INSTANT },
	shown: { opacity: 1, transition: { delay: at + 0.3, duration: 0.3, ease: 'easeOut' } },
});

/**
 * Until it plays, nothing covers the screenshot, so Bananas reads as still to get. Then the checkbox fills, the tick
 * draws and the name is struck through and greyed in the app's own checked style, and it stays that way: the resting
 * pose is the checked row, drawn so it cannot be told from the app's.
 *
 * One SVG the size of the whole screenshot, in its pixels: the browser snaps it to the same pixels as the screenshot
 * under it, where small boxes placed in percent would each snap their own way and drift by up to half a pixel.
 */
const ItemChecked: FC<DetailProps> = ({ timing }) => {
	const at = timing.phoneLanded + PAUSE;
	const { box, name, strike } = ROW;

	return (
		<svg viewBox={`0 0 ${SHOT.width} ${SHOT.height}`} preserveAspectRatio="none" className="absolute inset-0 size-full">
			<motion.image variants={nameDims(at)} {...name} />
			<motion.rect variants={strikeDraws(at)} {...strike} fill={COLOR.muted} style={{ originX: 0 }} />
			<motion.g variants={boxFills(at)} style={{ originX: 0.5, originY: 0.5 }}>
				{/* The app draws it 26px across at 2x; a hair wider so none of the ring's antialiased edge shows. */}
				<circle cx={box.x} cy={box.y} r={box.r + 0.5} fill={COLOR.accent} />
				<g transform={`translate(${box.x} ${box.y}) scale(2)`}>
					<motion.polyline
						variants={tickDraws(at)}
						points={TICK}
						fill="none"
						stroke={COLOR.onAccent}
						strokeWidth={2.5}
						strokeLinejoin="miter"
					/>
				</g>
			</motion.g>
		</svg>
	);
};

/** Loaves & Lists: once the phone is set down, someone in the store ticks off Bananas. Only the caption waits. */
export const check: Detail = {
	beat: 1,
	after: 'phone',
	Phone: ItemChecked,
};
