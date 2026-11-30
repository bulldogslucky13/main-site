/*
 * The calendar header's building blocks, shared with the loading screen so the title sits in exactly the same place
 * before and after the scene loads. Kept free of heavy imports: the page renders the loading screen up front.
 */

export const HEADER_LAYOUT_CLASS = 'flex items-start justify-between gap-3 px-4 sm:px-6';
export const HEADER_PADDING_TOP = 'calc(env(safe-area-inset-top, 0px) + 14px)';
export const ALL_DAYS_BUTTON_CLASS =
	'flex min-h-[44px] shrink-0 items-center gap-2 rounded-full bg-[#0b1638]/70 px-4 text-[14px] font-semibold text-[#fff6e3] ring-1 ring-[#f3d68a]/50 backdrop-blur';
/** Size of the gap the header leaves for the sound toggle in the top-right corner. */
export const SOUND_TOGGLE_SLOT_CLASS = 'h-11 w-11 shrink-0';

/** Eyebrow, title and subtitle. `decorative` renders the title as plain text (the loading screen's copy). */
export function CalendarTitle({ decorative = false }: { decorative?: boolean }) {
	const Title = decorative ? 'p' : 'h1';
	return (
		<>
			<p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-[#f3d68a]">An Advent Calendar</p>
			<Title className="advent-display text-[27px] font-semibold leading-[1.05] text-[#fff6e3] sm:text-[32px]">
				Old Time Christmas
				{decorative ? null : <span className="sr-only"> — An Advent Calendar</span>}
			</Title>
			<p className="mt-0.5 text-[13px] italic text-[#c9d3f5] advent-reading sm:text-[14px]">
				Old Testament promises kept
			</p>
		</>
	);
}

export function AllDaysLabel() {
	return (
		<>
			<svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
				<path d="M4 6h16M4 12h16M4 18h16" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
			</svg>
			All days
		</>
	);
}
