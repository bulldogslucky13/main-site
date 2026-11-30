import {
	ALL_DAYS_BUTTON_CLASS,
	AllDaysLabel,
	CalendarTitle,
	HEADER_LAYOUT_CLASS,
	HEADER_PADDING_TOP,
	SOUND_TOGGLE_SLOT_CLASS,
} from '~/client/domains/advent/ui/calendar-title';

interface LoadingScreenProps {
	/** 0–100, from completed work. */
	percent: number;
	label: string;
	/** The first frame is up: fade out (then the page unmounts this). */
	done: boolean;
}

/**
 * Night-sky cover shown from the server HTML until the first frame of the scene is on screen. The title is laid out
 * exactly like the calendar header underneath it, so the cross-fade only reveals the scene around it.
 */
export function LoadingScreen({ percent, label, done }: LoadingScreenProps) {
	const value = Math.max(0, Math.min(100, Math.round(percent)));
	return (
		<div
			// Reduced motion keeps only a brief fade (set in CSS so the server HTML and hydration agree).
			className={`fixed inset-0 z-[70] bg-[#071030] transition-opacity duration-[600ms] ease-out motion-reduce:duration-[120ms] ${
				done ? 'pointer-events-none opacity-0' : 'opacity-100'
			}`}
			aria-hidden={done}
		>
			<div className={HEADER_LAYOUT_CLASS} style={{ paddingTop: HEADER_PADDING_TOP }} aria-hidden="true">
				<div className="min-w-0 drop-shadow-[0_2px_8px_rgba(0,0,0,0.6)]">
					<CalendarTitle decorative />
				</div>
				{/* Same footprint as the header's buttons, so the title wraps the same way. */}
				<div className="invisible flex shrink-0 items-center gap-2">
					<span className={ALL_DAYS_BUTTON_CLASS}>
						<AllDaysLabel />
					</span>
					<span className={SOUND_TOGGLE_SLOT_CLASS} />
				</div>
			</div>

			<div className="absolute inset-x-0 top-1/2 flex -translate-y-1/2 flex-col items-center px-8">
				<div
					role="progressbar"
					aria-label="Loading Old Time Christmas, an advent calendar"
					aria-valuemin={0}
					aria-valuemax={100}
					aria-valuenow={value}
					aria-valuetext={`${value}%: ${label}`}
					className="h-1.5 w-full max-w-[15rem] overflow-hidden rounded-full bg-white/10 ring-1 ring-[#f3d68a]/25"
				>
					{/* Scaled rather than resized so the fill keeps animating while the main thread is busy. */}
					<div
						className="h-full origin-left rounded-full bg-gradient-to-r from-[#d9a23d] to-[#f7d77c] transition-transform duration-200 ease-out motion-reduce:transition-none"
						style={{ transform: `scaleX(${value / 100})` }}
					/>
				</div>
				<p className="mt-3 flex items-baseline gap-2 text-[14px] text-[#c9d3f5]">
					<span className="font-semibold tabular-nums text-[#f3d68a]">{value}%</span>
					<span role="status" aria-live="polite" className="advent-reading italic">
						{label}
					</span>
				</p>
			</div>
		</div>
	);
}
