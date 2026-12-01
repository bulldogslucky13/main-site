import { motion, Variants } from 'framer-motion';
import Image from 'next/image';
import React, { CSSProperties, FC } from 'react';
import { Box, DoorReveal } from '~/client/domains/portfolio/home-page/content';
import { INSTANT } from '~/client/domains/portfolio/home-page/hooks/use-reveal';

/** Seconds from the figure's reveal: just after the page has faded in. */
const OPEN_AT = 1.25;
/** The swing hands over to the open door drawn in the screenshot once it has settled. */
const HAND_OFF_AT = OPEN_AT + 1;

/** How much later the phone and caption arrive in a figure whose door opens, so the door gets its own beat. */
export const DOOR_BEAT = 1;

/** The scene renders the open door at -1.88 rad; the swing ends there so the hand-off is seamless. */
const OPEN_ANGLE = -107.7;

/** Pops off its latch and swings out on the hinge, with a little bounce at the end like the real one. */
const doorSwings: Variants = {
	hidden: { rotateY: 0, transition: INSTANT },
	shown: { rotateY: OPEN_ANGLE, transition: { delay: OPEN_AT, type: 'spring', duration: 0.8, bounce: 0.3 } },
};

/** The doorway crop and the swung door both give way to the open door in the screenshot underneath. */
const handsOff: Variants = {
	hidden: { opacity: 1, transition: INSTANT },
	shown: { opacity: 0, transition: { delay: HAND_OFF_AT, duration: 0.25, ease: 'linear' } },
};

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
const sparkFlies: Variants = {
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
			transition: { delay: OPEN_AT + 0.12 + index * 0.015, duration: 0.75, ease: 'easeOut', times: [0, 0.3, 1] },
		};
	},
};

const place = (box: Box): CSSProperties => ({
	left: `${box.left}%`,
	top: `${box.top}%`,
	width: `${box.width}%`,
	height: `${box.height}%`,
});

/** Sparkle width as a percent of the image width. */
const SPARK_SIZE = 1.5;

/**
 * Laid over a wide screenshot that already shows the door open. Until it swings, the doorway crop hides the open door
 * and the door crop sits exactly over its own picture, so the screenshot reads as closed. The swing is drawn in CSS 3D
 * with the render's own focal length and vanishing point (in container units, so it holds at every width).
 */
export const DoorOpens: FC<{ reveal: DoorReveal }> = ({ reveal }) => {
	const { door, doorway, camera } = reveal;
	const center = { x: door.box.left + door.box.width / 2, y: door.box.top + door.box.height / 2 };

	return (
		<div aria-hidden="true" className="pointer-events-none absolute inset-0 [container-type:inline-size]">
			<motion.div variants={handsOff} className="absolute" style={place(doorway.box)}>
				<Image src={doorway.src} alt="" fill unoptimized className="block" />
			</motion.div>
			{/* Fades as a whole: opacity on the 3D door itself would flatten it and show the wrong face. */}
			<motion.div
				variants={handsOff}
				className="absolute inset-0"
				style={{ perspective: `${camera.focal}cqw`, perspectiveOrigin: `${camera.x}% ${camera.y}%` }}
			>
				<motion.div
					variants={doorSwings}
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
					variants={sparkFlies}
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
		</div>
	);
};
