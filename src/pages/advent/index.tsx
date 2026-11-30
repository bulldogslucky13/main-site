import Head from 'next/head';
import { ComponentType, useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import type { AdventCalendarProps } from '~/client/domains/advent/advent-calendar';
import { DISPLAY_FONT_FAMILY } from '~/client/domains/advent/fonts';
import { LoadStage, summarizeProgress, waitForFont } from '~/client/domains/advent/lib/load-progress';
import { AdventGlobalStyles, NIGHT_SKY } from '~/client/domains/advent/ui/advent-global-styles';
import { LoadingScreen } from '~/client/domains/advent/ui/loading-screen';

// Canonical host, as on the home page: the bare domain 308-redirects here, and some scrapers don't follow redirects.
const PRODUCTION_URL = 'https://www.cameronbristol.xyz';
const TITLE = 'Old Time Christmas — An Advent Calendar';
const DESCRIPTION =
	'Open a door each day from December 1 to 25: a festive 3D advent calendar with a daily devotional from Wildwood Community Church’s “Old Time Christmas: Old Testament Promises Kept”.';
const SHARE_DESCRIPTION =
	'A 25-day Advent devotional from Wildwood Community Church, with a cozy dachshund behind every door.';
// Rendered from /advent/share-card (see src/client/domains/advent/share) — re-capture it when the scene changes.
const SHARE_IMAGE_ALT =
	'Old Time Christmas: Old Testament promises kept, a 25-day Advent devotional from Wildwood Community Church, beside a snowy 3D advent house with three dachshunds dressed as a shepherd, a pup in a blue scarf and a wise man.';

/** How long the loading screen takes to fade (the longer, motion-allowed duration). */
const FADE_MS = 650;
/** Never hold the scene back more than this waiting for the numeral font. */
const FONT_TIMEOUT_MS = 2500;

// three.js needs the browser, so the calendar code is fetched client-side while the server-rendered loading screen
// is up. Start the download as soon as this page's code runs (before hydration), not after the first render.
const loadCalendar = () => import('~/client/domains/advent/advent-calendar').then((module) => module.AdventCalendar);
const calendarCode = typeof window === 'undefined' ? null : loadCalendar();
// Failures are reported where the result is used (below); this only keeps an early failure from going unhandled.
calendarCode?.catch(() => undefined);

const subscribeNever = () => () => undefined;

// Social scrapers require absolute URLs, and a preview deploy's assets don't exist on the
// production domain yet — so previews have to advertise their own deployment URL instead.
export function getStaticProps() {
	const { VERCEL_ENV, VERCEL_URL } = process.env;
	const baseUrl =
		VERCEL_ENV && VERCEL_ENV !== 'production' && VERCEL_URL ? `https://${VERCEL_URL}` : PRODUCTION_URL;

	return { props: { baseUrl } };
}

export default function AdventPage({ baseUrl }: { baseUrl: string }) {
	const pageUrl = `${baseUrl}/advent`;
	const ogImageUrl = `${baseUrl}/advent/og-image.jpg`;
	// False in the server HTML and while hydrating, true once this page's code is running in the browser.
	const hydrated = useSyncExternalStore(
		subscribeNever,
		() => true,
		() => false,
	);
	const [done, setDone] = useState<ReadonlySet<LoadStage>>(() => new Set(['shell']));
	const [Calendar, setCalendar] = useState<ComponentType<AdventCalendarProps> | null>(null);
	const [ready, setReady] = useState(false);
	const [loaderGone, setLoaderGone] = useState(false);

	// Stages only ever get added, so progress never goes backwards (even if effects run twice in development).
	const complete = useCallback((stage: LoadStage) => {
		setDone((previous) => (previous.has(stage) ? previous : new Set(previous).add(stage)));
	}, []);

	useEffect(() => {
		let live = true;
		performance.mark('advent:hydrate');
		(calendarCode ?? loadCalendar()).then(
			(component) => {
				performance.mark('advent:code');
				if (live) {
					complete('code');
					setCalendar(() => component);
				}
			},
			(error: unknown) => {
				console.error('Advent calendar: could not load the calendar code.', error);
			},
		);
		waitForFont(`700 64px ${DISPLAY_FONT_FAMILY}`, FONT_TIMEOUT_MS).then(() => {
			if (live) {
				complete('fonts');
			}
		});
		return () => {
			live = false;
		};
	}, [complete]);

	const handleReady = useCallback(() => {
		setReady(true);
	}, []);

	useEffect(() => {
		if (!ready) {
			return undefined;
		}
		const timer = window.setTimeout(() => setLoaderGone(true), FADE_MS);
		return () => window.clearTimeout(timer);
	}, [ready]);

	const progress = useMemo(
		() => summarizeProgress(hydrated ? new Set(done).add('hydrate') : done),
		[done, hydrated],
	);

	return (
		<>
			<Head>
				<title>{TITLE}</title>
				<meta name="description" content={DESCRIPTION} key="description" />
				<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
				<meta name="theme-color" content={NIGHT_SKY} />

				<meta property="og:type" content="website" />
				<meta property="og:site_name" content="Cameron Bristol" />
				<meta property="og:url" content={pageUrl} />
				<meta property="og:title" content={TITLE} />
				<meta property="og:description" content={SHARE_DESCRIPTION} />
				<meta property="og:image" content={ogImageUrl} />
				<meta property="og:image:width" content="1200" />
				<meta property="og:image:height" content="630" />
				<meta property="og:image:alt" content={SHARE_IMAGE_ALT} />

				<meta name="twitter:card" content="summary_large_image" />
				<meta name="twitter:title" content={TITLE} />
				<meta name="twitter:description" content={SHARE_DESCRIPTION} />
				<meta name="twitter:image" content={ogImageUrl} />
			</Head>
			{Calendar ? <Calendar onStage={complete} onReady={handleReady} /> : null}
			{loaderGone ? null : (
				<LoadingScreen percent={ready ? 100 : progress.percent} label={progress.label} done={ready} />
			)}
			<AdventGlobalStyles />
		</>
	);
}
