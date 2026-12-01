import { FC, ReactNode } from 'react';

/** Which signature detail a screen plays. Each one lives in its own module in this folder. */
export type DetailKey = 'door' | 'nudge' | 'shot' | 'check';

/**
 * When the figure's base sequence reaches each point, in seconds from the moment it is revealed. A detail sets its own
 * variant delays from these.
 */
export type DetailTiming = {
	/** The wide screenshot has finished fading in. */
	pageLoaded: number;
	/** The phone has been set down and has (about) settled. Already includes the beat of a detail placed after the page. */
	phoneLanded: number;
};

export type DetailProps = { timing: DetailTiming };

/**
 * A screen's signature detail. Every part is optional except `beat`.
 *
 * Layers animate by framer variant propagation from the figure's `animate={pose}`: give each motion element `hidden`
 * and `shown` variants and no `initial`/`animate` of its own. Rules every detail follows:
 * - `hidden` poses use `INSTANT`; only the way in is animated.
 * - It plays once, when the figure scrolls into view.
 * - The `shown` pose is the final resting pose and is what the server renders and what shows without JS.
 * - Reduced motion never hides or moves anything (the figure simply stays `shown`).
 * - No layout shift: draw inside the layers, never change their size or the frames'.
 * - Overlays are decorative: the layers are `aria-hidden` and `pointer-events-none`; put any meaning in the alt text.
 */
export type Detail = {
	/**
	 * Seconds this detail needs. Everything after it in the figure's sequence is delayed by this much, for this figure
	 * only.
	 */
	beat: number;
	/**
	 * Where the beat sits: `'page'` (the default) right after the page has loaded, delaying the phone and the caption;
	 * `'phone'` after the phone is set down, delaying only the caption.
	 */
	after?: 'page' | 'phone';
	/** Laid exactly over the wide screenshot, below the address bar. A size container, so `cqw`/`cqh` and % work. */
	Wide?: FC<DetailProps>;
	/** Laid exactly over the phone's screen image, clipped to its rounded corners. Also a size container. */
	Phone?: FC<DetailProps>;
	/** Wraps the whole phone frame, inside the motion element that sets it down, for a detail that moves the phone. */
	PhoneWrap?: FC<DetailProps & { children: ReactNode }>;
};
