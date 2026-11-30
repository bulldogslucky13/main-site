import { useState } from 'react';
import { usePassage } from '~/client/domains/advent/lib/use-passage';
import type { PassageResult } from '~/client/domains/advent/types';

const COLLAPSE_AFTER_CHARS = 650;

function fallbackUrl(reference: string): string {
	return `https://www.esv.org/${encodeURIComponent(reference)}/`;
}

function ReferenceLinks({ passages }: { passages: { reference: string; url: string }[] }) {
	return (
		<ul className="flex flex-wrap gap-2" aria-label="Scripture references">
			{passages.map((passage) => (
				<li key={passage.reference}>
					<a
						href={passage.url}
						target="_blank"
						rel="noopener noreferrer"
						className="inline-flex min-h-[44px] items-center rounded-full border border-[#d9b36a] bg-white/70 px-4 text-[15px] font-semibold text-[#7d1820] underline-offset-2 hover:underline focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[#b8862f]"
					>
						{passage.reference}
						<span className="sr-only"> (opens on esv.org)</span>
					</a>
				</li>
			))}
		</ul>
	);
}

const VERSE_MARKER = /\[(\d+(?::\d+)?)\]\s*/g;

/** Split a paragraph on "[N] " markers into plain text and verse-number pieces. Text without markers is one piece. */
function parseVerses(paragraph: string): { verse?: string; text: string }[] {
	const pieces: { verse?: string; text: string }[] = [];
	let last = 0;
	let pendingVerse: string | undefined;
	for (const match of paragraph.matchAll(VERSE_MARKER)) {
		const text = paragraph.slice(last, match.index);
		if (text.trim() || pendingVerse) pieces.push({ verse: pendingVerse, text });
		pendingVerse = match[1];
		last = (match.index ?? 0) + match[0].length;
	}
	const tail = paragraph.slice(last);
	if (tail || pendingVerse) pieces.push({ verse: pendingVerse, text: tail });
	return pieces;
}

function PassageParagraph({ paragraph }: { paragraph: string }) {
	return (
		<>
			{parseVerses(paragraph).map((piece, index) => (
				// Pieces are derived from a static string; order is stable.
				<span key={index}>
					{piece.verse ? (
						<sup className="mr-[0.3em] select-none align-baseline text-[0.62em] font-semibold tabular-nums text-[#a3212a]/70 [vertical-align:0.55em]">
							{piece.verse}
						</sup>
					) : null}
					{piece.text}
				</span>
			))}
		</>
	);
}

function PassageText({ passage }: { passage: PassageResult }) {
	if (!passage.paragraphs) {
		return (
			<p className="text-[15px] italic text-[#5b4a3c]">
				<a
					href={passage.url}
					target="_blank"
					rel="noopener noreferrer"
					className="font-semibold text-[#7d1820] underline"
				>
					Read {passage.reference} on esv.org
				</a>
			</p>
		);
	}
	return (
		<>
			{passage.paragraphs.map((paragraph, index) => (
				// Paragraph order is stable for a given passage.
				<p key={index} className="mb-3 last:mb-0">
					<PassageParagraph paragraph={paragraph} />
				</p>
			))}
		</>
	);
}

export function PassageSection({ day, references }: { day: number; references: string[] }) {
	const state = usePassage(day);
	const [expanded, setExpanded] = useState(false);
	// Collapse again whenever the day changes (adjusting state during render, not in an effect).
	const [expandedFor, setExpandedFor] = useState(day);
	if (expandedFor !== day) {
		setExpandedFor(day);
		setExpanded(false);
	}

	const fallbackPassages = references.map((reference) => ({ reference, url: fallbackUrl(reference) }));

	if (state.status === 'loading') {
		return (
			<div aria-busy="true" aria-live="polite">
				<ReferenceLinks passages={fallbackPassages} />
				<div className="mt-5 space-y-3" aria-hidden="true">
					{[92, 100, 84, 96, 60].map((width) => (
						<div
							key={width}
							className="h-4 animate-pulse rounded-full bg-[#eadcc2]"
							style={{ width: `${width}%` }}
						/>
					))}
				</div>
				<span className="sr-only">Loading scripture…</span>
			</div>
		);
	}

	if (state.status === 'error' || !state.data.available) {
		const passages = state.status === 'ready' ? state.data.passages : fallbackPassages;
		return (
			<div>
				<ReferenceLinks passages={passages} />
				<p className="mt-3 text-[15px] text-[#6b5848]">
					{state.status === 'error'
						? 'We couldn’t load the scripture text just now. Tap a reference above to read it on esv.org.'
						: 'Tap a reference above to read the passage.'}
				</p>
			</div>
		);
	}

	const { passages, copyright } = state.data;
	const totalChars = passages.reduce(
		(sum, passage) => sum + (passage.paragraphs ?? []).reduce((inner, paragraph) => inner + paragraph.length, 0),
		0,
	);
	const collapsible = totalChars > COLLAPSE_AFTER_CHARS;
	const collapsed = collapsible && !expanded;
	const regionId = `advent-passage-${day}`;

	return (
		<div>
			<ReferenceLinks passages={passages} />
			<div className="relative mt-5">
				<div
					id={regionId}
					className={`space-y-6 overflow-hidden advent-reading text-[18px] leading-[1.7] text-[#2a1d16] ${
						collapsed ? 'max-h-[15rem]' : ''
					}`}
				>
					{passages.map((passage) => (
						<section key={passage.reference} aria-label={passage.reference}>
							<h4 className="mb-2 text-[13px] font-bold uppercase tracking-[0.14em] text-[#a3212a]">
								{passage.reference}
							</h4>
							<PassageText passage={passage} />
						</section>
					))}
				</div>
				{collapsed ? (
					<div
						className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-b from-transparent to-[#fbf6ec]"
						aria-hidden="true"
					/>
				) : null}
			</div>
			{collapsible ? (
				<button
					type="button"
					aria-expanded={expanded}
					aria-controls={regionId}
					onClick={() => setExpanded((value) => !value)}
					className="mt-3 inline-flex min-h-[44px] items-center rounded-full px-1 text-[15px] font-semibold text-[#7d1820] underline underline-offset-4 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[#b8862f]"
				>
					{expanded ? 'Show less' : 'Read full passage'}
				</button>
			) : null}
			<p className="mt-4 text-[12px] leading-snug text-[#7a6757]">{copyright}</p>
		</div>
	);
}
