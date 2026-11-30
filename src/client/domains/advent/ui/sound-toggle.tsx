import { motion } from 'framer-motion';
import type { ReactNode } from 'react';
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

/** Size of the gap the calendar header leaves for the toggle in the top-right corner. */
export const SOUND_TOGGLE_SLOT_CLASS = 'h-11 w-11 shrink-0';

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
	nudge = null,
}: {
	sound: SoundControl;
	reducedMotion: boolean;
	avoidRight?: number;
	className?: string;
	nudge?: ReactNode;
}) {
	return (
		<div
			className={`pointer-events-none fixed ${avoidRight > 0 ? '' : 'right-4 sm:right-6'} ${className}`}
			style={{
				top: 'calc(env(safe-area-inset-top, 0px) + 14px)',
				right: avoidRight > 0 ? avoidRight + 16 : undefined,
			}}
		>
			<div className="relative">
				<SoundToggle sound={sound} reducedMotion={reducedMotion} />
				{nudge}
			</div>
		</div>
	);
}

/** One-time speech bubble under the sound toggle. */
export function SoundNudge({ onDismiss }: { onDismiss(): void }) {
	return (
		<div className="advent-fade-in pointer-events-auto absolute right-0 top-full mt-2.5 flex items-center gap-1 whitespace-nowrap rounded-full bg-[#fbf6ec] py-1 pl-3.5 pr-1 text-[13px] font-semibold text-[#5a1a1e] shadow-[0_8px_24px_rgba(0,0,0,0.35)]">
			<span
				className="absolute -top-1.5 right-4 h-3 w-3 rotate-45 rounded-[2px] bg-[#fbf6ec]"
				aria-hidden="true"
			/>
			<span className="relative">Turn on sound for carols</span>
			<button
				type="button"
				onClick={onDismiss}
				aria-label="Dismiss sound tip"
				className="relative flex h-8 w-8 items-center justify-center rounded-full text-[#8a6a4a] transition hover:bg-[#efe3cb] focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[#b8862f]"
			>
				<svg viewBox="0 0 24 24" className="h-3.5 w-3.5" aria-hidden="true">
					<path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
				</svg>
			</button>
		</div>
	);
}
