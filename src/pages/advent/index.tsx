import dynamic from 'next/dynamic';
import Head from 'next/head';

const TITLE = 'Old Time Christmas — An Advent Calendar';
const DESCRIPTION =
	'Open a door each day from December 1 to 25: a festive 3D advent calendar with a daily devotional from Wildwood Community Church’s “Old Time Christmas: Old Testament Promises Kept”.';
const NIGHT = '#071030';

function CalendarLoading() {
	return (
		<div className="fixed inset-0 flex items-center justify-center" style={{ background: NIGHT }}>
			<p className="animate-pulse text-[15px] tracking-wide" style={{ color: '#f3d68a' }}>
				Lighting the candles…
			</p>
		</div>
	);
}

// three.js needs the browser, so the calendar renders client-side only.
const AdventCalendar = dynamic(
	() => import('~/client/domains/advent/advent-calendar').then((module) => module.AdventCalendar),
	{ ssr: false, loading: CalendarLoading },
);

export default function AdventPage() {
	return (
		<>
			<Head>
				<title>{TITLE}</title>
				<meta name="description" content={DESCRIPTION} key="description" />
				<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
				<meta name="theme-color" content={NIGHT} />
				<meta property="og:type" content="website" />
				<meta property="og:title" content={TITLE} />
				<meta property="og:description" content={DESCRIPTION} />
				<meta name="twitter:card" content="summary" />
			</Head>
			<AdventCalendar />
			<style jsx global>{`
				html,
				body,
				body.bg-white {
					background: ${NIGHT} !important;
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
			`}</style>
		</>
	);
}
