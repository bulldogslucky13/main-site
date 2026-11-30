/**
 * Server-side helpers for the ESV API. Import from API routes only: reads ESV_API_KEY_V2 (or ESV_API_KEY).
 * Terms: https://api.esv.org/ (max 500 verses or half a book per query/page, 5,000 queries/day,
 * 1,000/hour, 60/minute, do not store more than 500 verses, link to www.esv.org).
 */
const ESV_ENDPOINT = 'https://api.esv.org/v3/passage/text/';
const TIMEOUT_MS = 8000;

export const ESV_COPYRIGHT =
	'Scripture quotations are from the ESV® Bible (The Holy Bible, English Standard Version®), © 2001 by Crossway, a publishing ministry of Good News Publishers. Used by permission. All rights reserved. The ESV text may not be quoted in any publication made available to the public by a Creative Commons license. The ESV may not be translated into any other language.';

export function esvUrl(reference: string): string {
	return `https://www.esv.org/${encodeURIComponent(reference).replace(/%20/g, '+').replace(/%3A/gi, ':')}/`;
}

/** Turn ESV plain text into clean paragraphs. Defensive: tolerates stray markup, brackets and indentation. */
export function toParagraphs(raw: string): string[] {
	return raw
		.replace(/\r/g, '')
		.replace(/\s*\(ESV\)\s*$/, '')
		.split(/\n\s*\n/)
		.map((block) =>
			block
				.split('\n')
				.map((line) => line.trim())
				.filter(Boolean)
				.join(' ')
				.replace(/\s{2,}/g, ' ')
				// Normalize verse markers to "[N] ": one space after, and never glued to the previous word.
				.replace(/\s*\[(\d+(?::\d+)?)\]\s*/g, ' [$1] ')
				.trim(),
		)
		// Drop blocks that are empty or only a verse marker.
		.filter((p) => p.replace(/\[\d+(?::\d+)?\]/g, '').trim().length > 0);
}

/** Fetch one reference. Returns paragraphs, or undefined on any failure. Never throws, never logs the key. */
export async function fetchEsvPassage(reference: string, apiKey: string): Promise<string[] | undefined> {
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
	try {
		const params = new URLSearchParams({
			q: reference,
			'include-passage-references': 'false',
			'include-verse-numbers': 'true',
			'include-first-verse-numbers': 'true',
			'include-footnotes': 'false',
			'include-footnote-body': 'false',
			'include-headings': 'false',
			'include-short-copyright': 'false',
			'include-copyright': 'false',
			'include-passage-horizontal-lines': 'false',
			'include-heading-horizontal-lines': 'false',
			'include-selahs': 'false',
			'indent-using': 'space',
			'line-length': '0',
		});
		const res = await fetch(`${ESV_ENDPOINT}?${params.toString()}`, {
			headers: { Authorization: `Token ${apiKey}` },
			signal: controller.signal,
		});
		if (!res.ok) {
			console.error(`[advent] ESV API responded ${res.status} for "${reference}"`);
			return undefined;
		}
		const json: unknown = await res.json();
		const passages = (json as { passages?: unknown } | null)?.passages;
		if (!Array.isArray(passages)) return undefined;
		const text = passages.filter((p): p is string => typeof p === 'string').join('\n\n');
		const paragraphs = toParagraphs(text);
		return paragraphs.length > 0 ? paragraphs : undefined;
	} catch (error) {
		const name = error instanceof Error ? error.name : 'UnknownError';
		console.error(`[advent] ESV API request failed for "${reference}": ${name}`);
		return undefined;
	} finally {
		clearTimeout(timer);
	}
}
