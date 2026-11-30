import type { NextApiRequest, NextApiResponse } from 'next';

import { getAdventDay } from '~/client/domains/advent/content/days';
import { ESV_COPYRIGHT, esvUrl, fetchEsvPassage } from '~/client/domains/advent/content/esv';
import type { PassageResponse, PassageResult } from '~/client/domains/advent/types';

type Body = PassageResponse | { error: string };

export default async function handler(req: NextApiRequest, res: NextApiResponse<Body>) {
	if (req.method !== 'GET') {
		res.setHeader('Allow', 'GET');
		return res.status(405).json({ error: 'Method not allowed' });
	}

	const raw = Array.isArray(req.query.day) ? req.query.day[0] : req.query.day;
	const dayNumber = raw !== undefined && /^\d{1,2}$/.test(raw) ? Number(raw) : NaN;
	const entry = Number.isInteger(dayNumber) ? getAdventDay(dayNumber) : undefined;
	if (!entry) {
		return res.status(400).json({ error: 'Query parameter "day" must be an integer from 1 to 25' });
	}

	const apiKey = process.env.ESV_API_KEY_V2 || process.env.ESV_API_KEY;
	let passages: PassageResult[] = entry.references.map((reference) => ({ reference, url: esvUrl(reference) }));
	let allFetched = false;

	if (apiKey) {
		const fetched = await Promise.all(entry.references.map((reference) => fetchEsvPassage(reference, apiKey)));
		passages = passages.map((passage, i) => {
			const paragraphs = fetched[i];
			return paragraphs ? { ...passage, paragraphs } : passage;
		});
		allFetched = fetched.every(Boolean);
	} else {
		console.warn('[advent] ESV_API_KEY_V2 / ESV_API_KEY is not set; serving reference links only');
	}

	const available = passages.some((p) => p.paragraphs !== undefined);
	if (allFetched) {
		res.setHeader('Cache-Control', 'public, s-maxage=86400, stale-while-revalidate=604800');
	} else {
		res.setHeader('Cache-Control', 'no-store');
	}
	return res.status(200).json({ day: entry.day, available, passages, copyright: ESV_COPYRIGHT });
}
