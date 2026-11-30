import { Close, Content, Description, Overlay, Portal, Root, Title } from '@radix-ui/react-dialog';
import { AnimatePresence, motion, useTransform } from 'framer-motion';
import { useEffect, useId, useRef } from 'react';
import type { BottomSheetMetrics, SheetLayout } from '~/client/domains/advent/lib/sheet-layout';
import { formatDecemberDay } from '~/client/domains/advent/lib/unlock';
import { useSheetDetents } from '~/client/domains/advent/lib/use-sheet-detents';
import type { AdventDay } from '~/client/domains/advent/types';
import { Divider, HollySprig } from '~/client/domains/advent/ui/ornaments';
import { PawGlyph } from '~/client/domains/advent/ui/overlays';
import { PassageSection } from '~/client/domains/advent/ui/passage-section';
import { FloatingSoundToggle, SoundControl } from '~/client/domains/advent/ui/sound-toggle';

/** Latest thing the pup did, announced politely. */
export type PupAnnouncement = { id: number; text: string } | null;

export interface ReaderSheetProps {
	day: AdventDay | null;
	open: boolean;
	layout: SheetLayout;
	sideWidth: number;
	/** Pixel sizes of the phone bottom sheet, measured from the visible viewport. */
	sheetMetrics: BottomSheetMetrics;
	prevDay: number | null;
	nextDay: number | null;
	reducedMotion: boolean;
	onNavigate(day: number): void;
	onClose(): void;
	pupAnnouncement: PupAnnouncement;
	/** The calendar's sound toggle, carried into the dialog while it is open. Null when audio is unavailable. */
	sound: SoundControl | null;
	/** Pointer presses on the pup must not dismiss the sheet. */
	isPupPointer(event: PointerEvent): boolean;
	/** Live top edge of the phone sheet (px from the top of the screen) as it moves, or null once it has gone. */
	onSheetCover?(top: number | null): void;
	/** The phone sheet was pulled up over the pup (true) or let back down to its peek (false). */
	onExpandedChange?(expanded: boolean): void;
}

const PLAN_NAME = 'Old Time Christmas: Old Testament Promises Kept';

function NavButton({
	day,
	direction,
	onNavigate,
}: {
	day: number | null;
	direction: 'prev' | 'next';
	onNavigate(day: number): void;
}) {
	if (day === null) {
		return <span className="flex-1" />;
	}
	const label = direction === 'prev' ? `Previous day: ${formatDecemberDay(day)}` : `Next day: ${formatDecemberDay(day)}`;
	return (
		<button
			type="button"
			onClick={() => onNavigate(day)}
			aria-label={label}
			className={`flex min-h-[52px] flex-1 items-center gap-2 rounded-2xl border border-[#e3cfa4] bg-white/60 px-4 text-[15px] font-semibold text-[#5a1a1e] transition hover:bg-white focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[#b8862f] ${
				direction === 'next' ? 'justify-end text-right' : ''
			}`}
		>
			{direction === 'prev' ? <span aria-hidden="true">←</span> : null}
			<span>
				<span className="block text-[11px] font-bold uppercase tracking-[0.14em] text-[#a3212a]">
					{direction === 'prev' ? 'Previous' : 'Next'}
				</span>
				Dec {day}
			</span>
			{direction === 'next' ? <span aria-hidden="true">→</span> : null}
		</button>
	);
}

export function ReaderSheet({
	day,
	open,
	layout,
	sideWidth,
	sheetMetrics,
	prevDay,
	nextDay,
	reducedMotion,
	onNavigate,
	onClose,
	pupAnnouncement,
	sound,
	isPupPointer,
	onSheetCover,
	onExpandedChange,
}: ReaderSheetProps) {
	const scrollRef = useRef<HTMLDivElement>(null);
	const titleRef = useRef<HTMLHeadingElement>(null);
	const handleRef = useRef<HTMLButtonElement>(null);
	const scrollId = useId();
	const dayNumber = day?.day ?? null;
	const isOpen = open && day !== null;
	const isBottom = layout === 'bottom';

	const sheet = useSheetDetents({
		enabled: isOpen && isBottom,
		metrics: sheetMetrics,
		reducedMotion,
		dayKey: dayNumber,
		onDismiss: onClose,
		onCover: onSheetCover,
	});
	const expanded = isOpen && isBottom && sheet.detent === 'full';
	useEffect(() => {
		onExpandedChange?.(expanded);
	}, [expanded, onExpandedChange]);
	// The "see the pup" pill fades in as the sheet nears the top.
	const pillOpacity = useTransform(sheet.y, [0, Math.max(1, sheetMetrics.peekOffset * 0.5)], [1, 0]);

	useEffect(() => {
		scrollRef.current?.scrollTo({ top: 0 });
	}, [dayNumber]);

	const setScrollElement = (element: HTMLDivElement | null) => {
		scrollRef.current = element;
		sheet.scrollRef(element);
	};

	const showPup = () => {
		// The pill goes inert at the peek, so hand focus to the sheet's handle (now "Read more") first.
		handleRef.current?.focus({ preventScroll: true });
		sheet.snapTo('peek');
	};

	const sheetTransition = reducedMotion
		? { duration: 0.01 }
		: { type: 'spring' as const, damping: 32, stiffness: 300, mass: 0.9 };

	return (
		<Root open={isOpen} onOpenChange={(next) => (next ? undefined : onClose())}>
			<AnimatePresence>
				{open && day ? (
					<Portal forceMount>
						<Overlay forceMount asChild>
							<motion.div
								key="advent-reader-overlay"
								className="fixed inset-0 z-40"
								style={{
									// Let taps through to the 3D pup above the sheet; outside taps still dismiss via the
									// dialog's pointer-down-outside handling.
									pointerEvents: 'none',
									background: isBottom
										? 'linear-gradient(to bottom, rgba(4,9,30,0) 0%, rgba(4,9,30,0.05) 30%, rgba(4,9,30,0.55) 100%)'
										: 'linear-gradient(to right, rgba(4,9,30,0) 30%, rgba(4,9,30,0.5) 100%)',
								}}
								initial={{ opacity: 0 }}
								animate={{ opacity: 1 }}
								exit={{ opacity: 0 }}
								transition={{ duration: reducedMotion ? 0.01 : 0.3 }}
							/>
						</Overlay>
						<Content
							forceMount
							asChild
							onOpenAutoFocus={(event) => {
								event.preventDefault();
								titleRef.current?.focus();
							}}
							onPointerDownOutside={(event) => {
								// Expanded, a tap on the sliver of scene above the sheet brings the pup back into view.
								if (expanded) {
									event.preventDefault();
									sheet.snapTo('peek');
									return;
								}
								if (isPupPointer(event.detail.originalEvent)) {
									event.preventDefault();
								}
							}}
						>
							{/*
							  The dialog spans the viewport but lets taps through (only the sheet and the sound toggle take
							  them), so the sound toggle can live inside it: clickable, inside the focus trap and not hidden
							  from assistive tech while the sheet is open.
							*/}
							<div className="fixed inset-0 z-50 focus:outline-hidden" style={{ pointerEvents: 'none' }}>
								{isBottom ? (
									<motion.button
										key="advent-see-pup"
										type="button"
										onClick={showPup}
										// Only usable while the sheet covers the pup; it fades in as the sheet rises.
										inert={!expanded}
										aria-controls={scrollId}
										className="fixed left-4 z-[60] flex min-h-[44px] items-center gap-2 rounded-full bg-[#0b1638]/75 pl-3 pr-4 text-[14px] font-semibold text-[#fff6e3] ring-1 ring-[#f3d68a]/50 backdrop-blur transition-colors hover:bg-[#13214d]/85 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[#f3d68a] sm:left-6"
										style={{
											top: 'calc(env(safe-area-inset-top, 0px) + 14px)',
											opacity: pillOpacity,
											pointerEvents: expanded ? 'auto' : 'none',
										}}
										exit={{ opacity: 0, transition: { duration: reducedMotion ? 0 : 0.15 } }}
									>
										<PawGlyph className="h-4 w-4 text-[#f3d68a]" />
										See the pup
									</motion.button>
								) : null}
								<motion.div
									key="advent-reader"
									ref={isBottom ? sheet.sheetRef : undefined}
									className={`pointer-events-auto fixed z-50 flex flex-col overflow-hidden bg-[#fbf6ec] text-[#2a1d16] shadow-[0_-12px_50px_rgba(0,0,0,0.45)] focus:outline-hidden ${
										isBottom
											? 'inset-x-0 bottom-0 mx-auto max-w-2xl rounded-t-[28px]'
											: 'bottom-0 right-0 top-0 rounded-l-[28px]'
									}`}
									style={
										// `clip` (unlike `hidden`) cannot be scrolled by focus or scrollIntoView. The phone sheet is
										// sized in px from the visible viewport and moved between its detents by `y`.
										isBottom
											? {
													height: sheetMetrics.fullHeight,
													overflow: 'clip',
													y: sheet.y,
													overscrollBehavior: 'contain',
												}
											: { width: sideWidth, overflow: 'clip' }
									}
									initial={isBottom ? false : { x: '100%' }}
									animate={isBottom ? undefined : { x: 0 }}
									exit={isBottom ? { y: sheet.hiddenY } : { x: '100%' }}
									transition={sheetTransition}
								>
									{/* Candy-stripe and gold trim along the top edge. */}
									<div
										className="h-[7px] w-full shrink-0"
										aria-hidden="true"
										style={{
											background:
												'repeating-linear-gradient(135deg, #b81b28 0 10px, #fbf6ec 10px 20px, #1f6243 20px 30px, #fbf6ec 30px 40px)',
										}}
									/>
									<div
										className={`relative shrink-0 px-6 pb-3 ${
											isBottom ? 'cursor-grab touch-none select-none pt-0 active:cursor-grabbing' : 'pt-2'
										}`}
										onPointerDown={isBottom ? sheet.onHeaderPointerDown : undefined}
									>
										{isBottom ? (
											// The grabber is a real button: tap (or Enter) to switch between watching the pup and reading.
											<button
												ref={handleRef}
												type="button"
												onClick={sheet.toggle}
												aria-expanded={expanded}
												aria-controls={scrollId}
												aria-label={expanded ? 'Show the pup' : 'Read more'}
												title={expanded ? 'Show the pup' : 'Read more'}
												className="group relative mx-auto flex h-7 w-32 items-center justify-center rounded-full focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[#b8862f] before:absolute before:-inset-x-2 before:-top-2 before:-bottom-1 before:content-['']"
											>
												<span
													className="h-1.5 w-11 rounded-full bg-[#d8c6a4] transition-colors group-hover:bg-[#bfa77c]"
													aria-hidden="true"
												/>
											</button>
										) : (
											<div className="h-3" aria-hidden="true" />
										)}
										<div className="flex items-center gap-2 pr-12">
											<HollySprig className="h-5 w-9 shrink-0" />
											<p className="text-[12px] font-bold uppercase tracking-[0.18em] text-[#a3212a]">
												{formatDecemberDay(day.day)}
											</p>
										</div>
										<Title asChild>
											<h2
												ref={titleRef}
												tabIndex={-1}
												className="advent-display mt-1 pr-10 text-[26px] font-semibold leading-[1.12] text-[#2a1d16] focus:outline-hidden sm:text-[32px]"
											>
												{day.title}
											</h2>
										</Title>
										<Description className="advent-reading mt-0.5 text-[16px] italic text-[#6b4a2f] sm:text-[17px]">
											{day.theme}
										</Description>
										<p className="sr-only" aria-live="polite">
											{pupAnnouncement ? <span key={pupAnnouncement.id}>{pupAnnouncement.text}</span> : null}
										</p>
										<Close asChild>
											<button
												type="button"
												aria-label="Close devotional"
												className="absolute right-3 top-4 flex h-11 w-11 items-center justify-center rounded-full bg-[#efe3cb] text-[#5a1a1e] transition hover:bg-[#e6d5b4] focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[#b8862f]"
											>
												<svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
													<path
														d="M6 6l12 12M18 6L6 18"
														stroke="currentColor"
														strokeWidth="2.4"
														strokeLinecap="round"
													/>
												</svg>
											</button>
										</Close>
									</div>

									<div
										ref={setScrollElement}
										id={scrollId}
										className={`min-h-0 flex-1 overscroll-contain px-6 ${
											// At its peek the phone sheet's text does not scroll: dragging it pulls the sheet up instead.
											isBottom && !expanded ? 'overflow-y-hidden' : 'overflow-y-auto'
										}`}
										style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 28px)' }}
									>
										<div className="h-px w-full bg-gradient-to-r from-transparent via-[#d9b36a] to-transparent" />
										<h3 className="mb-3 mt-5 text-[12px] font-bold uppercase tracking-[0.2em] text-[#9b7a3a]">
											Scripture
										</h3>
										<PassageSection day={day.day} references={day.references} />

										<Divider />

										<h3 className="mb-3 text-[12px] font-bold uppercase tracking-[0.2em] text-[#9b7a3a]">
											Devotional
										</h3>
										<div className="advent-reading text-[18px] leading-[1.75] text-[#2a1d16]">
											{day.body && day.body.length > 0 ? (
												day.body.map((paragraph, index) => (
													<p key={index} className="mb-4 last:mb-0">
														{paragraph}
													</p>
												))
											) : (
												<p className="text-[19px] italic leading-[1.7]">{day.teaser}</p>
											)}
										</div>

										<a
											href={day.planUrl}
											target="_blank"
											rel="noopener noreferrer"
											className="mt-7 flex min-h-[56px] w-full items-center justify-center gap-2 rounded-full bg-[#a3212a] px-6 text-center text-[16px] font-semibold text-[#fff6e3] shadow-[0_6px_18px_rgba(163,33,42,0.35)] ring-2 ring-[#e0b45a] ring-offset-2 ring-offset-[#fbf6ec] transition hover:bg-[#8e1b24] focus:outline-hidden focus-visible:ring-4"
										>
											Read today&rsquo;s devotional on the Bible App
											<span className="sr-only"> (opens bible.com in a new tab)</span>
											<span aria-hidden="true">↗</span>
										</a>
										<p className="mt-4 text-center text-[13px] leading-snug text-[#6b5848]">
											Devotional by Wildwood Community Church
											<br />
											<span className="italic">{PLAN_NAME}</span>
										</p>

										<nav aria-label="Other days" className="mt-7 flex gap-3">
											<NavButton day={prevDay} direction="prev" onNavigate={onNavigate} />
											<NavButton day={nextDay} direction="next" onNavigate={onNavigate} />
										</nav>
									</div>
								</motion.div>
								{sound && open ? (
									<FloatingSoundToggle
										sound={sound}
										reducedMotion={reducedMotion}
										avoidRight={isBottom ? 0 : sideWidth}
										className="z-[60]"
									/>
								) : null}
							</div>
						</Content>
					</Portal>
				) : null}
			</AnimatePresence>
		</Root>
	);
}
