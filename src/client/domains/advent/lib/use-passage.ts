import { useEffect, useState } from 'react';
import type { PassageResponse } from '~/client/domains/advent/types';

export type PassageState =
	| { status: 'loading' }
	| { status: 'ready'; data: PassageResponse }
	| { status: 'error' };

const LOADING: PassageState = { status: 'loading' };

const cache = new Map<number, PassageResponse>();

function isPassageResponse(value: unknown): value is PassageResponse {
	if (!value || typeof value !== 'object') {
		return false;
	}
	const candidate = value as Partial<PassageResponse>;
	return typeof candidate.available === 'boolean' && Array.isArray(candidate.passages);
}

/** Fetches ESV passage text for a day from /api/advent/passage, cached for the session. */
export function usePassage(day: number | null): PassageState {
	// The latest response, tagged with its day so a stale one is never shown for another day.
	const [fetched, setFetched] = useState<{ day: number; state: PassageState } | null>(null);

	useEffect(() => {
		if (day === null || cache.has(day)) {
			return undefined;
		}
		const controller = new AbortController();
		fetch(`/api/advent/passage?day=${day}`, { signal: controller.signal })
			.then(async (response) => {
				if (!response.ok) {
					throw new Error(`Passage request failed: ${response.status}`);
				}
				const json: unknown = await response.json();
				if (!isPassageResponse(json)) {
					throw new Error('Unexpected passage response');
				}
				if (json.available) {
					cache.set(day, json);
				}
				setFetched({ day, state: { status: 'ready', data: json } });
			})
			.catch(() => {
				if (!controller.signal.aborted) {
					setFetched({ day, state: { status: 'error' } });
				}
			});
		return () => controller.abort();
	}, [day]);

	if (day === null) {
		return LOADING;
	}
	const cached = cache.get(day);
	if (cached) {
		return { status: 'ready', data: cached };
	}
	return fetched?.day === day ? fetched.state : LOADING;
}
