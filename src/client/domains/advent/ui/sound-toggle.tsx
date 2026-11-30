import { motion } from 'framer-motion';
import { SOUND_TOGGLE_ATTRIBUTE } from '~/client/domains/advent/lib/use-advent-audio';

export interface SoundControl {
	on: boolean;
	onToggle(): void;
}

function SpeakerIcon({ on, className }: { on: boolean; className?: string }) {
	return (
		<svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
			<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" stroke="currentColor" strokeLinejoin="round" />
			<path
				d={on ? 'M15.5 9a4.2 4.2 0 010 6M18 6.5a7.8 7.8 0 010 11' : 'M16 9.5l5 5M21 9.5l-5 5'}
				fill="none"
				stroke="currentColor"
				strokeWidth="2"
				strokeLinecap="round"
			/>
		</svg>
	);
}

const TOGGLE_PROPS = { [SOUND_TOGGLE_ATTRIBUTE]: '' };

/** Shared so the button glides between its two homes (calendar and open reader sheet) instead of jumping. */
const TOGGLE_LAYOUT_ID = 'advent-sound-toggle';

/** Round speaker button for the night sky. */
export function SoundToggle({ sound, reducedMotion }: { sound: SoundControl; reducedMotion: boolean }) {
	return (
		<motion.button
			type="button"
			{...TOGGLE_PROPS}
			layoutId={TOGGLE_LAYOUT_ID}
			transition={reducedMotion ? { duration: 0 } : { type: 'spring', damping: 32, stiffness: 300, mass: 0.9 }}
			onClick={sound.onToggle}
			aria-pressed={sound.on}
			aria-label="Sound"
			title={sound.on ? 'Sound on: tap to mute' : 'Sound off: tap for carols'}
			className={`pointer-events-auto flex h-11 w-11 shrink-0 items-center justify-center rounded-full ring-1 backdrop-blur transition-[color,background-color,box-shadow] focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[#f3d68a] ${
				sound.on
					? 'bg-[#f3d68a] text-[#5a1a1e] ring-[#f3d68a] hover:bg-[#f7e2a8]'
					: 'bg-[#0b1638]/70 text-[#fff6e3] ring-[#f3d68a]/50 hover:bg-[#13214d]/80'
			}`}
		>
			<SpeakerIcon on={sound.on} className="h-5 w-5" />
		</motion.button>
	);
}

/**
 * The sound toggle, pinned to the top-right corner (lined up with the header's padding) at all times. While the
 * reader sheet is open it is rendered inside the sheet's dialog so it stays clickable and keyboard-reachable; on wide
 * screens it then sits just left of the side panel (`avoidRight`, in px).
 */
export function FloatingSoundToggle({
	sound,
	reducedMotion,
	avoidRight = 0,
	className = '',
}: {
	sound: SoundControl;
	reducedMotion: boolean;
	avoidRight?: number;
	className?: string;
}) {
	return (
		<div
			className={`pointer-events-none fixed ${avoidRight > 0 ? '' : 'right-4 sm:right-6'} ${className}`}
			style={{
				top: 'calc(env(safe-area-inset-top, 0px) + 14px)',
				right: avoidRight > 0 ? avoidRight + 16 : undefined,
			}}
		>
			<SoundToggle sound={sound} reducedMotion={reducedMotion} />
		</div>
	);
}
