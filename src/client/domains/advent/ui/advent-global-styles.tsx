import { DISPLAY_FONT_FAMILY, READING_FONT_FAMILY } from '~/client/domains/advent/fonts';

export const NIGHT_SKY = '#071030';

/** Page-wide styles for /advent: rendered by the page so they are in the server HTML from the first paint. */
export function AdventGlobalStyles() {
	return (
		<style jsx global>{`
			/* The calendar's night sky shows from the first paint, including overscroll. */
			html,
			body,
			body.bg-white {
				background: ${NIGHT_SKY} !important;
				overscroll-behavior: none;
			}
			body {
				-webkit-tap-highlight-color: transparent;
			}
			/* Tailwind 4's preflight no longer gives buttons a pointer cursor; keep the calendar's. */
			button:not(:disabled),
			[role='button']:not(:disabled) {
				cursor: pointer;
			}
			.advent-display {
				font-family: ${DISPLAY_FONT_FAMILY};
				font-optical-sizing: auto;
			}
			.advent-reading {
				font-family: ${READING_FONT_FAMILY};
			}
			@keyframes advent-fade-in {
				from {
					opacity: 0;
				}
				to {
					opacity: 1;
				}
			}
			@keyframes advent-slide-in {
				from {
					transform: translateX(100%);
				}
				to {
					transform: translateX(0);
				}
			}
			@keyframes advent-bob {
				0%,
				100% {
					transform: translateY(0);
				}
				50% {
					transform: translateY(-5px);
				}
			}
			@keyframes advent-twinkle {
				0%,
				100% {
					transform: scale(1) rotate(0deg);
					opacity: 1;
				}
				50% {
					transform: scale(1.25) rotate(20deg);
					opacity: 0.75;
				}
			}
			@keyframes advent-toast {
				from {
					opacity: 0;
					transform: translateY(10px) scale(0.96);
				}
				to {
					opacity: 1;
					transform: translateY(0) scale(1);
				}
			}
			.advent-fade-in {
				animation: advent-fade-in 0.25s ease-out;
			}
			.advent-slide-in {
				animation: advent-slide-in 0.32s cubic-bezier(0.2, 0.8, 0.2, 1);
			}
			.advent-hint {
				animation: advent-bob 2.4s ease-in-out infinite;
			}
			.advent-twinkle {
				animation: advent-twinkle 1.6s ease-in-out infinite;
			}
			.advent-toast {
				animation: advent-toast 0.22s ease-out;
			}
			@media (prefers-reduced-motion: reduce) {
				.advent-fade-in,
				.advent-slide-in,
				.advent-hint,
				.advent-twinkle,
				.advent-toast {
					animation: none;
				}
			}
		`}</style>
	);
}
