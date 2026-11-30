import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createAdventAudio } from '~/client/domains/advent/audio/create-advent-audio';
import { loadSoundOn, saveSoundOn } from '~/client/domains/advent/lib/opened-storage';
import type { AdventAudio, AdventSfx } from '~/client/domains/advent/types';

/** Marks the sound toggle(s) so the re-arm listener leaves those clicks to the toggle itself. */
export const SOUND_TOGGLE_ATTRIBUTE = 'data-advent-sound-toggle';

export interface AdventSound {
	/** False when Web Audio is missing or failed: hide the toggle and stay silent. */
	available: boolean;
	/** The visitor's choice (a remembered "on" is armed until their first interaction of the visit). */
	on: boolean;
	toggle(): void;
	/** Turn sound on (never off). Call it straight from a click handler: browsers only start audio inside a gesture. */
	turnOn(): void;
	play(sfx: AdventSfx, day?: number): void;
}

function hasWebAudio(): boolean {
	return typeof window !== 'undefined' && (typeof window.AudioContext === 'function' || 'webkitAudioContext' in window);
}

interface AudioDebug {
	readonly enabled: boolean;
	readonly preference: string | null;
	readonly contexts: AudioContext[];
	readonly states: AudioContextState[];
	/** Recent sound effects that were sent to the engine, with a timestamp in ms. */
	readonly played: { sfx: AdventSfx; day: number | undefined; at: number }[];
}

interface DebugHandle {
	record(sfx: AdventSfx, day: number | undefined): void;
	remove(): void;
}

const NO_DEBUG: DebugHandle = { record: () => undefined, remove: () => undefined };

/**
 * Development only: count AudioContexts as they are created (so it is possible to check none exist before the
 * visitor opts in) and expose them on `window.__adventAudioDebug`. Returns a cleanup that restores everything.
 */
function installAudioDebug(getAudio: () => AdventAudio | null): DebugHandle {
	if (process.env.NODE_ENV !== 'development' || typeof window.AudioContext !== 'function') {
		return NO_DEBUG;
	}
	const Original = window.AudioContext;
	const contexts: AudioContext[] = [];
	class TrackedAudioContext extends Original {
		constructor(contextOptions?: AudioContextOptions) {
			super(contextOptions);
			contexts.push(this);
		}
	}
	window.AudioContext = TrackedAudioContext;
	const debug: AudioDebug = {
		get enabled() {
			return getAudio()?.enabled ?? false;
		},
		get preference() {
			try {
				return window.localStorage.getItem('advent:sound');
			} catch {
				return null;
			}
		},
		contexts,
		get states() {
			return contexts.map((context) => context.state);
		},
		played: [],
	};
	const host = window as unknown as { __adventAudioDebug?: AudioDebug };
	host.__adventAudioDebug = debug;
	return {
		record(sfx, day) {
			debug.played.push({ sfx, day, at: Math.round(performance.now()) });
			if (debug.played.length > 50) {
				debug.played.shift();
			}
		},
		remove() {
			if (window.AudioContext === TrackedAudioContext) {
				window.AudioContext = Original;
			}
			if (host.__adventAudioDebug === debug) {
				delete host.__adventAudioDebug;
			}
		},
	};
}

/**
 * One AdventAudio for the calendar's lifetime. Sound is off by default; nothing audio-related starts until the
 * visitor opts in with a gesture. A remembered "on" re-arms on their first pointer or key interaction.
 */
export function useAdventAudio(): AdventSound {
	const audioRef = useRef<AdventAudio | null>(null);
	const debugRef = useRef<DebugHandle>(NO_DEBUG);
	/** True once setEnabled(true) has been requested from a gesture this visit. */
	const liveRef = useRef(false);
	const [available, setAvailable] = useState(hasWebAudio);
	const [on, setOn] = useState(loadSoundOn);
	const onRef = useRef(on);
	useLayoutEffect(() => {
		onRef.current = on;
	}, [on]);

	const fail = useCallback((error: unknown) => {
		console.warn('Advent calendar: audio is unavailable, carrying on silently.', error);
		liveRef.current = false;
		setAvailable(false);
	}, []);

	const apply = useCallback(
		(enable: boolean) => {
			const audio = audioRef.current;
			if (!audio) {
				return;
			}
			liveRef.current = enable;
			let pending: Promise<void>;
			try {
				pending = audio.setEnabled(enable);
			} catch (error) {
				fail(error);
				return;
			}
			pending
				.then(() => {
					if (!enable || !liveRef.current || audioRef.current !== audio) {
						return;
					}
					if (!audio.enabled) {
						// The engine could not build an AudioContext: hide the toggle and stay silent.
						fail(new Error('Web Audio could not start'));
						return;
					}
					audio.setMusicPaused(document.hidden);
				})
				.catch(fail);
		},
		[fail],
	);

	useEffect(() => {
		if (!hasWebAudio()) {
			// `available` already starts false without Web Audio (this hook only runs client-side).
			return undefined;
		}
		const debug = installAudioDebug(() => audioRef.current);
		debugRef.current = debug;
		let audio: AdventAudio;
		try {
			audio = createAdventAudio();
		} catch (error) {
			debug.remove();
			debugRef.current = NO_DEBUG;
			// Whether the engine can be built is only known by trying, here; hide the toggle if it can't.
			// eslint-disable-next-line react-hooks/set-state-in-effect
			fail(error);
			return undefined;
		}
		audioRef.current = audio;
		const onVisibility = () => {
			if (liveRef.current) {
				audio.setMusicPaused(document.hidden);
			}
		};
		document.addEventListener('visibilitychange', onVisibility);
		return () => {
			document.removeEventListener('visibilitychange', onVisibility);
			audioRef.current = null;
			liveRef.current = false;
			audio.dispose();
			debug.remove();
			debugRef.current = NO_DEBUG;
		};
	}, [fail]);

	// Browsers only allow audio after a gesture, so a remembered "on" waits for the first interaction.
	useEffect(() => {
		if (!on || !available || liveRef.current) {
			return undefined;
		}
		const arm = (event: Event) => {
			if (event instanceof KeyboardEvent && (event.key === 'Escape' || event.repeat)) {
				return;
			}
			if (event.target instanceof Element && event.target.closest(`[${SOUND_TOGGLE_ATTRIBUTE}]`)) {
				// The toggle handles its own click.
				return;
			}
			remove();
			if (onRef.current && !liveRef.current) {
				apply(true);
			}
		};
		// pointerup (not pointerdown) because touch only counts as a user activation when the finger lifts.
		const remove = () => {
			window.removeEventListener('pointerup', arm, true);
			window.removeEventListener('keydown', arm, true);
		};
		window.addEventListener('pointerup', arm, true);
		window.addEventListener('keydown', arm, true);
		return remove;
	}, [on, available, apply]);

	const setChoice = useCallback(
		(next: boolean) => {
			onRef.current = next;
			setOn(next);
			saveSoundOn(next);
			apply(next);
		},
		[apply],
	);

	const toggle = useCallback(() => setChoice(!onRef.current), [setChoice]);

	const turnOn = useCallback(() => {
		// Already playing (e.g. a remembered "on" was re-armed by this same tap): nothing to do.
		if (onRef.current && liveRef.current) {
			return;
		}
		setChoice(true);
	}, [setChoice]);

	const play = useCallback((sfx: AdventSfx, day?: number) => {
		if (liveRef.current && audioRef.current) {
			audioRef.current.play(sfx, day === undefined ? undefined : { day });
			debugRef.current.record(sfx, day);
		}
	}, []);

	return {
		available,
		on,
		toggle,
		turnOn,
		play,
	};
}
