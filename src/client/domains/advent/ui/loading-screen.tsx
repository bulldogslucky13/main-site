import { useEffect, useRef } from 'react';
import { planDayUrl } from '~/client/domains/advent/content/plan';
import {
	ALL_DAYS_BUTTON_CLASS,
	AllDaysLabel,
	CalendarTitle,
	HEADER_LAYOUT_CLASS,
	HEADER_PADDING_TOP,
	SOUND_TOGGLE_SLOT_CLASS,
} from '~/client/domains/advent/ui/calendar-title';

export interface LoadFailure {
	/** A retry is in flight. */
	retrying: boolean;
	/** Offer a full page reload as well (retries keep failing). */
	offerReload: boolean;
	onRetry(): void;
	onReload(): void;
}

interface LoadingScreenProps {
	/** 0–100, from completed work. */
	percent: number;
	label: string;
	/** The first frame is up: fade out (then the page unmounts this). */
	done: boolean;
	/** The calendar code could not be downloaded: show a way to retry instead of the progress bar. */
	failure?: LoadFailure | null;
}

const DAYS = Array.from({ length: 25 }, (_, index) => index + 1);

const PILL_BUTTON_CLASS =
	'flex min-h-[44px] items-center rounded-full px-5 text-[15px] font-semibold text-[#fff6e3] ring-1 transition focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[#f3d68a]';

function LoadError({ retrying, offerReload, onRetry, onReload }: LoadFailure) {
	const retryRef = useRef<HTMLButtonElement>(null);
	// Move keyboard focus to the way out as soon as the error appears.
	useEffect(() => {
		retryRef.current?.focus();
	}, []);
	return (
		<div className="flex w-full max-w-xs flex-col items-center text-center">
			<p role="alert" className="advent-reading text-[17px] italic leading-snug text-[#fff6e3]">
				We couldn’t load the calendar. Check your connection and try again.
			</p>
			<div className="mt-4 flex flex-wrap justify-center gap-2">
				<button
					ref={retryRef}
					type="button"
					// aria-disabled (not disabled) keeps focus on the button while a retry is in flight.
					aria-disabled={retrying}
					onClick={() => {
						if (!retrying) {
							onRetry();
						}
					}}
					className={`${PILL_BUTTON_CLASS} bg-[#a3212a] ring-[#e0b45a] hover:bg-[#8e1b24] ${retrying ? 'opacity-70' : ''}`}
				>
					{retrying ? 'Trying again…' : 'Try again'}
				</button>
				{offerReload ? (
					<button
						type="button"
						onClick={onReload}
						className={`${PILL_BUTTON_CLASS} bg-[#0b1638]/70 ring-[#f3d68a]/50 hover:bg-[#13214d]/80`}
					>
						Reload the page
					</button>
				) : null}
			</div>
			<nav aria-label="Devotionals on the Bible App" className="mt-7">
				<p className="text-[13px] text-[#c9d3f5]">Or read a day’s devotional on the Bible App:</p>
				<ol className="mt-2.5 grid grid-cols-5 gap-1.5">
					{DAYS.map((day) => (
						<li key={day}>
							<a
								href={planDayUrl(day)}
								target="_blank"
								rel="noopener noreferrer"
								aria-label={`December ${day} (opens bible.com)`}
								className="flex h-10 w-10 items-center justify-center rounded-full text-[14px] font-semibold tabular-nums text-[#f3d68a] ring-1 ring-[#f3d68a]/40 transition hover:bg-white/10 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[#f3d68a]"
							>
								{day}
							</a>
						</li>
					))}
				</ol>
			</nav>
		</div>
	);
}

/**
 * Night-sky cover shown from the server HTML until the first frame of the scene is on screen. The title is laid out
 * exactly like the calendar header underneath it, so the cross-fade only reveals the scene around it.
 */
export function LoadingScreen({ percent, label, done, failure = null }: LoadingScreenProps) {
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
				{failure ? (
					<LoadError {...failure} />
				) : (
					<>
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
					</>
				)}
			</div>
		</div>
	);
}
