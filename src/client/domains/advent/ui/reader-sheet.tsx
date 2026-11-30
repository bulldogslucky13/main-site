import { Close, Content, Description, Overlay, Portal, Root, Title } from '@radix-ui/react-dialog';
import { AnimatePresence, motion, useDragControls } from 'framer-motion';
import { useEffect, useRef } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { BOTTOM_SHEET_FRACTION, SheetLayout } from '~/client/domains/advent/lib/sheet-layout';
import { formatDecemberDay } from '~/client/domains/advent/lib/unlock';
import type { AdventDay } from '~/client/domains/advent/types';
import { Divider, HollySprig } from '~/client/domains/advent/ui/ornaments';
import { PawGlyph } from '~/client/domains/advent/ui/overlays';
import { PassageSection } from '~/client/domains/advent/ui/passage-section';
import { SheetSoundToggle, SoundControl } from '~/client/domains/advent/ui/sound-toggle';

export interface PupControl {
	/** Keyboard / screen-reader path to the same tap interaction as the 3D pup. */
	onPet(): void;
	/** Latest thing the pup did, announced politely. */
	announcement: { id: number; text: string } | null;
}

export interface ReaderSheetProps {
	day: AdventDay | null;
	open: boolean;
	layout: SheetLayout;
	sideWidth: number;
	prevDay: number | null;
	nextDay: number | null;
	reducedMotion: boolean;
	onNavigate(day: number): void;
	onClose(): void;
	/** Null when there is no pup to play with (e.g. the 3D scene is unavailable). */
	pup: PupControl | null;
	sound: SoundControl | null;
	/** Pointer presses on the pup must not dismiss the sheet. */
	isPupPointer(event: PointerEvent): boolean;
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
			className={`flex min-h-[52px] flex-1 items-center gap-2 rounded-2xl border border-[#e3cfa4] bg-white/60 px-4 text-[15px] font-semibold text-[#5a1a1e] transition hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#b8862f] ${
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
	prevDay,
	nextDay,
	reducedMotion,
	onNavigate,
	onClose,
	pup,
	sound,
	isPupPointer,
}: ReaderSheetProps) {
	const dragControls = useDragControls();
	const scrollRef = useRef<HTMLDivElement>(null);
	const titleRef = useRef<HTMLHeadingElement>(null);
	const dayNumber = day?.day ?? null;

	useEffect(() => {
		scrollRef.current?.scrollTo({ top: 0 });
	}, [dayNumber]);

	const isBottom = layout === 'bottom';
	const startDrag = (event: ReactPointerEvent) => {
		if (isBottom) {
			dragControls.start(event);
		}
	};
	const sheetTransition = reducedMotion
		? { duration: 0.01 }
		: { type: 'spring' as const, damping: 32, stiffness: 300, mass: 0.9 };

	return (
		<Root open={open && day !== null} onOpenChange={(next) => (next ? undefined : onClose())}>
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
								if (isPupPointer(event.detail.originalEvent)) {
									event.preventDefault();
								}
							}}
						>
							<motion.div
								key="advent-reader"
								className={`fixed z-50 flex flex-col overflow-hidden bg-[#fbf6ec] text-[#2a1d16] shadow-[0_-12px_50px_rgba(0,0,0,0.45)] focus:outline-none ${
									isBottom
										? 'inset-x-0 bottom-0 mx-auto max-w-2xl rounded-t-[28px]'
										: 'bottom-0 right-0 top-0 rounded-l-[28px]'
								}`}
								style={
									// `clip` (unlike `hidden`) cannot be scrolled by focus or scrollIntoView.
									isBottom
										? { height: `${Math.round(BOTTOM_SHEET_FRACTION * 100)}vh`, overflow: 'clip' }
										: { width: sideWidth, overflow: 'clip' }
								}
								initial={isBottom ? { y: '100%' } : { x: '100%' }}
								animate={isBottom ? { y: 0 } : { x: 0 }}
								exit={isBottom ? { y: '100%' } : { x: '100%' }}
								transition={sheetTransition}
								drag={isBottom ? 'y' : false}
								dragControls={dragControls}
								dragListener={false}
								dragConstraints={{ top: 0, bottom: 0 }}
								dragElastic={{ top: 0, bottom: 0.8 }}
								onDragEnd={(_event, info) => {
									if (info.offset.y > 110 || info.velocity.y > 650) {
										onClose();
									}
								}}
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
									className={`relative shrink-0 px-6 pb-3 pt-2 ${isBottom ? 'cursor-grab touch-none active:cursor-grabbing' : ''}`}
									onPointerDown={startDrag}
								>
									{isBottom ? (
										<div className="mx-auto mb-1.5 h-1.5 w-11 rounded-full bg-[#d8c6a4]" aria-hidden="true" />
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
											className="advent-display mt-1 pr-10 text-[26px] font-semibold leading-[1.12] text-[#2a1d16] focus:outline-none sm:text-[32px]"
										>
											{day.title}
										</h2>
									</Title>
									<Description className="advent-reading mt-0.5 text-[16px] italic text-[#6b4a2f] sm:text-[17px]">
										{day.theme}
									</Description>
									{pup || sound ? (
										// Buttons here must not start the sheet's drag-to-dismiss.
										<div
											className="mt-2.5 flex flex-wrap items-center gap-2"
											onPointerDown={(event) => event.stopPropagation()}
										>
											{pup ? (
												<button
													type="button"
													onClick={pup.onPet}
													className="flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#e3cfa4] bg-white/60 px-3.5 text-[14px] font-semibold text-[#5a1a1e] transition hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#b8862f]"
												>
													<PawGlyph className="h-4 w-4 text-[#a3212a]" />
													Pet the pup
												</button>
											) : null}
											{sound ? <SheetSoundToggle sound={sound} /> : null}
											<p className="sr-only" aria-live="polite">
												{pup?.announcement ? (
													<span key={pup.announcement.id}>{pup.announcement.text}</span>
												) : null}
											</p>
										</div>
									) : null}
									<Close asChild>
										<button
											type="button"
											aria-label="Close devotional"
											className="absolute right-3 top-4 flex h-11 w-11 items-center justify-center rounded-full bg-[#efe3cb] text-[#5a1a1e] transition hover:bg-[#e6d5b4] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#b8862f]"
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
									ref={scrollRef}
									className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6"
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
												// eslint-disable-next-line react/no-array-index-key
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
										className="mt-7 flex min-h-[56px] w-full items-center justify-center gap-2 rounded-full bg-[#a3212a] px-6 text-center text-[16px] font-semibold text-[#fff6e3] shadow-[0_6px_18px_rgba(163,33,42,0.35)] ring-2 ring-[#e0b45a] ring-offset-2 ring-offset-[#fbf6ec] transition hover:bg-[#8e1b24] focus:outline-none focus-visible:ring-4"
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
						</Content>
					</Portal>
				) : null}
			</AnimatePresence>
		</Root>
	);
}
