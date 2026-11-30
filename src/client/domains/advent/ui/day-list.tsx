import { Close, Content, Description, Overlay, Portal, Root, Title } from '@radix-ui/react-dialog';
import { formatDecemberDay, isDayUnlocked, SeasonState } from '~/client/domains/advent/lib/unlock';
import type { AdventDay } from '~/client/domains/advent/types';
import { StarGlyph } from '~/client/domains/advent/ui/ornaments';

interface DayListProps {
	days: readonly AdventDay[];
	season: SeasonState;
	opened: ReadonlySet<number>;
	onSelect(day: number): void;
	tone?: 'dark' | 'light';
}

/** Accessible, non-3D list of every day. Used in the "All days" panel and as the fallback when WebGL fails. */
export function DayList({ days, season, opened, onSelect, tone = 'light' }: DayListProps) {
	const dark = tone === 'dark';
	return (
		<ol className="grid gap-2" aria-label="Advent days">
			{days.map((entry) => {
				const unlocked = isDayUnlocked(season, entry.day);
				const isToday = season.today === entry.day;
				const wasOpened = opened.has(entry.day);
				const badge = (
					<span
						className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[17px] font-bold advent-display ${
							entry.day === 25
								? 'bg-gradient-to-br from-[#f7d77c] to-[#d9a23d] text-[#5a1a1e]'
								: unlocked
								? 'bg-[#a3212a] text-[#fff6e3]'
								: dark
								? 'bg-white/10 text-white/60'
								: 'bg-[#e9dcc3] text-[#8a7560]'
						}`}
						aria-hidden="true"
					>
						{entry.day}
					</span>
				);
				if (!unlocked) {
					return (
						<li
							key={entry.day}
							className={`flex min-h-[56px] items-center gap-3 rounded-2xl px-3 py-2 ${
								dark ? 'bg-white/5 text-white/60' : 'bg-[#f3ead8] text-[#8a7560]'
							}`}
						>
							{badge}
							<span className="text-[15px]">
								<span className="sr-only">{formatDecemberDay(entry.day)}: </span>
								Opens {formatDecemberDay(entry.day)}
							</span>
							<svg viewBox="0 0 24 24" className="ml-auto h-4 w-4 opacity-70" aria-hidden="true">
								<path
									d="M7 10V8a5 5 0 0110 0v2M6 10h12v10H6z"
									fill="none"
									stroke="currentColor"
									strokeWidth="2"
								/>
							</svg>
						</li>
					);
				}
				return (
					<li key={entry.day}>
						<button
							type="button"
							onClick={() => onSelect(entry.day)}
							className={`flex min-h-[56px] w-full items-center gap-3 rounded-2xl px-3 py-2 text-left transition focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[#e0b45a] ${
								dark ? 'bg-white/10 text-white hover:bg-white/15' : 'bg-white text-[#2a1d16] hover:bg-[#fff8ea]'
							} ${isToday ? 'ring-2 ring-[#e0b45a]' : ''}`}
						>
							{badge}
							<span className="min-w-0 flex-1">
								<span
									className={`block text-[11px] font-bold uppercase tracking-[0.14em] ${
										dark ? 'text-[#f3d68a]' : 'text-[#a3212a]'
									}`}
								>
									{formatDecemberDay(entry.day)}
									{isToday ? ' · Today' : ''}
								</span>
								<span className="block truncate text-[16px] font-semibold advent-display">{entry.title}</span>
							</span>
							{wasOpened ? (
								<span className="text-[#c9963c]" title="Opened">
									<StarGlyph className="h-4 w-4" />
									<span className="sr-only">(opened)</span>
								</span>
							) : null}
						</button>
					</li>
				);
			})}
		</ol>
	);
}

interface DayListDialogProps extends DayListProps {
	open: boolean;
	onOpenChange(open: boolean): void;
	/** Reopen the welcome card from a quiet link in the panel's footer. */
	onAbout?(): void;
}

export function DayListDialog({ open, onOpenChange, onAbout, ...listProps }: DayListDialogProps) {
	return (
		<Root open={open} onOpenChange={onOpenChange}>
			<Portal>
				<Overlay className="advent-fade-in fixed inset-0 z-40 bg-[#040920]/60" />
				<Content className="advent-slide-in fixed bottom-0 right-0 top-0 z-50 flex w-full max-w-sm flex-col bg-[#fbf6ec] text-[#2a1d16] shadow-2xl focus:outline-hidden sm:rounded-l-[28px]">
					<div
						className="flex items-start justify-between gap-3 px-5 pb-3"
						style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 20px)' }}
					>
						<div>
							<Title className="advent-display text-[24px] font-semibold">All 25 days</Title>
							<Description className="mt-1 text-[14px] text-[#6b5848]">
								Open any unlocked day to read its devotional.
							</Description>
						</div>
						<Close asChild>
							<button
								type="button"
								aria-label="Close day list"
								className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#efe3cb] text-[#5a1a1e] hover:bg-[#e6d5b4] focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[#b8862f]"
							>
								<svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
									<path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
								</svg>
							</button>
						</Close>
					</div>
					<div
						className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4"
						style={{ paddingBottom: onAbout ? 16 : 'calc(env(safe-area-inset-bottom, 0px) + 20px)' }}
					>
						<DayList {...listProps} />
					</div>
					{onAbout ? (
						<div
							className="flex shrink-0 justify-center border-t border-[#e3cfa4] px-4 pt-1"
							style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 6px)' }}
						>
							<button
								type="button"
								onClick={onAbout}
								className="flex min-h-[44px] items-center gap-2 rounded-full px-4 text-[14px] font-semibold text-[#6b5848] transition hover:bg-[#efe3cb] hover:text-[#5a1a1e] focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[#b8862f]"
							>
								<StarGlyph className="h-3.5 w-3.5 text-[#c9963c]" />
								About this calendar
							</button>
						</div>
					) : null}
				</Content>
			</Portal>
		</Root>
	);
}
