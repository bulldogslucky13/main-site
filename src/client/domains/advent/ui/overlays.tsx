import { forwardRef, type JSX } from 'react';
import type { SeasonState } from '~/client/domains/advent/lib/unlock';
import { StarGlyph } from '~/client/domains/advent/ui/ornaments';
import { SoundControl, SoundNudge, SoundToggle } from '~/client/domains/advent/ui/sound-toggle';

interface HeaderProps {
	hidden: boolean;
	previewLabel: string | null;
	onShowList(): void;
	/** Null when audio is unavailable (the toggle is hidden). */
	sound: SoundControl | null;
	showSoundNudge: boolean;
	onDismissSoundNudge(): void;
}

export const CalendarHeader = forwardRef<HTMLElement, HeaderProps>(function CalendarHeader(
	{ hidden, previewLabel, onShowList, sound, showSoundNudge, onDismissSoundNudge },
	ref,
) {
	return (
		<header
			ref={ref}
			className={`pointer-events-none fixed inset-x-0 top-0 z-20 flex items-start justify-between gap-3 px-4 transition-opacity duration-300 sm:px-6 ${
				hidden ? 'opacity-0' : 'opacity-100'
			}`}
			style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 14px)' }}
			aria-hidden={hidden}
		>
			<div className="min-w-0 drop-shadow-[0_2px_8px_rgba(0,0,0,0.6)]">
				<p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-[#f3d68a]">An Advent Calendar</p>
				<h1 className="advent-display text-[27px] font-semibold leading-[1.05] text-[#fff6e3] sm:text-[32px]">
					Old Time Christmas
					<span className="sr-only"> — An Advent Calendar</span>
				</h1>
				<p className="mt-0.5 text-[13px] italic text-[#c9d3f5] advent-reading sm:text-[14px]">
					Old Testament promises kept
				</p>
				{previewLabel ? (
					<p className="mt-1.5 inline-block rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#f3d68a] ring-1 ring-[#f3d68a]/40">
						{previewLabel}
					</p>
				) : null}
			</div>
			<div className="flex shrink-0 flex-col items-end gap-2 sm:flex-row-reverse sm:items-center">
				<button
					type="button"
					onClick={onShowList}
					tabIndex={hidden ? -1 : 0}
					className="pointer-events-auto flex min-h-[44px] shrink-0 items-center gap-2 rounded-full bg-[#0b1638]/70 px-4 text-[14px] font-semibold text-[#fff6e3] ring-1 ring-[#f3d68a]/50 backdrop-blur transition hover:bg-[#13214d]/80 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[#f3d68a]"
				>
					<svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
						<path d="M4 6h16M4 12h16M4 18h16" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
					</svg>
					All days
				</button>
				{sound ? (
					<div className="relative">
						<SoundToggle sound={sound} tabIndex={hidden ? -1 : 0} />
						{showSoundNudge && !hidden ? <SoundNudge onDismiss={onDismissSoundNudge} /> : null}
					</div>
				) : null}
			</div>
		</header>
	);
});

interface FooterProps {
	season: SeasonState;
	showHint: boolean;
	hidden: boolean;
}

function hintText(season: SeasonState): string {
	if (season.today !== null) {
		return season.today === 25 ? 'Merry Christmas! Tap the golden door' : 'Tap today’s glowing door';
	}
	return 'Tap the golden door, or any door you like';
}

/** Bottom message: first-visit hint, Advent countdown, or a Christmastide greeting. */
export const CalendarFooter = forwardRef<HTMLDivElement, FooterProps>(function CalendarFooter(
	{ season, showHint, hidden },
	ref,
) {
	let content: JSX.Element | null = null;
	if (season.phase === 'waiting' && !season.forcedUnlock) {
		const days = season.daysUntilAdvent ?? 0;
		content = (
			<div className="rounded-2xl bg-[#0b1638]/75 px-5 py-3 text-center ring-1 ring-[#f3d68a]/40 backdrop-blur">
				<p className="advent-display text-[19px] font-semibold text-[#fff6e3]">Advent begins December 1</p>
				<p className="text-[14px] text-[#c9d3f5]">
					{days <= 1 ? 'The first door opens tomorrow.' : `${days} days to go. The doors are waiting.`}
				</p>
			</div>
		);
	} else if (showHint && season.featuredDay !== null) {
		content = (
			<p className="advent-hint flex items-center gap-2 rounded-full bg-[#0b1638]/75 px-5 py-2.5 text-[15px] font-semibold text-[#fff6e3] ring-1 ring-[#f3d68a]/50 backdrop-blur">
				<StarGlyph className="advent-twinkle h-4 w-4 text-[#f3d68a]" />
				{hintText(season)}
			</p>
		);
	} else if (season.phase === 'christmastide') {
		content = (
			<p className="rounded-full bg-[#0b1638]/60 px-4 py-2 text-[13px] text-[#f3e7c6] ring-1 ring-white/10 backdrop-blur">
				Merry Christmas! All 25 doors are open.
			</p>
		);
	}
	return (
		<div
			ref={ref}
			className={`pointer-events-none fixed inset-x-0 bottom-0 z-20 flex justify-center px-4 transition-opacity duration-300 ${
				hidden || !content ? 'opacity-0' : 'opacity-100'
			}`}
			style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 16px)' }}
			aria-live="polite"
		>
			{content}
		</div>
	);
});

export function Toast({ message, id }: { message: string | null; id: number }) {
	return (
		<div
			className="pointer-events-none fixed inset-x-0 z-30 flex justify-center px-4"
			style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 84px)' }}
			role="status"
			aria-live="polite"
		>
			{message ? (
				<p
					key={id}
					className="advent-toast flex items-center gap-2 rounded-full bg-[#fbf6ec] px-5 py-2.5 text-[15px] font-semibold text-[#5a1a1e] shadow-[0_10px_30px_rgba(0,0,0,0.4)]"
				>
					<svg viewBox="0 0 24 24" className="h-4 w-4 text-[#a3212a]" aria-hidden="true">
						<path
							d="M7 10V8a5 5 0 0110 0v2M6 10h12v10H6z"
							fill="none"
							stroke="currentColor"
							strokeWidth="2.2"
							strokeLinejoin="round"
						/>
					</svg>
					{message}
				</p>
			) : null}
		</div>
	);
}

/** One-time hint above the focused pup, inside the part of the screen the reader sheet leaves uncovered. */
export function PupHint({ visible, area }: { visible: boolean; area: { left: number; width: number } }) {
	if (!visible) {
		return null;
	}
	return (
		<div
			className="pointer-events-none fixed z-30 flex justify-center px-4"
			style={{ top: 'calc(env(safe-area-inset-top, 0px) + 12px)', left: area.left, width: area.width }}
			aria-hidden="true"
		>
			<p className="advent-fade-in advent-hint flex items-center gap-2 rounded-full bg-[#0b1638]/80 px-4 py-2 text-[14px] font-semibold text-[#fff6e3] ring-1 ring-[#f3d68a]/50 backdrop-blur">
				<PawGlyph className="h-4 w-4 text-[#f3d68a]" />
				Tap the pup!
				<span className="font-normal text-[#c9d3f5]">Drag to turn</span>
			</p>
		</div>
	);
}

export function PawGlyph({ className }: { className?: string }) {
	return (
		<svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
			<ellipse cx="12" cy="15.5" rx="5" ry="4.3" fill="currentColor" />
			<ellipse cx="5.2" cy="10" rx="2" ry="2.7" transform="rotate(-20 5.2 10)" fill="currentColor" />
			<ellipse cx="9.4" cy="6.2" rx="2" ry="2.7" transform="rotate(-6 9.4 6.2)" fill="currentColor" />
			<ellipse cx="14.6" cy="6.2" rx="2" ry="2.7" transform="rotate(6 14.6 6.2)" fill="currentColor" />
			<ellipse cx="18.8" cy="10" rx="2" ry="2.7" transform="rotate(20 18.8 10)" fill="currentColor" />
		</svg>
	);
}
