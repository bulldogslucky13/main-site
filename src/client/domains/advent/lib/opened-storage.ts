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
