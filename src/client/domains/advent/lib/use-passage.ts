import { useEffect, useState } from 'react';
import type { PassageResponse } from '~/client/domains/advent/types';

export type PassageState =
	| { status: 'loading' }
	| { status: 'ready'; data: PassageResponse }
	| { status: 'error' };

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
	const [state, setState] = useState<PassageState>(() => {
		const cached = day === null ? undefined : cache.get(day);
		return cached ? { status: 'ready', data: cached } : { status: 'loading' };
	});

	useEffect(() => {
		if (day === null) {
			return undefined;
		}
		const cached = cache.get(day);
		if (cached) {
			setState({ status: 'ready', data: cached });
			return undefined;
		}
		setState({ status: 'loading' });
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
				setState({ status: 'ready', data: json });
			})
			.catch(() => {
				if (!controller.signal.aborted) {
					setState({ status: 'error' });
				}
			});
		return () => controller.abort();
	}, [day]);

	return state;
}
