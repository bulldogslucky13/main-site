import { motion, Variants } from 'framer-motion';
import Image from 'next/image';
import React, { FC, ReactNode } from 'react';
import { Detail, DetailProps } from '~/client/domains/portfolio/home-page/components/details/types';
import { INSTANT } from '~/client/domains/portfolio/home-page/hooks/use-reveal';

/** The app's own icon, cropped from the phone screenshot with its rounded corners. */
const ICON = '/work/web/holy-nudge-icon.png';

/** The leader's greeting from the phone screenshot, as the morning nudge would say it. */
const MESSAGE = '3 students would love to hear from you.';

/** Seconds after the phone settles before the nudge arrives, and how long the banner stays down. */
const LEAD = 0.1;
const HOLD = 1.1;
const LEAVE = 0.3;

/** Drops in from above the screen like an iOS banner: quick, with a touch of give at the end. */
const bannerDrops = (at: number): Variants => ({
	hidden: { y: '-140%', transition: INSTANT },
	shown: { y: '0%', transition: { delay: at, type: 'spring', duration: 0.45, bounce: 0.2 } },
});

/**
 * Slides back up out of the screen once it has been read. Nested inside the drop, so the final pose (dropped, then
 * lifted away) is the plain screenshot: that is what renders on the server, without JS and with reduced motion.
 */
const bannerLeaves = (at: number): Variants => ({
	hidden: { y: '0%', opacity: 1, transition: INSTANT },
	shown: {
		y: '-140%',
		opacity: 0,
		transition: {
			y: { delay: at + HOLD, duration: LEAVE, ease: [0.4, 0, 1, 1] },
			opacity: { delay: at + HOLD + LEAVE / 2, duration: LEAVE / 2, ease: 'linear' },
		},
	},
});

/** The haptic tap as the banner lands: a few pixels side to side, in percent of the phone so it scales with it. */
const phoneBuzzes = (at: number): Variants => ({
	hidden: { x: '0%', transition: INSTANT },
	shown: {
		x: ['0%', '-1.4%', '1.4%', '-1%', '0.5%', '0%'],
		transition: { delay: at + 0.04, duration: 0.3, ease: 'linear' },
	},
});

/** iOS draws notifications in the system font, whatever the app uses. */
const SYSTEM_FONT = '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", system-ui, sans-serif';

/**
 * A light iOS notification over the top of the phone's screen. It stays light in the dark page theme because it is
 * part of the phone, whose screenshot is light. Sized in `cqw` of the screen (about 1.35x a real banner's proportions
 * so the words stay readable on a phone drawn 100 to 150px wide).
 */
const Banner: FC<DetailProps> = ({ timing }) => {
	const at = timing.phoneLanded + LEAD;

	return (
		<motion.div variants={bannerDrops(at)} className="absolute inset-x-[2.5cqw] top-[2.5cqw]">
			<motion.div
				variants={bannerLeaves(at)}
				className="flex items-start gap-[3cqw] rounded-[6cqw] bg-[rgba(250,250,250,0.86)] p-[3.4cqw] text-[#1c1c1e] shadow-[0_1cqw_4cqw_rgba(22,18,15,0.22),0_0_0_0.3cqw_rgba(22,18,15,0.05)] backdrop-blur-[3cqw]"
				style={{ fontFamily: SYSTEM_FONT }}
			>
				<Image src={ICON} alt="" width={76} height={76} unoptimized className="block size-[12cqw] shrink-0" />
				<div className="min-w-0 flex-1 text-[5.2cqw] leading-[1.25]">
					<div className="flex items-baseline justify-between gap-[2cqw]">
						<span className="truncate font-semibold">Holy Nudge</span>
						<span className="shrink-0 text-[4.4cqw] text-[#8a8a8e]">now</span>
					</div>
					<p className="text-balance">{MESSAGE}</p>
				</div>
			</motion.div>
		</motion.div>
	);
};

const Buzz: FC<DetailProps & { children: ReactNode }> = ({ timing, children }) => (
	<motion.div variants={phoneBuzzes(timing.phoneLanded + LEAD)}>{children}</motion.div>
);

/**
 * Holy Nudge: the gentle push itself. Once the phone is set down it buzzes once and the morning's notification drops
 * over the top of its screen, holds for a moment, then slides back up. Only the caption waits for it.
 */
export const nudge: Detail = {
	beat: 1.4,
	after: 'phone',
	Phone: Banner,
	PhoneWrap: Buzz,
};
