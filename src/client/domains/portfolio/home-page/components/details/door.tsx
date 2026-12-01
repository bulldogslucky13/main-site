import { motion, Variants } from 'framer-motion';
import Image from 'next/image';
import React, { CSSProperties, FC } from 'react';
import { Detail, DetailProps } from '~/client/domains/portfolio/home-page/components/details/types';
import { INSTANT } from '~/client/domains/portfolio/home-page/hooks/use-reveal';

/** A rectangle on the wide screenshot, in percent of its width (left, width) and height (top, height). */
type Box = {
	left: number;
	top: number;
	width: number;
	height: number;
};

/**
 * Door 24 on the Advent wide screenshot. The screenshot itself shows the door already open, so that is what renders
 * without JS and with reduced motion; both crops come from a second frame shot with the same camera while the door was
 * still shut. Shot at 1280x800 CSS px with the scene drawn 1.3x closer: a 32° field of view, framed below the title.
 */
const REVEAL = {
	/** The closed door, hinged on its left edge. */
	door: { src: '/work/web/advent-door.png', box: { left: 34.25, top: 61.2, width: 5.125, height: 9.5 } },
	/**
	 * The doorway before it opened (feathered PNG, open cubby inside): covers where the screenshot draws the open door,
	 * and today's glow around it, until the swing gets there.
	 */
	doorway: { src: '/work/web/advent-doorway.png', box: { left: 30.25, top: 56.2, width: 12.75, height: 20 } },
	/** The 3D camera's focal length (percent of the image width) and where its axis meets the image (percent). */
	camera: { focal: 141.67, x: 50, y: 53.67 },
};

/** The swing takes this long to settle before handing over to the open door drawn in the screenshot. */
const SWING = 1;

/** The scene renders the open door at -1.88 rad; the swing ends there so the hand-off is seamless. */
const OPEN_ANGLE = -107.7;

/** Pops off its latch and swings out on the hinge, with a little bounce at the end like the real one. */
const doorSwings = (at: number): Variants => ({
	hidden: { rotateY: 0, transition: INSTANT },
	shown: { rotateY: OPEN_ANGLE, transition: { delay: at, type: 'spring', duration: 0.8, bounce: 0.3 } },
});

/** The doorway crop and the swung door both give way to the open door in the screenshot underneath. */
const handsOff = (at: number): Variants => ({
	hidden: { opacity: 1, transition: INSTANT },
	shown: { opacity: 0, transition: { delay: at + SWING, duration: 0.25, ease: 'linear' } },
});

/** Direction (degrees, clockwise from right) and reach (in sparkle widths) of each sparkle. */
const SPARKS = [
	{ angle: -90, reach: 3.2 },
	{ angle: -40, reach: 2.4 },
	{ angle: 5, reach: 3 },
	{ angle: 50, reach: 2.2 },
	{ angle: 95, reach: 2.8 },
	{ angle: 140, reach: 2.2 },
	{ angle: 185, reach: 3 },
	{ angle: 230, reach: 2.4 },
];

/** `custom` is the sparkle's index in SPARKS. Gone in the final pose, so nothing shows without JS. */
const sparkFlies = (at: number): Variants => ({
	hidden: { opacity: 0, scale: 0, x: '0%', y: '0%', transition: INSTANT },
	shown: (index: number) => {
		const spark = SPARKS[index] ?? { angle: 0, reach: 2 };
		const radians = (spark.angle * Math.PI) / 180;
		const x = `${Math.round(Math.cos(radians) * spark.reach * 100)}%`;
		const y = `${Math.round(Math.sin(radians) * spark.reach * 100)}%`;
		return {
			opacity: [0, 1, 0],
			scale: [0.2, 1, 0.3],
			x: ['0%', x],
			y: ['0%', y],
			transition: { delay: at + 0.12 + index * 0.015, duration: 0.75, ease: 'easeOut', times: [0, 0.3, 1] },
		};
	},
});

const place = (box: Box): CSSProperties => ({
	left: `${box.left}%`,
	top: `${box.top}%`,
	width: `${box.width}%`,
	height: `${box.height}%`,
});

/** Sparkle width as a percent of the image width. */
const SPARK_SIZE = 1.5;

/**
 * Until it swings, the doorway crop hides the open door and the door crop sits exactly over its own picture, so the
 * screenshot reads as closed. The swing is drawn in CSS 3D with the render's own focal length and vanishing point (in
 * container units, so it holds at every width). It opens as soon as the page has loaded.
 */
const DoorOpens: FC<DetailProps> = ({ timing }) => {
	const { door, doorway, camera } = REVEAL;
	const at = timing.pageLoaded;
	const center = { x: door.box.left + door.box.width / 2, y: door.box.top + door.box.height / 2 };

	return (
		<>
			<motion.div variants={handsOff(at)} className="absolute" style={place(doorway.box)}>
				<Image src={doorway.src} alt="" fill unoptimized className="block" />
			</motion.div>
			{/* Fades as a whole: opacity on the 3D door itself would flatten it and show the wrong face. */}
			<motion.div
				variants={handsOff(at)}
				className="absolute inset-0"
				style={{ perspective: `${camera.focal}cqw`, perspectiveOrigin: `${camera.x}% ${camera.y}%` }}
			>
				<motion.div
					variants={doorSwings(at)}
					className="absolute [transform-style:preserve-3d]"
					style={{ ...place(door.box), transformOrigin: '0% 50%' }}
				>
					<div className="absolute inset-0 [backface-visibility:hidden]">
						<Image src={door.src} alt="" fill unoptimized className="block" />
					</div>
					{/* The painted back of the door, seen once it swings past square. */}
					<div className="absolute inset-0 [backface-visibility:hidden] [transform:rotateY(180deg)] bg-[linear-gradient(90deg,#c99d6e,#e2c39a)] shadow-[inset_0_0_0_1px_rgba(150,100,45,0.6)]" />
				</motion.div>
			</motion.div>
			{SPARKS.map((spark, index) => (
				<motion.svg
					key={spark.angle}
					variants={sparkFlies(at)}
					custom={index}
					viewBox="0 0 24 24"
					className="absolute aspect-square text-[#fff3c4] drop-shadow-[0_0_3px_rgba(240,180,70,1)]"
					style={{
						width: `${SPARK_SIZE}%`,
						left: `${center.x - SPARK_SIZE / 2}%`,
						top: `calc(${center.y}% - ${SPARK_SIZE / 2}cqw)`,
					}}
				>
					<path d="M12 0C13 8 16 11 24 12C16 13 13 16 12 24C11 16 8 13 0 12C8 11 11 8 12 0Z" fill="currentColor" />
				</motion.svg>
			))}
		</>
	);
};

/** Advent: one door on the wide screenshot swings open once the page has loaded; the phone and caption wait for it. */
export const door: Detail = {
	beat: 1,
	after: 'page',
	Wide: DoorOpens,
};
