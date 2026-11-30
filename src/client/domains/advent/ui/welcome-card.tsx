import { Content, Description, Overlay, Portal, Root, Title } from '@radix-ui/react-dialog';
import { AnimatePresence, motion } from 'framer-motion';
import { useRef } from 'react';
import type { SeasonState } from '~/client/domains/advent/lib/unlock';
import { HollySprig, StarGlyph } from '~/client/domains/advent/ui/ornaments';

export interface WelcomeCardProps {
	open: boolean;
	season: SeasonState;
	/** Web Audio works: offer "Begin with carols". */
	soundAvailable: boolean;
	reducedMotion: boolean;
	/**
	 * The visitor chose how to begin. `withCarols` is true only for the carols button, and this runs synchronously
	 * inside its click so the caller can start audio within the gesture. Escape and the backdrop count as "Begin".
	 */
	onBegin(withCarols: boolean): void;
	/** Where keyboard focus goes once the card has closed. */
	returnFocus?(): HTMLElement | null;
}

/** One line under the invitation that follows the season (it never says what is behind the doors). */
export function welcomeStateLine(season: SeasonState): string {
	if (season.phase === 'waiting' && !season.forcedUnlock) {
		return (season.daysUntilAdvent ?? 0) <= 1 ? 'The first door opens tomorrow.' : 'The first door opens December 1.';
	}
	if (season.today !== null) {
		return 'Today’s door is glowing. Tap it to begin.';
	}
	return 'Every door is open. Start anywhere.';
}

/** The number on the little door in the card's art: today's door, or the first or last one. */
function doorNumber(season: SeasonState): number {
	if (season.today !== null) {
		return season.today;
	}
	return season.unlockedThrough > 0 ? 25 : 1;
}

/** A closed, numbered advent door with light spilling from its keyhole and a star above. Decorative. */
function ClosedDoorArt({ number }: { number: number }) {
	return (
		<svg viewBox="0 0 120 96" className="h-full w-auto" aria-hidden="true" focusable="false">
			<defs>
				<radialGradient id="advent-welcome-glow" cx="50%" cy="50%" r="50%">
					<stop offset="0%" stopColor="#fff1b8" stopOpacity="0.95" />
					<stop offset="45%" stopColor="#f3d68a" stopOpacity="0.45" />
					<stop offset="100%" stopColor="#f3d68a" stopOpacity="0" />
				</radialGradient>
				<linearGradient id="advent-welcome-wood" x1="0" y1="0" x2="0" y2="1">
					<stop offset="0%" stopColor="#b8323a" />
					<stop offset="100%" stopColor="#8e1b24" />
				</linearGradient>
			</defs>
			{/* Star of Bethlehem */}
			<g className="advent-twinkle" style={{ transformOrigin: '60px 9px', transformBox: 'view-box' }}>
				<path d="M60 1.5l2.2 5 5.4.5-4.1 3.6 1.2 5.3L60 13l-4.7 2.9 1.2-5.3-4.1-3.6 5.4-.5z" fill="#e0b45a" />
			</g>
			{/* Frame and arched door */}
			<path d="M37 94V44a23 23 0 0146 0v50z" fill="#e9d6ad" stroke="#c9963c" strokeWidth="1.4" />
			<path d="M42 94V45a18 18 0 0136 0v49z" fill="url(#advent-welcome-wood)" />
			<path d="M47 90V48a13 13 0 0126 0v42z" fill="none" stroke="#e0b45a" strokeOpacity="0.55" strokeWidth="1" />
			{/* Warm light under the door */}
			<rect x="43" y="92.4" width="34" height="1.6" rx="0.8" fill="#fff1b8" opacity="0.9" />
			{/* Number plate */}
			<circle cx="60" cy="50" r="8.5" fill="#fbf6ec" stroke="#c9963c" strokeWidth="1.2" />
			<text
				x="60"
				y="53.6"
				textAnchor="middle"
				className="advent-display"
				fontSize={number > 9 ? 9.5 : 11}
				fontWeight={700}
				fill="#5a1a1e"
			>
				{number}
			</text>
			{/* Keyhole glow */}
			<circle cx="60" cy="72" r="13" fill="url(#advent-welcome-glow)" />
			<path d="M60 67.6a2.6 2.6 0 00-1.3 4.9l-1 4.5h4.6l-1-4.5a2.6 2.6 0 00-1.3-4.9z" fill="#fff6d8" />
			{/* Knob */}
			<circle cx="70" cy="74" r="1.8" fill="#e0b45a" />
			{/* Holly over the arch */}
			<g transform="translate(46 17) scale(0.58)">
				<path d="M24 15c-3-6-10-9-18-8 2 2 1 5 3 6-2 1-2 3-1 5 6 1 12-1 16-3z" fill="#2b7c49" />
				<path d="M24 15c3-6 10-9 18-8-2 2-1 5-3 6 2 1 2 3 1 5-6 1-12-1-16-3z" fill="#24693d" />
				<circle cx="21" cy="17" r="3.2" fill="#c8202c" />
				<circle cx="27" cy="17" r="3.2" fill="#d9283a" />
				<circle cx="24" cy="12.5" r="3.2" fill="#b81b28" />
			</g>
		</svg>
	);
}

/**
 * First-visit welcome: what the calendar is, where the readings come from, and a hint that someone is waiting behind
 * each door (without saying who). Begins with or without carols.
 */
export function WelcomeCard({ open, season, soundAvailable, reducedMotion, onBegin, returnFocus }: WelcomeCardProps) {
	const primaryRef = useRef<HTMLButtonElement>(null);
	const fade = { duration: reducedMotion ? 0.12 : 0.3, ease: [0.2, 0.8, 0.2, 1] as const };

	return (
		<Root open={open} onOpenChange={(next) => (next ? undefined : onBegin(false))}>
			<AnimatePresence>
				{open ? (
					<Portal forceMount>
						<Overlay forceMount asChild>
							<motion.div
								key="advent-welcome-overlay"
								// The overlay scrolls (and centres) the card, so a tap on it is a tap outside the card.
								className="fixed inset-0 z-[45] grid place-items-center overflow-y-auto overscroll-contain bg-[#040920]/55"
								style={{
									paddingTop: 'max(16px, env(safe-area-inset-top, 0px))',
									paddingBottom: 'max(16px, env(safe-area-inset-bottom, 0px))',
									paddingLeft: 'max(16px, env(safe-area-inset-left, 0px))',
									paddingRight: 'max(16px, env(safe-area-inset-right, 0px))',
								}}
								initial={{ opacity: 0 }}
								animate={{ opacity: 1 }}
								exit={{ opacity: 0 }}
								transition={fade}
							>
								<Content
									forceMount
									asChild
									onOpenAutoFocus={(event) => {
										event.preventDefault();
										primaryRef.current?.focus();
									}}
									onCloseAutoFocus={(event) => {
										const target = returnFocus?.();
										if (target) {
											event.preventDefault();
											target.focus({ preventScroll: true });
										}
									}}
								>
									<motion.div
										key="advent-welcome"
										className="relative w-full max-w-[400px] overflow-hidden sm:max-w-[440px] rounded-[28px] bg-[#fbf6ec] text-[#2a1d16] shadow-[0_24px_70px_rgba(0,0,0,0.55)] ring-1 ring-[#e0b45a]/60 focus:outline-hidden"
										initial={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: 12 }}
										animate={{ opacity: 1, scale: 1, y: 0 }}
										exit={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 6 }}
										transition={fade}
									>
										{/* Candy-stripe trim, as on the reader sheet. */}
										<div
											className="h-[7px] w-full"
											aria-hidden="true"
											style={{
												background:
													'repeating-linear-gradient(135deg, #b81b28 0 10px, #fbf6ec 10px 20px, #1f6243 20px 30px, #fbf6ec 30px 40px)',
											}}
										/>
										<div className="px-6 pb-6 pt-4 sm:px-7 [@media(max-height:600px)]:pb-5 [@media(max-height:600px)]:pt-3">
											<div className="mx-auto flex h-[78px] justify-center [@media(max-height:600px)]:h-[60px]">
												<ClosedDoorArt number={doorNumber(season)} />
											</div>

											<div className="mt-3 flex items-center justify-center gap-2 [@media(max-height:600px)]:mt-2">
												<HollySprig className="h-4 w-7 shrink-0" />
												<p className="text-[12px] font-bold uppercase tracking-[0.18em] text-[#a3212a]">
													An Advent calendar
												</p>
											</div>
											<Title className="advent-display mt-1.5 text-center text-[25px] font-semibold leading-[1.12] text-[#2a1d16] sm:text-[28px]">
												<span className="block text-balance">Twenty-five doors.</span>{' '}
												<span className="block text-balance">Twenty-five promises kept.</span>
											</Title>

											<div className="mx-auto my-3.5 flex max-w-[12rem] items-center gap-2.5 text-[#c9963c] [@media(max-height:600px)]:my-2.5" aria-hidden="true">
												<span className="h-px flex-1 bg-gradient-to-r from-transparent to-[#d9b36a]" />
												<StarGlyph className="h-3 w-3" />
												<span className="h-px flex-1 bg-gradient-to-l from-transparent to-[#d9b36a]" />
											</div>

											<Description className="advent-reading text-center text-[16.5px] leading-[1.55] text-[#2a1d16]">
												Open one door each day of Advent. Read a promise God made long ago, and how it was
												kept at Christmas. <span className="italic">And see who’s waiting inside.</span>
											</Description>
											<p className="mt-2.5 text-center text-[12.5px] leading-snug text-[#6b5848]">
												Readings from <span className="italic">Old Time Christmas</span>, a devotional by
												Wildwood Community Church.
											</p>

											<p className="mx-auto mt-4 w-fit max-w-full text-balance rounded-2xl bg-[#f3ead8] px-4 py-1.5 text-center text-[13.5px] font-semibold leading-snug text-[#5a1a1e] ring-1 ring-[#e0b45a]/70 [@media(max-height:600px)]:mt-3">
												<StarGlyph className="mr-1.5 inline-block h-3.5 w-3.5 -translate-y-px align-middle text-[#c9963c]" />
												{/* Wrap between sentences, never mid-sentence. */}
												{welcomeStateLine(season)
													.split(/(?<=\.)\s+/)
													.map((sentence, index) => (
														<span key={index}>
															{index > 0 ? ' ' : null}
															<span className="whitespace-nowrap">{sentence}</span>
														</span>
													))}
											</p>

											<div className="mt-5 flex gap-2.5 [@media(max-height:600px)]:mt-4">
												{soundAvailable ? (
													<button
														ref={primaryRef}
														type="button"
														onClick={() => onBegin(true)}
														className="flex min-h-[50px] flex-1 items-center justify-center gap-2 rounded-full bg-[#a3212a] px-4 text-[15.5px] font-semibold text-[#fff6e3] shadow-[0_6px_18px_rgba(163,33,42,0.35)] ring-2 ring-[#e0b45a] ring-offset-2 ring-offset-[#fbf6ec] transition hover:bg-[#8e1b24] focus:outline-hidden focus-visible:ring-4"
													>
														<NotesGlyph className="h-4 w-4 shrink-0 text-[#f3d68a]" />
														Begin with carols
													</button>
												) : null}
												<button
													ref={soundAvailable ? undefined : primaryRef}
													type="button"
													onClick={() => onBegin(false)}
													className={
														soundAvailable
															? 'flex min-h-[50px] items-center justify-center rounded-full border border-[#e3cfa4] bg-white/70 px-5 text-[15.5px] font-semibold text-[#5a1a1e] transition hover:bg-white focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[#b8862f]'
															: 'flex min-h-[50px] flex-1 items-center justify-center rounded-full bg-[#a3212a] px-5 text-[15.5px] font-semibold text-[#fff6e3] shadow-[0_6px_18px_rgba(163,33,42,0.35)] ring-2 ring-[#e0b45a] ring-offset-2 ring-offset-[#fbf6ec] transition hover:bg-[#8e1b24] focus:outline-hidden focus-visible:ring-4'
													}
												>
													Begin
												</button>
											</div>
										</div>
									</motion.div>
								</Content>
							</motion.div>
						</Overlay>
					</Portal>
				) : null}
			</AnimatePresence>
		</Root>
	);
}

function NotesGlyph({ className }: { className?: string }) {
	return (
		<svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
			<path d="M9 17.5V5.8l11-2.3v11.7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
			<ellipse cx="6.6" cy="17.6" rx="2.9" ry="2.3" fill="currentColor" />
			<ellipse cx="17.6" cy="15.3" rx="2.9" ry="2.3" fill="currentColor" />
		</svg>
	);
}
