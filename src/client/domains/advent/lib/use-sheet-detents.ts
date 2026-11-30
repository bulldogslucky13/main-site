import { animate, useMotionValue } from 'framer-motion';
import type { AnimationPlaybackControls, MotionValue } from 'framer-motion';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import type { BottomSheetMetrics, SheetDetent } from '~/client/domains/advent/lib/sheet-layout';

/** Finger travel (px) before a touch is read as a drag (kept under the browsers' own scroll slop). */
const TOUCH_SLOP = 3;
/** Travel (px) before a mouse press on the sheet header becomes a drag rather than a click. */
const MOUSE_SLOP = 4;
/** Pulled this far (px) below the peek detent, letting go closes the sheet. */
const DISMISS_DISTANCE = 96;
/** A downward flick (px/s) released below the peek detent closes the sheet. */
const DISMISS_VELOCITY = 600;
/** A flick (px/s) faster than this picks the next detent in its direction. */
const FLICK_VELOCITY = 420;
/** Seconds of velocity added to the release position when picking the nearest detent. */
const PROJECTION_SECONDS = 0.18;
/** Momentum for content scrolled by hand after a drag hands off to it (iOS's normal deceleration, per ms). */
const SCROLL_DECELERATION = 0.998;
const MIN_MOMENTUM_SPEED = 30;
/** Wheel travel (px) that moves between detents, and the pause that separates one wheel gesture from the next. */
const WHEEL_EXPAND_DISTANCE = 6;
const WHEEL_COLLAPSE_DISTANCE = 48;
const WHEEL_GESTURE_GAP_MS = 180;
/** After a wheel moves the sheet, the rest of that gesture's momentum is swallowed instead of scrolling the text. */
const WHEEL_LOCK_MS = 420;
/** A click this soon after a drag ended is the tail of that drag, not a tap. */
const CLICK_AFTER_DRAG_MS = 350;

const SPRING = { type: 'spring' as const, stiffness: 320, damping: 34, mass: 0.9, restDelta: 0.5, restSpeed: 2 };

export interface SheetDetentsOptions {
	/** The bottom sheet is on screen (open, phone layout). */
	enabled: boolean;
	metrics: BottomSheetMetrics;
	reducedMotion: boolean;
	/** Day shown: a new day starts back at the peek detent. */
	dayKey: number | null;
	/** The sheet was pulled down past its peek detent. */
	onDismiss(): void;
	/** Live top edge of the sheet (px from the top of the screen), or null once it has gone. */
	onCover?(top: number | null): void;
}

export interface SheetDetents {
	/** Translate-Y of the sheet: 0 at the full detent, `metrics.peekOffset` at peek. */
	y: MotionValue<number>;
	detent: SheetDetent;
	/** Off-screen position for the sheet's enter and exit animations. */
	hiddenY: number;
	sheetRef(element: HTMLElement | null): void;
	scrollRef(element: HTMLDivElement | null): void;
	snapTo(detent: SheetDetent): void;
	toggle(): void;
	/** Pointer-down on the sheet header: lets a mouse or pen drag the sheet (touch is handled separately). */
	onHeaderPointerDown(event: ReactPointerEvent): void;
}

type GestureMode = 'idle' | 'pending' | 'sheet' | 'scroll' | 'native';

/**
 * A phone bottom sheet with two detents (the native "peek, then pull up to read" pattern). Touch drags anywhere on the
 * sheet move it until it is fully expanded, then hand off to the content's scroll within the same gesture; once
 * expanded, the content scrolls natively until it is back at the top, when pulling further collapses the sheet to its
 * peek and then dismisses it. Mouse wheels and header drags do the same on desktop.
 */
export function useSheetDetents({
	enabled,
	metrics,
	reducedMotion,
	dayKey,
	onDismiss,
	onCover,
}: SheetDetentsOptions): SheetDetents {
	const hiddenY = metrics.fullHeight + 32;
	const y = useMotionValue(hiddenY);
	const [detent, setDetentState] = useState<SheetDetent>('peek');
	const [sheetElement, setSheetElement] = useState<HTMLElement | null>(null);
	const scrollElement = useRef<HTMLDivElement | null>(null);
	const detentRef = useRef<SheetDetent>('peek');
	const animation = useRef<AnimationPlaybackControls | null>(null);
	const momentumFrame = useRef(0);
	const lastDragEnd = useRef(0);
	// Latest values for listeners that are attached once.
	const live = useRef({ enabled, metrics, reducedMotion, onDismiss, onCover });
	useLayoutEffect(() => {
		live.current = { enabled, metrics, reducedMotion, onDismiss, onCover };
	});

	const setDetent = useCallback((next: SheetDetent) => {
		detentRef.current = next;
		setDetentState(next);
	}, []);

	const stopMomentum = useCallback(() => {
		cancelAnimationFrame(momentumFrame.current);
		momentumFrame.current = 0;
	}, []);

	const animateTo = useCallback(
		(target: number, velocity = 0) => {
			animation.current?.stop();
			animation.current = animate(
				y,
				target,
				live.current.reducedMotion ? { duration: 0 } : { ...SPRING, velocity },
			);
		},
		[y],
	);

	const snapTo = useCallback(
		(target: SheetDetent, velocity = 0) => {
			stopMomentum();
			setDetent(target);
			animateTo(target === 'full' ? 0 : live.current.metrics.peekOffset, velocity);
		},
		[animateTo, setDetent, stopMomentum],
	);

	const toggle = useCallback(() => {
		snapTo(detentRef.current === 'full' ? 'peek' : 'full');
	}, [snapTo]);

	/** Pick where a released drag settles: velocity is in px/s, positive downwards. */
	const release = useCallback(
		(velocity: number) => {
			lastDragEnd.current = performance.now();
			const position = y.get();
			const peek = live.current.metrics.peekOffset;
			if (position > peek) {
				if (position - peek > DISMISS_DISTANCE || velocity > DISMISS_VELOCITY) {
					live.current.onDismiss();
					return;
				}
				snapTo('peek', velocity);
				return;
			}
			let target: SheetDetent;
			if (velocity < -FLICK_VELOCITY) {
				target = 'full';
			} else if (velocity > FLICK_VELOCITY) {
				target = 'peek';
			} else {
				target = position + velocity * PROJECTION_SECONDS < peek / 2 ? 'full' : 'peek';
			}
			snapTo(target, velocity);
		},
		[snapTo, y],
	);

	// Opening slides the sheet up to its peek; a new day (prev / next) returns to the peek at the top of its text.
	// Nothing carries over from one door to the next.
	const resetKey = enabled ? dayKey : null;
	const [detentFor, setDetentFor] = useState(resetKey);
	if (detentFor !== resetKey) {
		setDetentFor(resetKey);
		setDetentState('peek');
	}
	const shownRef = useRef(false);
	useLayoutEffect(() => {
		detentRef.current = 'peek';
		if (!enabled) {
			shownRef.current = false;
			animation.current?.stop();
			stopMomentum();
			return;
		}
		if (!shownRef.current) {
			shownRef.current = true;
			y.jump(live.current.metrics.fullHeight + 32);
		}
		animateTo(live.current.metrics.peekOffset);
	}, [enabled, dayKey, y, animateTo, stopMomentum]);

	// A new viewport size (rotation, a toolbar appearing) re-seats the sheet at its detent at once.
	useEffect(() => {
		if (!live.current.enabled || !shownRef.current) {
			return;
		}
		animation.current?.stop();
		y.jump(detentRef.current === 'full' ? 0 : metrics.peekOffset);
	}, [metrics.peekOffset, metrics.fullHeight, y]);

	// Report the sheet's live top edge so the 3D view can keep the pup framed above it.
	useEffect(() => {
		const report = (value: number) => {
			if (live.current.enabled) {
				live.current.onCover?.(live.current.metrics.fullTop + value);
			}
		};
		if (enabled) {
			report(y.get());
		} else {
			live.current.onCover?.(null);
		}
		return y.on('change', report);
	}, [enabled, y, metrics.fullTop]);

	// Touch and wheel gestures. Attached by hand: they must be able to cancel scrolling (React's are passive).
	useEffect(() => {
		const sheet = sheetElement;
		if (!sheet || !enabled) {
			return undefined;
		}
		const gesture = {
			mode: 'idle' as GestureMode,
			id: -1,
			startX: 0,
			startY: 0,
			lastY: 0,
			lastTime: 0,
			velocity: 0,
			inScroller: false,
			/** The touch caught the sheet while it was still settling. */
			caught: false,
		};
		const wheel = { total: 0, lastTime: 0, startedAtTop: false, lockedUntil: 0 };

		const scroller = () => scrollElement.current;
		const maxScroll = (element: HTMLElement) => Math.max(0, element.scrollHeight - element.clientHeight);

		const startMomentum = (velocity: number) => {
			const element = scroller();
			if (!element || live.current.reducedMotion || Math.abs(velocity) < MIN_MOMENTUM_SPEED) {
				return;
			}
			let speed = velocity;
			let last = performance.now();
			const step = (now: number) => {
				const elapsed = Math.min(now - last, 48);
				last = now;
				const before = element.scrollTop;
				const next = Math.min(maxScroll(element), Math.max(0, before + (speed * elapsed) / 1000));
				element.scrollTop = next;
				speed *= Math.pow(SCROLL_DECELERATION, elapsed);
				if (Math.abs(speed) < MIN_MOMENTUM_SPEED || next === before) {
					momentumFrame.current = 0;
					return;
				}
				momentumFrame.current = requestAnimationFrame(step);
			};
			momentumFrame.current = requestAnimationFrame(step);
		};

		const findTouch = (list: TouchList) => {
			for (let index = 0; index < list.length; index += 1) {
				const touch = list.item(index);
				if (touch && touch.identifier === gesture.id) {
					return touch;
				}
			}
			return null;
		};

		const onTouchStart = (event: TouchEvent) => {
			if (event.touches.length > 1) {
				// A second finger: leave the gesture to the first one.
				return;
			}
			// (A lone new finger starts afresh, even if the last gesture's end was never delivered.)
			const touch = event.changedTouches.item(0);
			if (!touch) {
				return;
			}
			stopMomentum();
			const settling = animation.current !== null && Math.abs(y.getVelocity()) > 1;
			animation.current?.stop();
			animation.current = null;
			gesture.mode = 'pending';
			gesture.id = touch.identifier;
			gesture.startX = touch.clientX;
			gesture.startY = touch.clientY;
			gesture.lastY = touch.clientY;
			gesture.lastTime = event.timeStamp;
			gesture.velocity = 0;
			gesture.caught = settling;
			const element = scroller();
			gesture.inScroller = element !== null && event.target instanceof Node && element.contains(event.target);
		};

		const onTouchMove = (event: TouchEvent) => {
			if (gesture.mode === 'idle') {
				return;
			}
			const touch = findTouch(event.changedTouches);
			if (!touch) {
				return;
			}
			const element = scroller();
			const dy = touch.clientY - gesture.lastY;
			const dt = event.timeStamp - gesture.lastTime;
			if (dt > 0) {
				// Smoothed finger velocity (px/s), weighted towards the newest movement.
				const instant = (dy / dt) * 1000;
				gesture.velocity = gesture.velocity * 0.25 + instant * 0.75;
			}
			gesture.lastY = touch.clientY;
			gesture.lastTime = event.timeStamp;
			const sheetOffset = y.get();
			const expanded = sheetOffset <= 0.5;

			if (gesture.mode === 'pending') {
				const totalX = touch.clientX - gesture.startX;
				const totalY = touch.clientY - gesture.startY;
				if (Math.abs(totalX) < TOUCH_SLOP && Math.abs(totalY) < TOUCH_SLOP) {
					// Until the sheet is expanded nothing in it may scroll natively, so hold the browser off from the start.
					if (!expanded && event.cancelable) {
						event.preventDefault();
					}
					return;
				}
				if (Math.abs(totalX) > Math.abs(totalY) * 1.2) {
					gesture.mode = 'native';
					return;
				}
				const atTop = !element || element.scrollTop <= 0;
				const wantsSheet = !expanded || !gesture.inScroller || (totalY > 0 && atTop);
				gesture.mode = wantsSheet && event.cancelable ? 'sheet' : 'native';
			}

			if (gesture.mode === 'native') {
				// Scrolled back up to the top of the text and still pulling down: the sheet takes over, if the browser
				// still lets this gesture be cancelled (it will not once its own scrolling has begun).
				const atTop = !element || element.scrollTop <= 0;
				if (!(expanded && gesture.inScroller && atTop && dy > 0 && event.cancelable)) {
					return;
				}
				gesture.mode = 'sheet';
			}

			if (event.cancelable) {
				event.preventDefault();
			}
			if (gesture.mode === 'scroll' && element) {
				const nextScroll = element.scrollTop - dy;
				if (nextScroll >= 0) {
					element.scrollTop = Math.min(nextScroll, maxScroll(element));
					return;
				}
				// Back at the top of the text: the rest of the movement pulls the sheet down.
				element.scrollTop = 0;
				gesture.mode = 'sheet';
				y.set(-nextScroll);
				if (detentRef.current === 'full') {
					setDetent('peek');
				}
				return;
			}
			let next = sheetOffset + dy;
			if (next < 0) {
				// Fully expanded mid-drag: carry on by scrolling the text (only drags that began on the text do).
				if (gesture.inScroller && element) {
					element.scrollTop = Math.min(element.scrollTop - next, maxScroll(element));
					gesture.mode = 'scroll';
				}
				next = 0;
			}
			y.set(next);
			const nextDetent: SheetDetent = next <= 0.5 ? 'full' : 'peek';
			if (nextDetent !== detentRef.current) {
				setDetent(nextDetent);
			}
		};

		const onTouchEnd = (event: TouchEvent) => {
			if (gesture.mode === 'idle' || !findTouch(event.changedTouches)) {
				return;
			}
			const mode = gesture.mode;
			// A finger that stopped before lifting carries no fling.
			const stale = event.timeStamp - gesture.lastTime > 90;
			const velocity = stale ? 0 : gesture.velocity;
			gesture.mode = 'idle';
			gesture.id = -1;
			if (event.type === 'touchcancel') {
				snapTo(y.get() < live.current.metrics.peekOffset / 2 ? 'full' : 'peek');
				return;
			}
			if (mode === 'sheet') {
				release(velocity);
			} else if (mode === 'scroll') {
				lastDragEnd.current = performance.now();
				setDetent('full');
				startMomentum(-velocity);
			} else if (gesture.caught) {
				// Caught mid-settle and let go without dragging: finish settling where it was heading.
				snapTo(y.get() < live.current.metrics.peekOffset / 2 ? 'full' : 'peek');
			}
		};

		const onWheel = (event: WheelEvent) => {
			if (Math.abs(event.deltaX) > Math.abs(event.deltaY) || event.ctrlKey) {
				return;
			}
			const now = event.timeStamp;
			const element = scroller();
			const newGesture = now - wheel.lastTime > WHEEL_GESTURE_GAP_MS;
			wheel.lastTime = now;
			if (newGesture) {
				wheel.total = 0;
				wheel.startedAtTop = !element || element.scrollTop <= 0;
			}
			if (now < wheel.lockedUntil) {
				event.preventDefault();
				return;
			}
			const delta = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
			if (detentRef.current !== 'full') {
				event.preventDefault();
				wheel.total = Math.max(0, wheel.total + delta);
				if (wheel.total > WHEEL_EXPAND_DISTANCE) {
					wheel.lockedUntil = now + WHEEL_LOCK_MS;
					snapTo('full');
				}
				return;
			}
			const atTop = !element || element.scrollTop <= 0;
			if (delta < 0 && atTop && wheel.startedAtTop) {
				event.preventDefault();
				wheel.total += delta;
				if (wheel.total < -WHEEL_COLLAPSE_DISTANCE) {
					wheel.lockedUntil = now + WHEEL_LOCK_MS;
					snapTo('peek');
				}
				return;
			}
			wheel.total = 0;
		};

		// Keyboard focus landing in the text below the fold means the reader wants it: expand to read it.
		const onFocusIn = (event: FocusEvent) => {
			const element = scroller();
			if (
				detentRef.current !== 'full' &&
				element &&
				event.target instanceof HTMLElement &&
				element.contains(event.target) &&
				event.target.matches(':focus-visible')
			) {
				snapTo('full');
			}
		};

		// The click that ends a drag (a mouse released over the handle, say) is not a tap.
		const onClickCapture = (event: MouseEvent) => {
			if (performance.now() - lastDragEnd.current < CLICK_AFTER_DRAG_MS) {
				event.preventDefault();
				event.stopPropagation();
			}
		};

		sheet.addEventListener('touchstart', onTouchStart, { passive: true });
		sheet.addEventListener('touchmove', onTouchMove, { passive: false });
		sheet.addEventListener('touchend', onTouchEnd);
		sheet.addEventListener('touchcancel', onTouchEnd);
		sheet.addEventListener('wheel', onWheel, { passive: false });
		sheet.addEventListener('focusin', onFocusIn);
		sheet.addEventListener('click', onClickCapture, true);
		return () => {
			sheet.removeEventListener('touchstart', onTouchStart);
			sheet.removeEventListener('touchmove', onTouchMove);
			sheet.removeEventListener('touchend', onTouchEnd);
			sheet.removeEventListener('touchcancel', onTouchEnd);
			sheet.removeEventListener('wheel', onWheel);
			sheet.removeEventListener('focusin', onFocusIn);
			sheet.removeEventListener('click', onClickCapture, true);
			stopMomentum();
		};
	}, [sheetElement, enabled, y, release, snapTo, setDetent, stopMomentum]);

	const onHeaderPointerDown = useCallback(
		(event: ReactPointerEvent) => {
			if (event.pointerType === 'touch' || event.button !== 0) {
				return;
			}
			if (event.target instanceof Element && event.target.closest('a, [data-sheet-no-drag]')) {
				return;
			}
			const pointerId = event.pointerId;
			const startY = event.clientY;
			const startOffset = y.get();
			let lastY = startY;
			let lastTime = event.timeStamp;
			let velocity = 0;
			let dragging = false;
			const onMove = (move: PointerEvent) => {
				if (move.pointerId !== pointerId) {
					return;
				}
				const dt = move.timeStamp - lastTime;
				if (dt > 0) {
					velocity = velocity * 0.25 + ((move.clientY - lastY) / dt) * 1000 * 0.75;
				}
				lastY = move.clientY;
				lastTime = move.timeStamp;
				if (!dragging && Math.abs(move.clientY - startY) < MOUSE_SLOP) {
					return;
				}
				if (!dragging) {
					dragging = true;
					stopMomentum();
					animation.current?.stop();
				}
				y.set(Math.max(0, startOffset + move.clientY - startY));
			};
			const onUp = (up: PointerEvent) => {
				if (up.pointerId !== pointerId) {
					return;
				}
				window.removeEventListener('pointermove', onMove);
				window.removeEventListener('pointerup', onUp);
				window.removeEventListener('pointercancel', onUp);
				if (dragging) {
					release(up.timeStamp - lastTime > 90 ? 0 : velocity);
				}
			};
			window.addEventListener('pointermove', onMove);
			window.addEventListener('pointerup', onUp);
			window.addEventListener('pointercancel', onUp);
		},
		[release, stopMomentum, y],
	);

	const scrollRef = useCallback((element: HTMLDivElement | null) => {
		scrollElement.current = element;
	}, []);

	return {
		y,
		detent,
		hiddenY,
		sheetRef: setSheetElement,
		scrollRef,
		snapTo,
		toggle,
		onHeaderPointerDown,
	};
}
