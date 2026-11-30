/**
 * Pure advent date logic. No DOM, no imports, so it can be exercised from a plain Node script.
 *
 * Rules:
 * - Door N unlocks at local midnight on December N of the current season. Earlier doors stay open.
 * - From December 26 through January 31 every door is open (Christmastide).
 * - Any other time of year every door is locked and we count down to December 1.
 */

export const ADVENT_DOOR_COUNT = 25;

export type SeasonPhase = 'waiting' | 'advent' | 'christmastide';

export interface SeasonState {
	phase: SeasonPhase;
	/** The year whose December this season belongs to (January belongs to the previous year's season). */
	seasonYear: number;
	/** Highest unlocked day, 0..25. Every day <= this is openable. */
	unlockedThrough: number;
	/** Day of Advent that is "today" (1..25) during Advent, otherwise null. */
	today: number | null;
	/** Door to highlight as the invitation to tap. Today during Advent, 25 when everything is open. */
	featuredDay: number | null;
	/** Whole calendar days until December 1 while waiting, otherwise null. */
	daysUntilAdvent: number | null;
	/** True when an override forced every door open. */
	forcedUnlock: boolean;
}

export interface UnlockOverrides {
	/** Simulated "now" from ?date=YYYY-MM-DD (local midnight of that date). */
	date: Date | null;
	/** ?unlock=all */
	unlockAll: boolean;
}

const DATE_PARAM = /^(\d{4})-(\d{1,2})-(\d{1,2})$/;

/** Parses `?date=2026-12-14` and `?unlock=all` from a query string (with or without the leading `?`). */
export function parseOverrides(search: string): UnlockOverrides {
	const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
	const unlockAll = (params.get('unlock') ?? '').toLowerCase() === 'all';
	const raw = params.get('date');
	let date: Date | null = null;
	if (raw) {
		const match = DATE_PARAM.exec(raw.trim());
		if (match) {
			const year = Number(match[1]);
			const month = Number(match[2]);
			const day = Number(match[3]);
			const candidate = new Date(year, month - 1, day);
			// Reject rollovers such as 2026-02-31.
			if (candidate.getFullYear() === year && candidate.getMonth() === month - 1 && candidate.getDate() === day) {
				date = candidate;
			}
		}
	}
	return { date, unlockAll };
}

function startOfDay(date: Date): Date {
	return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function wholeDaysBetween(from: Date, to: Date): number {
	// Use calendar dates (local) and round to absorb DST shifts.
	return Math.round((startOfDay(to).getTime() - startOfDay(from).getTime()) / 86_400_000);
}

export function getSeasonState(now: Date, overrides: Pick<UnlockOverrides, 'unlockAll'> = { unlockAll: false }): SeasonState {
	const month = now.getMonth(); // 0 = January, 11 = December
	const dayOfMonth = now.getDate();
	const year = now.getFullYear();

	let phase: SeasonPhase;
	let seasonYear: number;
	let unlockedThrough: number;
	let today: number | null = null;
	let daysUntilAdvent: number | null = null;

	if (month === 11 && dayOfMonth <= ADVENT_DOOR_COUNT) {
		phase = 'advent';
		seasonYear = year;
		unlockedThrough = dayOfMonth;
		today = dayOfMonth;
	} else if (month === 11 || month === 0) {
		phase = 'christmastide';
		seasonYear = month === 0 ? year - 1 : year;
		unlockedThrough = ADVENT_DOOR_COUNT;
	} else {
		phase = 'waiting';
		seasonYear = year;
		unlockedThrough = 0;
		daysUntilAdvent = wholeDaysBetween(now, new Date(year, 11, 1));
	}

	const forcedUnlock = overrides.unlockAll && unlockedThrough < ADVENT_DOOR_COUNT;
	if (overrides.unlockAll) {
		unlockedThrough = ADVENT_DOOR_COUNT;
	}

	const featuredDay = today ?? (unlockedThrough === ADVENT_DOOR_COUNT ? ADVENT_DOOR_COUNT : null);

	return { phase, seasonYear, unlockedThrough, today, featuredDay, daysUntilAdvent, forcedUnlock };
}

export function isDayUnlocked(state: SeasonState, day: number): boolean {
	return day >= 1 && day <= state.unlockedThrough;
}

export function unlockedDays(state: SeasonState): number[] {
	const days: number[] = [];
	for (let day = 1; day <= state.unlockedThrough; day += 1) {
		days.push(day);
	}
	return days;
}

/** Previous and next unlocked days around `day`, for reader navigation. */
export function neighborDays(state: SeasonState, day: number): { prev: number | null; next: number | null } {
	const prev = day - 1 >= 1 && isDayUnlocked(state, day - 1) ? day - 1 : null;
	const next = day + 1 <= ADVENT_DOOR_COUNT && isDayUnlocked(state, day + 1) ? day + 1 : null;
	return { prev, next };
}

/** Milliseconds until the next local midnight, used to refresh the unlock state while the page is open. */
export function msUntilNextMidnight(now: Date): number {
	const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
	return Math.max(1_000, next.getTime() - now.getTime());
}

export function formatDecemberDay(day: number): string {
	return `December ${day}`;
}
