import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ADVENT_DAYS } from '~/client/domains/advent/content/days';
import {
	loadHintDismissed,
	loadOpenedDays,
	loadPupHintSeen,
	loadWelcomeSeen,
	saveHintDismissed,
	saveOpenedDays,
	savePupHintSeen,
	saveWelcomeSeen,
} from '~/client/domains/advent/lib/opened-storage';
import type { SceneStage } from '~/client/domains/advent/lib/load-progress';
import {
	bottomSheetMetrics,
	computeSheetLayout,
	peekSceneRect,
	sideSheetWidth,
} from '~/client/domains/advent/lib/sheet-layout';
import {
	ADVENT_DOOR_COUNT,
	formatDecemberDay,
	getSeasonState,
	isDayUnlocked,
	msUntilNextMidnight,
	neighborDays,
	parseOverrides,
	UnlockOverrides,
} from '~/client/domains/advent/lib/unlock';
import { useAdventAudio } from '~/client/domains/advent/lib/use-advent-audio';
import { usePrefersReducedMotion } from '~/client/domains/advent/lib/use-reduced-motion';
import { useVisibleViewport } from '~/client/domains/advent/lib/use-visible-viewport';
import {
	AdventScene,
	createAdventScene,
	DoorVisualState,
	ViewMode,
	ViewRect,
} from '~/client/domains/advent/three/scene/advent-scene';
import { DACHSHUND_COSTUMES } from '~/client/domains/advent/types';
import type { AdventSfx, DachshundCostume, DachshundTrick } from '~/client/domains/advent/types';
import { DayList, DayListDialog } from '~/client/domains/advent/ui/day-list';
import { CalendarFooter, CalendarHeader, PupHint, Toast } from '~/client/domains/advent/ui/overlays';
import { PupAnnouncement, ReaderSheet } from '~/client/domains/advent/ui/reader-sheet';
import { FloatingSoundToggle, SoundControl } from '~/client/domains/advent/ui/sound-toggle';
import { WelcomeCard } from '~/client/domains/advent/ui/welcome-card';

type GraphicsState = 'ready' | 'failed' | 'lost';

const CANVAS_LABEL =
	'An animated wooden advent house in the snow with 25 numbered doors. Use the All days button to open a door with a keyboard or screen reader.';

/** Welcome card: 'pending' waits for the loading screen to finish, then shows; 'open' was asked for (About). */
type WelcomeState = 'pending' | 'open' | 'closed';

/** `?welcome=1` shows the welcome card even after it has been dismissed (for testing). */
function welcomeForced(search: string): boolean {
	return new URLSearchParams(search).get('welcome') === '1';
}

/** Spoken after a tap on the pup so screen-reader users hear what happened. */
const TRICK_ANNOUNCEMENTS: Record<DachshundTrick, string> = {
	bark: 'Woof! The pup barks hello.',
	spin: 'The pup spins around.',
	hop: 'The pup does a happy hop.',
	'head-tilt': 'The pup tilts its head at you.',
	wiggle: 'The pup wiggles all over.',
	'play-bow': 'The pup does a play bow.',
	'tail-chase': 'The pup chases its tail.',
	'sit-pretty': 'The pup sits up pretty.',
};

function costumeForDay(day: number): DachshundCostume {
	return ADVENT_DAYS[day - 1]?.costume ?? DACHSHUND_COSTUMES[day - 1] ?? DACHSHUND_COSTUMES[0];
}

function buildDoorStates(unlockedThrough: number, opened: ReadonlySet<number>): DoorVisualState[] {
	const states: DoorVisualState[] = [];
	for (let day = 1; day <= ADVENT_DOOR_COUNT; day += 1) {
		states.push({ unlocked: day <= unlockedThrough, opened: opened.has(day) });
	}
	return states;
}

function previewLabelFor(overrides: UnlockOverrides): string | null {
	const parts: string[] = [];
	if (overrides.date) {
		parts.push(
			`Previewing ${overrides.date.toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })}`,
		);
	}
	if (overrides.unlockAll) {
		parts.push('all doors unlocked');
	}
	if (parts.length === 0) {
		return null;
	}
	const text = parts.join(', ');
	return text.charAt(0).toUpperCase() + text.slice(1);
}

export interface AdventCalendarProps {
	/** A step of building the 3D scene finished (drives the loading progress bar). */
	onStage?(stage: SceneStage): void;
	/** The first frame is on screen, or the calendar fell back to the day list. */
	onReady?(): void;
	/** The loading screen has finished fading out: first-visit extras (the welcome card) may appear. */
	revealed?: boolean;
}

export function AdventCalendar({ onStage, onReady, revealed = false }: AdventCalendarProps) {
	const overrides = useMemo(() => parseOverrides(window.location.search), []);
	const [now, setNow] = useState(() => overrides.date ?? new Date());
	const season = useMemo(() => getSeasonState(now, overrides), [now, overrides]);
	const [opened, setOpened] = useState<Set<number>>(() => loadOpenedDays(season.seasonYear));
	const [activeDay, setActiveDay] = useState<number | null>(null);
	const [sheetOpen, setSheetOpen] = useState(false);
	/** Camera is zoomed in on a cubby (starts before the sheet slides up). */
	const [focused, setFocused] = useState(false);
	const [listOpen, setListOpen] = useState(false);
	const [graphics, setGraphics] = useState<GraphicsState>('ready');
	const [hintDismissed, setHintDismissed] = useState(() => loadHintDismissed());
	const [toast, setToast] = useState<{ id: number; message: string } | null>(null);
	const [pupHintSeen, setPupHintSeen] = useState(loadPupHintSeen);
	const [pupAnnouncement, setPupAnnouncement] = useState<PupAnnouncement>(null);
	// This component only renders in the browser (the page imports it after hydration), so storage is readable here.
	const [welcome, setWelcome] = useState<WelcomeState>(() =>
		welcomeForced(window.location.search) || !loadWelcomeSeen() ? 'pending' : 'closed',
	);
	const reducedMotion = usePrefersReducedMotion();
	const audio = useAdventAudio();
	const playSfx = audio.play;
	const viewport = useVisibleViewport();
	const layout = computeSheetLayout(viewport.width, viewport.height);
	const sideWidth = sideSheetWidth(viewport.width);
	const sheetMetrics = useMemo(
		() => bottomSheetMetrics(viewport.height, viewport.safeTop),
		[viewport.height, viewport.safeTop],
	);
	const safeTopRef = useRef(viewport.safeTop);
	useLayoutEffect(() => {
		safeTopRef.current = viewport.safeTop;
	});

	const stageRef = useRef<HTMLDivElement>(null);
	const headerRef = useRef<HTMLElement>(null);
	const footerRef = useRef<HTMLDivElement>(null);
	const sceneRef = useRef<AdventScene | null>(null);
	const sheetTimerRef = useRef<number>(0);
	const toastTimerRef = useRef<number>(0);
	const firstSyncRef = useRef(true);
	/** The welcome card is up (read by the scene's tap callback). */
	const welcomeOpenRef = useRef(false);
	// Latest state for scene callbacks, which are created once.
	const latest = useRef({ season, opened, sheetOpen, reducedMotion });
	const loadRef = useRef({ onStage, onReady });
	useLayoutEffect(() => {
		latest.current = { season, opened, sheetOpen, reducedMotion };
		loadRef.current = { onStage, onReady };
	});

	// Re-evaluate the unlock state at local midnight (not when a date is being simulated).
	useEffect(() => {
		if (overrides.date) {
			return undefined;
		}
		const timer = window.setTimeout(() => setNow(new Date()), msUntilNextMidnight(now));
		return () => window.clearTimeout(timer);
	}, [now, overrides.date]);

	// Reload the opened doors when the season rolls over (adjusting state during render, not in an effect).
	const [openedYear, setOpenedYear] = useState(season.seasonYear);
	if (openedYear !== season.seasonYear) {
		setOpenedYear(season.seasonYear);
		setOpened(loadOpenedDays(season.seasonYear));
	}

	const showToast = useCallback((message: string) => {
		window.clearTimeout(toastTimerRef.current);
		setToast((previous) => ({ id: (previous?.id ?? 0) + 1, message }));
		toastTimerRef.current = window.setTimeout(() => setToast(null), 2400);
	}, []);

	const openDay = useCallback(
		(day: number, options: { fromReader?: boolean } = {}) => {
			const { season: currentSeason, opened: currentOpened, sheetOpen: isSheetOpen } = latest.current;
			if (!isDayUnlocked(currentSeason, day)) {
				return;
			}
			const scene = sceneRef.current;
			const wasOpened = currentOpened.has(day);
			const nextOpened = new Set(currentOpened);
			nextOpened.add(day);
			if (!wasOpened) {
				setOpened(nextOpened);
				saveOpenedDays(currentSeason.seasonYear, nextOpened);
				latest.current = { ...latest.current, opened: nextOpened };
				scene?.syncDoors(buildDoorStates(currentSeason.unlockedThrough, nextOpened), currentSeason.featuredDay);
			}
			setActiveDay(day);
			setHintDismissed(true);
			saveHintDismissed();
			window.clearTimeout(sheetTimerRef.current);
			if (!scene) {
				setSheetOpen(true);
				return;
			}
			scene.focus(day);
			scene.celebrate(day);
			setFocused(true);
			if (options.fromReader || isSheetOpen) {
				setSheetOpen(true);
				return;
			}
			const delay = reducedMotion ? 150 : wasOpened ? 650 : 1250;
			sheetTimerRef.current = window.setTimeout(() => setSheetOpen(true), delay);
		},
		[reducedMotion],
	);

	const handleDoorTap = useCallback(
		(day: number) => {
			// The welcome card is modal: the canvas keeps `pointer-events: auto`, so ignore taps that reach it.
			if (welcomeOpenRef.current) {
				return;
			}
			if (!isDayUnlocked(latest.current.season, day)) {
				sceneRef.current?.rattle(day);
				showToast(`Opens ${formatDecemberDay(day)}`);
				return;
			}
			openDay(day);
		},
		[openDay, showToast],
	);
	const tapRef = useRef(handleDoorTap);

	const markPupHintSeen = useCallback(() => {
		setPupHintSeen(true);
		savePupHintSeen();
	}, []);

	const handleDogPet = useCallback(
		(_day: number, trick: DachshundTrick) => {
			setPupAnnouncement((previous) => ({ id: (previous?.id ?? 0) + 1, text: TRICK_ANNOUNCEMENTS[trick] }));
			markPupHintSeen();
		},
		[markPupHintSeen],
	);
	const petRef = useRef(handleDogPet);
	const sfxRef = useRef<(sfx: AdventSfx, day: number) => void>(playSfx);
	// Scene callbacks are created once; point them at the latest handlers after every commit.
	useLayoutEffect(() => {
		tapRef.current = handleDoorTap;
		petRef.current = handleDogPet;
		sfxRef.current = playSfx;
	});

	const getViewRect = useCallback((mode: ViewMode, width: number, height: number): ViewRect => {
		const sheetLayout = computeSheetLayout(width, height);
		if (mode === 'focus') {
			if (sheetLayout === 'side') {
				return { x: 0, y: 0, width: width - sideSheetWidth(width), height };
			}
			// Frame the pup above the reader sheet's peek (the sheet reports its live edge while it moves).
			const safeTop = safeTopRef.current;
			return peekSceneRect(width, bottomSheetMetrics(height, safeTop), safeTop);
		}
		const headerBottom = headerRef.current?.getBoundingClientRect().bottom ?? 96;
		const footerTop = footerRef.current?.firstElementChild
			? footerRef.current.getBoundingClientRect().top + 8
			: height - 20;
		// On wide, short screens the header sits beside the centered house rather than above it.
		const headerBeside = width > height * 1.6;
		const top = headerBeside ? 10 : Math.min(headerBottom + 4, height * 0.3);
		const bottom = Math.max(footerTop, height * 0.75);
		return { x: 0, y: top, width, height: bottom - top };
	}, []);

	// Create the 3D scene once.
	useEffect(() => {
		const stage = stageRef.current;
		if (!stage) {
			return undefined;
		}
		// A fresh canvas per mount: dispose() force-loses the old context, which must never be reused.
		const canvas = document.createElement('canvas');
		canvas.className = 'absolute inset-0 block h-full w-full touch-none select-none';
		// The modal reader sheet sets `pointer-events: none` on <body>; keep the pup above it tappable.
		canvas.style.pointerEvents = 'auto';
		canvas.setAttribute('role', 'img');
		canvas.setAttribute('aria-label', CANVAS_LABEL);
		stage.appendChild(canvas);
		const controller = new AbortController();
		let built: AdventScene | null = null;
		let finished = false;
		createAdventScene(
			{
				canvas,
				reducedMotion: latest.current.reducedMotion,
				getViewRect,
				getCostume: costumeForDay,
				onDoorTap: (day) => tapRef.current(day),
				onDogPet: (day, trick) => petRef.current(day, trick),
				onSfx: (sfx, day) => sfxRef.current(sfx, day),
				onContextLost: () => setGraphics('lost'),
				onContextRestored: () => setGraphics('ready'),
			},
			{
				signal: controller.signal,
				onStage: (sceneStage) => loadRef.current.onStage?.(sceneStage),
				onBuilt: (scene) => {
					built = scene;
					sceneRef.current = scene;
					// Doors (and gifts for restored pups) are in place before the first frame is drawn.
					const { season: current, opened: currentOpened, reducedMotion: reduced } = latest.current;
					scene.setReducedMotion(reduced);
					scene.syncDoors(
						buildDoorStates(current.unlockedThrough, currentOpened),
						current.featuredDay,
						true,
					);
					firstSyncRef.current = false;
				},
			},
		).then(
			() => {
				finished = true;
				loadRef.current.onReady?.();
			},
			(error: unknown) => {
				if (controller.signal.aborted) {
					return;
				}
				console.error('Advent calendar: WebGL is unavailable, showing the list instead.', error);
				sceneRef.current = null;
				setGraphics('failed');
				canvas.remove();
				loadRef.current.onReady?.();
			},
		);
		return () => {
			window.clearTimeout(sheetTimerRef.current);
			sceneRef.current = null;
			controller.abort();
			// A build still in progress releases what it made when it sees the abort.
			if (finished) {
				built?.dispose();
			}
			canvas.remove();
		};
		// The scene is built once; later changes flow through the effects below.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	useEffect(() => {
		sceneRef.current?.setReducedMotion(reducedMotion);
	}, [reducedMotion]);

	useEffect(() => {
		const scene = sceneRef.current;
		if (!scene) {
			return;
		}
		scene.syncDoors(buildDoorStates(season.unlockedThrough, opened), season.featuredDay, firstSyncRef.current);
		firstSyncRef.current = false;
	}, [season.unlockedThrough, season.featuredDay, opened, graphics]);

	// Re-frame when overlays or the viewport change size.
	useEffect(() => {
		sceneRef.current?.refreshLayout();
	}, [viewport.width, viewport.height, viewport.safeTop, layout, hintDismissed, season.phase]);

	useEffect(() => () => window.clearTimeout(toastTimerRef.current), []);

	// Page-turn chimes as the reader opens and closes (silent until the visitor turns sound on).
	const sheetSoundRef = useRef(sheetOpen);
	useEffect(() => {
		if (sheetOpen === sheetSoundRef.current) {
			return;
		}
		sheetSoundRef.current = sheetOpen;
		playSfx(sheetOpen ? 'sheet-open' : 'sheet-close', activeDay ?? undefined);
		// Only the open/closed transition matters, not the day shown.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [sheetOpen, playSfx]);

	/** The phone reader sheet is pulled up over the pup. */
	const [sheetExpanded, setSheetExpanded] = useState(false);
	const showPupHint = !pupHintSeen && focused && graphics === 'ready' && !sheetExpanded;
	const pupHintShownRef = useRef(false);
	useEffect(() => {
		if (showPupHint) {
			pupHintShownRef.current = true;
		}
	}, [showPupHint]);

	const closeSheet = useCallback(() => {
		window.clearTimeout(sheetTimerRef.current);
		setSheetOpen(false);
		setFocused(false);
		sceneRef.current?.focus(null);
		// The pup hint is a one-time thing: once it has been seen, leaving the cubby retires it.
		if (pupHintShownRef.current) {
			markPupHintSeen();
		}
	}, [markPupHintSeen]);

	/** First visit: shown once the loading screen has gone and the scene is drawing. Always when asked for (About). */
	const welcomePending = welcome === 'pending' && graphics === 'ready';
	const welcomeOpen = welcome === 'open' || (welcomePending && revealed);
	useLayoutEffect(() => {
		welcomeOpenRef.current = welcomeOpen;
	});

	const turnSoundOn = audio.turnOn;
	const beginFromWelcome = useCallback(
		(withCarols: boolean) => {
			// Synchronous, still inside the click, so the browser lets the audio start.
			if (withCarols) {
				turnSoundOn();
			}
			setWelcome('closed');
			saveWelcomeSeen();
		},
		[turnSoundOn],
	);
	const showAbout = useCallback(() => {
		setListOpen(false);
		setWelcome('open');
	}, []);
	const welcomeReturnFocus = useCallback(
		() => headerRef.current?.querySelector<HTMLElement>('button') ?? null,
		[],
	);

	const soundControl = useMemo<SoundControl | null>(
		() => (audio.available ? { on: audio.on, onToggle: audio.toggle } : null),
		[audio.available, audio.on, audio.toggle],
	);
	const isPupPointer = useCallback(
		(event: PointerEvent) => sceneRef.current?.hitTestDog(event.clientX, event.clientY) ?? false,
		[],
	);
	const handleSheetCover = useCallback((top: number | null) => sceneRef.current?.setSheetCover(top), []);

	const activeEntry = activeDay === null ? null : ADVENT_DAYS[activeDay - 1] ?? null;
	const neighbors = activeDay === null ? { prev: null, next: null } : neighborDays(season, activeDay);
	const previewLabel = previewLabelFor(overrides);
	const showHint = !hintDismissed && graphics === 'ready';
	const focusMode = sheetOpen || focused;
	/** Mirrors ReaderSheet's own open condition. */
	const readerOpen = sheetOpen && activeEntry !== null;

	return (
		<div className="fixed inset-0 overflow-hidden bg-[#071030] text-white">
			<div ref={stageRef} className={`absolute inset-0 ${graphics === 'failed' ? 'hidden' : ''}`} />

			<CalendarHeader
				ref={headerRef}
				hidden={focusMode}
				previewLabel={previewLabel}
				onShowList={() => setListOpen(true)}
				soundSlot={soundControl !== null}
			/>

			{soundControl && !readerOpen ? (
				// While the reader is open, the sheet's dialog renders this same toggle (see ReaderSheet).
				<FloatingSoundToggle
					sound={soundControl}
					reducedMotion={reducedMotion}
					className="z-30"
				/>
			) : null}

			{graphics === 'failed' ? (
				<main
					className="absolute inset-x-0 bottom-0 overflow-y-auto px-4 pb-10"
					style={{ top: 'calc(env(safe-area-inset-top, 0px) + 120px)' }}
				>
					<p className="mb-4 text-[15px] text-[#c9d3f5]">
						Your browser couldn’t draw the 3D calendar, so here are the days as a list.
					</p>
					<DayList days={ADVENT_DAYS} season={season} opened={opened} onSelect={(day) => openDay(day)} tone="dark" />
				</main>
			) : (
				// Held back (but still laid out, so the scene's framing doesn't shift) until the welcome card has gone.
				// It also stays hidden under the fading loading screen when the card is about to appear.
				<CalendarFooter
					ref={footerRef}
					season={season}
					showHint={showHint}
					hidden={focusMode || welcomeOpen || welcomePending}
				/>
			)}

			{graphics === 'lost' ? (
				<div className="fixed inset-x-4 top-1/3 z-30 mx-auto max-w-sm rounded-2xl bg-[#0b1638]/90 p-5 text-center ring-1 ring-[#f3d68a]/40">
					<p className="text-[15px] text-[#fff6e3]">The calendar paused to save your device’s graphics memory.</p>
					<button
						type="button"
						onClick={() => window.location.reload()}
						className="mt-3 min-h-[44px] rounded-full bg-[#a3212a] px-5 font-semibold text-[#fff6e3] focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[#f3d68a]"
					>
						Reload the calendar
					</button>
				</div>
			) : null}

			<Toast message={toast?.message ?? null} id={toast?.id ?? 0} />

			<PupHint
				visible={showPupHint}
				area={{ left: 0, width: layout === 'side' ? viewport.width - sideWidth : viewport.width }}
			/>

			<ReaderSheet
				day={activeEntry}
				open={sheetOpen}
				layout={layout}
				sideWidth={sideWidth}
				sheetMetrics={sheetMetrics}
				prevDay={neighbors.prev}
				nextDay={neighbors.next}
				reducedMotion={reducedMotion}
				onNavigate={(day) => openDay(day, { fromReader: true })}
				onClose={closeSheet}
				pupAnnouncement={pupAnnouncement}
				sound={soundControl}
				isPupPointer={isPupPointer}
				onSheetCover={handleSheetCover}
				onExpandedChange={setSheetExpanded}
			/>

			<DayListDialog
				open={listOpen}
				onOpenChange={setListOpen}
				days={ADVENT_DAYS}
				season={season}
				opened={opened}
				onSelect={(day) => {
					setListOpen(false);
					openDay(day);
				}}
				onAbout={showAbout}
			/>

			<WelcomeCard
				open={welcomeOpen}
				season={season}
				soundAvailable={audio.available}
				reducedMotion={reducedMotion}
				onBegin={beginFromWelcome}
				returnFocus={welcomeReturnFocus}
			/>
		</div>
	);
}
