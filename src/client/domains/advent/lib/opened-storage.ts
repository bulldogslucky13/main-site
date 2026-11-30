import { ADVENT_DOOR_COUNT } from '~/client/domains/advent/lib/unlock';

const OPENED_PREFIX = 'advent:opened:';
const HINT_KEY = 'advent:hint-dismissed';

function safeGet(key: string): string | null {
	try {
		return window.localStorage.getItem(key);
	} catch {
		return null;
	}
}

function safeSet(key: string, value: string): void {
	try {
		window.localStorage.setItem(key, value);
	} catch {
		// Private mode or storage disabled: the calendar still works for this visit.
	}
}

/** Opened doors for one season (keyed by season year so last year's doors start closed again). */
export function loadOpenedDays(seasonYear: number): Set<number> {
	const raw = safeGet(`${OPENED_PREFIX}${seasonYear}`);
	const result = new Set<number>();
	if (!raw) {
		return result;
	}
	try {
		const parsed: unknown = JSON.parse(raw);
		if (Array.isArray(parsed)) {
			for (const value of parsed) {
				if (typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= ADVENT_DOOR_COUNT) {
					result.add(value);
				}
			}
		}
	} catch {
		// Ignore corrupt storage.
	}
	return result;
}

export function saveOpenedDays(seasonYear: number, days: Set<number>): void {
	safeSet(
		`${OPENED_PREFIX}${seasonYear}`,
		JSON.stringify(Array.from(days).sort((a, b) => a - b)),
	);
}

export function loadHintDismissed(): boolean {
	return safeGet(HINT_KEY) === '1';
}

export function saveHintDismissed(): void {
	safeSet(HINT_KEY, '1');
}

const SOUND_KEY = 'advent:sound';
const PUP_HINT_KEY = 'advent:pup-hint-seen';

/** The visitor's remembered sound choice. Off unless they turned it on before. */
export function loadSoundOn(): boolean {
	return safeGet(SOUND_KEY) === 'on';
}

export function saveSoundOn(on: boolean): void {
	safeSet(SOUND_KEY, on ? 'on' : 'off');
}

const WELCOME_KEY = 'advent:welcome-seen';

/** The first-visit welcome card was dismissed. Without storage it reads false, so the card shows once per page load. */
export function loadWelcomeSeen(): boolean {
	return safeGet(WELCOME_KEY) === '1';
}

export function saveWelcomeSeen(): void {
	safeSet(WELCOME_KEY, '1');
}

export function loadPupHintSeen(): boolean {
	return safeGet(PUP_HINT_KEY) === '1';
}

export function savePupHintSeen(): void {
	safeSet(PUP_HINT_KEY, '1');
}
