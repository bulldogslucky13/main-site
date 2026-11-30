/** Small decorative SVGs shared by the overlays. All are aria-hidden. */

export function HollySprig({ className }: { className?: string }) {
	return (
		<svg viewBox="0 0 48 28" className={className} aria-hidden="true" focusable="false">
			<path
				d="M24 15c-3-6-10-9-18-8 2 2 1 5 3 6-2 1-2 3-1 5 6 1 12-1 16-3z"
				fill="#2b7c49"
				stroke="#1a5532"
				strokeWidth="0.8"
			/>
			<path
				d="M24 15c3-6 10-9 18-8-2 2-1 5-3 6 2 1 2 3 1 5-6 1-12-1-16-3z"
				fill="#24693d"
				stroke="#1a5532"
				strokeWidth="0.8"
			/>
			<circle cx="21" cy="17" r="3.2" fill="#c8202c" />
			<circle cx="27" cy="17" r="3.2" fill="#d9283a" />
			<circle cx="24" cy="12.5" r="3.2" fill="#b81b28" />
			<circle cx="23" cy="11.6" r="0.9" fill="#ffd7d7" opacity="0.7" />
		</svg>
	);
}

export function StarGlyph({ className }: { className?: string }) {
	return (
		<svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
			<path
				d="M12 1.8l2.9 6.6 7.1.6-5.4 4.7 1.6 7-6.2-3.8-6.2 3.8 1.6-7L2 9l7.1-.6z"
				fill="currentColor"
			/>
		</svg>
	);
}

export function Divider() {
	return (
		<div className="my-7 flex items-center gap-3 text-[#c9963c]" aria-hidden="true">
			<span className="h-px flex-1 bg-gradient-to-r from-transparent to-[#d9b36a]" />
			<StarGlyph className="h-3.5 w-3.5" />
			<span className="h-px flex-1 bg-gradient-to-l from-transparent to-[#d9b36a]" />
		</div>
	);
}
