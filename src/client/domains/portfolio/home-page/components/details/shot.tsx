import { motion, Variants } from 'framer-motion';
import React, { FC } from 'react';
import { Detail, DetailProps } from '~/client/domains/portfolio/home-page/components/details/types';
import { INSTANT } from '~/client/domains/portfolio/home-page/hooks/use-reveal';

type Point = { x: number; y: number };

/**
 * Measured on the 1600x1000 wide screenshot, in its own pixels (the SVG's viewBox). The map already draws a straight
 * dotted aim line from the ball to the cup, so the ball's shadow runs down that line while the ball itself flies a
 * little above it.
 */
const MAP = {
	width: 1600,
	height: 1000,
	/** Center of the ball in the fairway bunker. */
	ball: { x: 502, y: 833 },
	/** Center of the cup at the foot of the flagstick. */
	cup: { x: 580, y: 271 },
	/** The screenshot's ball: white with a dark rim, 9px out to the edge of the rim. */
	radius: 7.5,
	rim: 3,
	rimColor: '#1c1f16',
};

/** How far short of the cup (map px, along the aim line) the ball lands, and where it rolls out to. */
const LANDS_SHORT = 44;
const RESTS_SHORT = 18;

/**
 * At the top of its flight the ball is drawn this far (map px) from its shadow, toward the light. The map's trees cast
 * their shadows to the right, so the ball lifts to the left of the aim line, and grows a little as it nears the camera.
 */
const APEX = 30;
const LIGHT = { x: -1, y: -0.25 };
const APEX_GROWTH = 0.45;

/** Seconds, from the moment the page has loaded. */
const LAUNCH = 0.05;
const FLIGHT = 0.7;
const ROLL = 0.3;
const HOLD = 0.15;
const FADE = 0.3;

const along = (from: Point, to: Point, distance: number): Point => {
	const length = Math.hypot(to.x - from.x, to.y - from.y);
	return { x: from.x + ((to.x - from.x) * distance) / length, y: from.y + ((to.y - from.y) * distance) / length };
};

const lerp = (from: Point, to: Point, s: number): Point => ({
	x: from.x + (to.x - from.x) * s,
	y: from.y + (to.y - from.y) * s,
});

const round = (value: number) => Math.round(value * 100) / 100;

const landing = along(MAP.cup, MAP.ball, LANDS_SHORT);
const rest = along(MAP.cup, MAP.ball, RESTS_SHORT);
const lightLength = Math.hypot(LIGHT.x, LIGHT.y);
const lift = { x: (LIGHT.x / lightLength) * APEX, y: (LIGHT.y / lightLength) * APEX };

/** The flight as seen from above: a quadratic curve that bows toward the light by `APEX` at its middle. */
const arc = {
	from: MAP.ball,
	control: {
		x: (MAP.ball.x + landing.x) / 2 + lift.x * 2,
		y: (MAP.ball.y + landing.y) / 2 + lift.y * 2,
	},
	to: landing,
};
const arcPath = `M ${arc.from.x} ${arc.from.y} Q ${round(arc.control.x)} ${round(arc.control.y)} ${round(arc.to.x)} ${round(arc.to.y)}`;

type Sample = {
	/** Fraction of the whole move (flight then roll), for keyframe `times`. */
	time: number;
	ball: Point;
	ground: Point;
	/** Height, 0 on the ground and 1 at the top of the flight. */
	height: number;
	/** How much of the arc has been flown, 0 to 1 by length. */
	drawn: number;
};

/**
 * The ball is struck fast and loses ground speed to drag (ground progress `1.3t - 0.3t²`), lands, then rolls out and
 * stops. Sampled into keyframes so the ball, its shadow and the tracer stay on the same curve.
 */
const samples = ((): Sample[] => {
	const steps = 16;
	const total = FLIGHT + ROLL;
	const flight = Array.from({ length: steps + 1 }, (_, index) => {
		const t = index / steps;
		const s = 1.3 * t - 0.3 * t * t;
		const height = 4 * s * (1 - s);
		const ground = lerp(MAP.ball, landing, s);
		return {
			time: (t * FLIGHT) / total,
			s,
			height,
			ground,
			ball: { x: ground.x + lift.x * height, y: ground.y + lift.y * height },
		};
	});
	const lengths = flight.reduce<number[]>((sums, sample, index) => {
		const previous = flight[index - 1];
		const step = previous ? Math.hypot(sample.ball.x - previous.ball.x, sample.ball.y - previous.ball.y) : 0;
		return [...sums, (sums[sums.length - 1] ?? 0) + step];
	}, []);
	const arcLength = lengths[lengths.length - 1] ?? 1;
	const flown = flight.map(({ time, height, ground, ball }, index) => ({
		time,
		height,
		ground,
		ball,
		drawn: (lengths[index] ?? 0) / arcLength,
	}));
	const rollSteps = 6;
	const rolled = Array.from({ length: rollSteps }, (_, index) => {
		const t = (index + 1) / rollSteps;
		const point = lerp(landing, rest, 1 - (1 - t) * (1 - t));
		return { time: (FLIGHT + t * ROLL) / total, height: 0, ground: point, ball: point, drawn: 1 };
	});
	return [...flown, ...rolled];
})();

const times = samples.map((sample) => round(sample.time));
const move = (at: number) => ({ delay: at + LAUNCH, duration: FLIGHT + ROLL, ease: 'linear', times }) as const;

/** The struck ball: it starts exactly over the screenshot's own ball, so it appears without a pop. */
const ballFlies = (at: number): Variants => ({
	hidden: { opacity: 0, cx: MAP.ball.x, cy: MAP.ball.y, r: MAP.radius, transition: INSTANT },
	shown: {
		opacity: 1,
		cx: samples.map((sample) => round(sample.ball.x)),
		cy: samples.map((sample) => round(sample.ball.y)),
		r: samples.map((sample) => round(MAP.radius * (1 + APEX_GROWTH * sample.height))),
		transition: { default: move(at), opacity: { delay: at + LAUNCH, duration: 0 } },
	},
});

/** Its shadow stays on the ground, down the map's aim line, and is tucked under the ball once it lands. */
const shadowRuns = (at: number): Variants => ({
	hidden: { opacity: 0, cx: MAP.ball.x, cy: MAP.ball.y, r: MAP.radius, transition: INSTANT },
	shown: {
		/** Starts unseen: a keyframe list takes its first value as soon as the figure is shown, before the delay. */
		opacity: samples.map((sample, index) => (index === 0 ? 0 : round(0.3 * (1 - 0.45 * sample.height)))),
		cx: samples.map((sample) => round(sample.ground.x)),
		cy: samples.map((sample) => round(sample.ground.y)),
		r: samples.map((sample) => round(MAP.radius * (1 - 0.2 * sample.height))),
		transition: move(at),
	},
});

/** Reveals the dotted tracer behind the ball as it flies. */
const tracerDraws = (at: number): Variants => ({
	hidden: { pathLength: 0, transition: INSTANT },
	shown: {
		pathLength: samples.map((sample) => round(sample.drawn)),
		transition: move(at),
	},
});

/** A small ring where the ball pitches on the green. */
const landingPulse = (at: number): Variants => ({
	hidden: { opacity: 0, r: MAP.radius, transition: INSTANT },
	shown: {
		opacity: [0, 0.8, 0],
		r: [MAP.radius, MAP.radius + MAP.rim / 2, 28],
		transition: { delay: at + LAUNCH + FLIGHT, duration: 0.5, ease: 'easeOut', times: [0, 0.04, 1] },
	},
});

/** Everything hands back to the plain screenshot once the ball has stopped. */
const handsOff = (at: number): Variants => ({
	hidden: { opacity: 1, transition: INSTANT },
	shown: { opacity: 0, transition: { delay: at + LAUNCH + FLIGHT + ROLL + HOLD, duration: FADE, ease: 'linear' } },
});

const TRACER_MASK = 'dogleg-shot-tracer';

/**
 * Drawn in the screenshot's own pixels (the viewBox is the image), so it lines up and keeps its weight at every width.
 * The tracer copies the map's aim line: small round white dots, 8px apart.
 */
const ShotFlies: FC<DetailProps> = ({ timing }) => {
	const at = timing.pageLoaded;

	return (
		<motion.svg
			variants={handsOff(at)}
			viewBox={`0 0 ${MAP.width} ${MAP.height}`}
			preserveAspectRatio="none"
			className="absolute inset-0 size-full overflow-visible"
		>
			<mask id={TRACER_MASK} maskUnits="userSpaceOnUse" x="0" y="0" width={MAP.width} height={MAP.height}>
				<motion.path variants={tracerDraws(at)} d={arcPath} fill="none" stroke="#fff" strokeWidth={12} />
			</mask>
			<path
				d={arcPath}
				mask={`url(#${TRACER_MASK})`}
				fill="none"
				stroke="#fff"
				strokeOpacity={0.6}
				strokeWidth={2.4}
				strokeLinecap="round"
				strokeDasharray="0 8"
			/>
			<motion.circle variants={shadowRuns(at)} fill="#000" />
			<motion.circle
				variants={landingPulse(at)}
				cx={landing.x}
				cy={landing.y}
				fill="none"
				stroke="#fff"
				strokeWidth={2}
			/>
			<motion.circle variants={ballFlies(at)} fill="#fff" stroke={MAP.rimColor} strokeWidth={MAP.rim} />
		</motion.svg>
	);
};

/**
 * Dogleg: once the page has loaded, the ball is struck out of the bunker and flies toward the pin, its shadow running
 * down the map's own aim line, then pitches on the green with a small ring and rolls out short of the cup.
 */
export const shot: Detail = {
	beat: 1.3,
	after: 'page',
	Wide: ShotFlies,
};
