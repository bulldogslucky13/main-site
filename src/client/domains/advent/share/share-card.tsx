import Head from 'next/head';
import { useEffect, useRef, useState } from 'react';
import { DACHSHUND_COSTUMES } from '~/client/domains/advent/types';
import type { DachshundCostume } from '~/client/domains/advent/types';
import { renderShareScene } from './share-scene';

/**
 * The /advent link-preview card (Open Graph image), drawn live so it can be re-captured whenever the calendar
 * changes. Left: a pointed church-window arch looking onto the 3D advent house with costumed dachshunds.
 * Right: the devotional's title. Rendered at a fixed 1200 x 630; `?capture=1` drops the fit-to-viewport
 * scaling and sets document.title to "ready" once the fonts are in and the frame is drawn.
 *
 * Query params: `capture=1`, `t=<seconds>` (animation time of the frame), `title=fraunces` (alternate title face),
 * `cast=a,b,c` (front-row costumes, left to right).
 */

export const CARD_WIDTH = 1200;
export const CARD_HEIGHT = 630;
const DEFAULT_TIME = 4.49;

const FONT_HREF =
	'https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,400;0,9..144,600;0,9..144,700;1,9..144,400&family=Grenze+Gotisch:wght@600;700&family=Source+Serif+4:ital,opsz,wght@0,8..60,400;0,8..60,600;1,8..60,400;1,8..60,500&display=block';

const COLORS = {
	night: '#060914',
	nightDeep: '#03050b',
	gold: '#e3bd7c',
	goldDeep: '#a8762f',
	goldSoft: '#f3d68a',
	cream: '#fbf1dc',
	creamDim: '#d9ccb4',
	red: '#a3212a',
	lead: '#120c05',
} as const;

// ----- the window arch -----
const ARCH = { left: 68, top: 26, width: 500, height: CARD_HEIGHT - 26 + 20 };
/** Radius of each arc of the pointed arch; larger is pointier. */
const ARCH_RADIUS = 300;

function archPath(width: number, height: number, radius: number, inset = 0): string {
	const w = width - inset * 2;
	const r = radius - inset;
	const spring = Math.sqrt(r * r - (r - w / 2) * (r - w / 2));
	const x0 = inset;
	const x1 = inset + w;
	const apexY = inset;
	const springY = apexY + spring;
	return [
		`M ${x0} ${height}`,
		`L ${x0} ${springY}`,
		`A ${r} ${r} 0 0 1 ${x0 + w / 2} ${apexY}`,
		`A ${r} ${r} 0 0 1 ${x1} ${springY}`,
		`L ${x1} ${height}`,
	].join(' ');
}

interface CardParams {
	capture: boolean;
	time: number;
	frauncesTitle: boolean;
	cast?: DachshundCostume[];
}

const isCostume = (value: string): value is DachshundCostume =>
	(DACHSHUND_COSTUMES as readonly string[]).includes(value);

function readParams(): CardParams {
	if (typeof window === 'undefined') {
		return { capture: false, time: DEFAULT_TIME, frauncesTitle: false };
	}
	const params = new URLSearchParams(window.location.search);
	const t = Number(params.get('t'));
	const cast = (params.get('cast') ?? '').split(',').filter(isCostume);
	return {
		capture: params.get('capture') === '1',
		time: Number.isFinite(t) && t > 0 ? t : DEFAULT_TIME,
		frauncesTitle: params.get('title') === 'fraunces',
		cast: cast.length > 0 ? cast : undefined,
	};
}

async function loadFonts(): Promise<void> {
	if (!document.fonts?.load) {
		return;
	}
	await Promise.all([
		document.fonts.load('700 120px "Grenze Gotisch"', 'Old Time Christmas'),
		document.fonts.load('600 64px "Fraunces"', '0123456789'),
		document.fonts.load('700 64px "Fraunces"', '0123456789'),
		document.fonts.load('italic 400 40px "Source Serif 4"', 'Old Testament promises kept'),
		document.fonts.load('600 24px "Source Serif 4"', 'Wildwood Community Church'),
	]).catch(() => undefined);
	await document.fonts.ready;
}

export function ShareCard() {
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const [params] = useState(readParams);
	const [scale, setScale] = useState(1);
	const [failed, setFailed] = useState(false);

	useEffect(() => {
		if (params.capture) {
			return undefined;
		}
		const fit = () =>
			setScale(Math.min(1, (window.innerWidth - 32) / CARD_WIDTH, (window.innerHeight - 32) / CARD_HEIGHT));
		fit();
		window.addEventListener('resize', fit);
		return () => window.removeEventListener('resize', fit);
	}, [params.capture]);

	useEffect(() => {
		let disposed = false;
		let scene: { dispose(): void } | null = null;
		(async () => {
			await loadFonts();
			const canvas = canvasRef.current;
			if (disposed || !canvas) {
				return;
			}
			try {
				scene = renderShareScene({
					canvas,
					width: ARCH.width,
					height: ARCH.height,
					// Capture renders at the device scale factor the screenshot uses; 2x keeps the pups crisp.
					pixelRatio: Math.max(2, window.devicePixelRatio || 1),
					time: params.time,
					cast: params.cast,
				});
			} catch (error) {
				// eslint-disable-next-line no-console
				console.error('Share card scene failed', error);
				setFailed(true);
			}
			// Two frames so the canvas is composited before the capture tool is told to shoot.
			requestAnimationFrame(() =>
				requestAnimationFrame(() => {
					if (!disposed) {
						document.title = 'ready';
					}
				}),
			);
		})();
		return () => {
			disposed = true;
			scene?.dispose();
		};
	}, [params]);

	const outerArch = archPath(ARCH.width, ARCH.height, ARCH_RADIUS);
	const titleFont = params.frauncesTitle
		? "'Fraunces', 'Iowan Old Style', Georgia, serif"
		: "'Grenze Gotisch', 'Fraunces', Georgia, serif";

	return (
		<div className="share-root" data-capture={params.capture ? '1' : '0'}>
			<Head>
				<link rel="preconnect" href="https://fonts.googleapis.com" />
				<link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
				<link rel="stylesheet" href={FONT_HREF} />
			</Head>
			<div
				className="share-fit"
				style={
					params.capture
						? undefined
						: { width: CARD_WIDTH * scale, height: CARD_HEIGHT * scale, position: 'relative' }
				}
			>
				<div
					className="card"
					style={params.capture ? undefined : { transform: `scale(${scale})`, transformOrigin: 'top left' }}
				>
					{/* night sky behind everything */}
					<div className="sky" aria-hidden="true" />

					{/* the window */}
					<div className="arch" style={{ left: ARCH.left, top: ARCH.top, width: ARCH.width, height: ARCH.height }}>
						<canvas
							ref={canvasRef}
							className="arch-canvas"
							style={{ width: ARCH.width, height: ARCH.height, clipPath: `path('${outerArch} Z')` }}
						/>
						{failed ? <div className="arch-fallback" /> : null}
						<svg
							className="arch-frame"
							width={ARCH.width + 40}
							height={ARCH.height + 40}
							viewBox={`-20 -20 ${ARCH.width + 40} ${ARCH.height + 40}`}
							aria-hidden="true"
						>
							<defs>
								<linearGradient id="share-gold" x1="0" y1="0" x2="0" y2="1">
									<stop offset="0" stopColor="#f6d58f" />
									<stop offset="0.45" stopColor="#d6a24a" />
									<stop offset="1" stopColor="#8c5d22" />
								</linearGradient>
							</defs>
							<path d={outerArch} fill="none" stroke={COLORS.lead} strokeWidth={26} strokeLinejoin="round" />
							<path d={outerArch} fill="none" stroke="url(#share-gold)" strokeWidth={17} strokeLinejoin="round" />
							<path d={outerArch} fill="none" stroke={COLORS.lead} strokeWidth={9} strokeLinejoin="round" />
							<path
								d={outerArch}
								fill="none"
								stroke="#f0c56a"
								strokeWidth={4.5}
								strokeLinecap="round"
								strokeDasharray="0 15"
							/>
						</svg>
					</div>

					{/* the devotional */}
					<div className="text">
						<p className="kicker">A 25-day Advent devotional</p>
						<h1 className="title" style={{ fontFamily: titleFont }}>
							<span>Old Time</span>
							<span>Christmas</span>
						</h1>
						<p className="subtitle">Old Testament promises kept</p>
						<div className="rule" aria-hidden="true">
							<span className="rule-line rule-left" />
							<svg viewBox="0 0 24 24" width="20" height="20">
								<path d="M12 1.8l2.9 6.6 7.1.6-5.4 4.7 1.6 7-6.2-3.8-6.2 3.8 1.6-7L2 9l7.1-.6z" fill={COLORS.goldSoft} />
							</svg>
							<span className="rule-line rule-right" />
						</div>
						<p className="church">Wildwood Community Church</p>
						<p className="tag">
							<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
								<ellipse cx="12" cy="15.5" rx="5" ry="4.3" fill="currentColor" />
								<ellipse cx="5.2" cy="10" rx="2" ry="2.7" transform="rotate(-20 5.2 10)" fill="currentColor" />
								<ellipse cx="9.4" cy="6.2" rx="2" ry="2.7" transform="rotate(-6 9.4 6.2)" fill="currentColor" />
								<ellipse cx="14.6" cy="6.2" rx="2" ry="2.7" transform="rotate(6 14.6 6.2)" fill="currentColor" />
								<ellipse cx="18.8" cy="10" rx="2" ry="2.7" transform="rotate(20 18.8 10)" fill="currentColor" />
							</svg>
							Open a door each day, Dec 1–25
						</p>
					</div>
				</div>
			</div>

			<style jsx global>{`
				html,
				body,
				body.bg-white {
					margin: 0;
					background: ${COLORS.nightDeep} !important;
				}
			`}</style>
			<style jsx>{`
				.share-root {
					min-height: 100vh;
					display: flex;
					align-items: center;
					justify-content: center;
					background: ${COLORS.nightDeep};
				}
				.share-root[data-capture='1'] {
					display: block;
					min-height: 0;
				}
				.card {
					position: relative;
					width: ${CARD_WIDTH}px;
					height: ${CARD_HEIGHT}px;
					overflow: hidden;
					background: ${COLORS.night};
					-webkit-font-smoothing: antialiased;
				}
				.sky {
					position: absolute;
					inset: 0;
					background: radial-gradient(ellipse 70% 90% at 26% 60%, #101a3c 0%, rgba(16, 26, 60, 0) 70%),
						radial-gradient(ellipse 60% 70% at 78% 46%, #0c1026 0%, rgba(12, 16, 38, 0) 75%),
						linear-gradient(180deg, #070a17 0%, ${COLORS.nightDeep} 100%);
				}
				.arch {
					position: absolute;
				}
				.arch-canvas {
					position: absolute;
					left: 0;
					top: 0;
					display: block;
				}
				.arch-fallback {
					position: absolute;
					inset: 0;
					background: linear-gradient(180deg, #0b1a48, #3a3474);
					clip-path: path('${outerArch} Z');
				}
				.arch-frame {
					position: absolute;
					left: -20px;
					top: -20px;
					overflow: visible;
					filter: drop-shadow(0 0 18px rgba(240, 190, 100, 0.25));
				}
				.text {
					position: absolute;
					left: 618px;
					right: 72px;
					top: 0;
					bottom: 0;
					display: flex;
					flex-direction: column;
					align-items: center;
					justify-content: center;
					text-align: center;
					color: ${COLORS.cream};
				}
				.kicker {
					margin: 0 0 14px;
					font-family: 'Source Serif 4', Georgia, serif;
					font-weight: 600;
					font-size: 21px;
					letter-spacing: 0.24em;
					text-transform: uppercase;
					color: ${COLORS.goldSoft};
				}
				.title {
					margin: 0;
					display: flex;
					flex-direction: column;
					font-weight: 700;
					font-size: 124px;
					line-height: 0.92;
					color: ${COLORS.gold};
					text-shadow: 0 2px 0 rgba(0, 0, 0, 0.35);
				}
				.subtitle {
					margin: 18px 0 0;
					font-family: 'Source Serif 4', Georgia, serif;
					font-style: italic;
					font-weight: 400;
					font-size: 40px;
					line-height: 1.1;
					color: ${COLORS.cream};
				}
				.rule {
					margin: 22px 0 16px;
					display: flex;
					align-items: center;
					gap: 14px;
					width: 300px;
				}
				.rule-line {
					height: 2px;
					flex: 1;
				}
				.rule-left {
					background: linear-gradient(90deg, rgba(217, 179, 106, 0), #d9b36a);
				}
				.rule-right {
					background: linear-gradient(270deg, rgba(217, 179, 106, 0), #d9b36a);
				}
				.church {
					margin: 0;
					font-family: 'Source Serif 4', Georgia, serif;
					font-weight: 600;
					font-size: 26px;
					letter-spacing: 0.02em;
					color: ${COLORS.creamDim};
				}
				.tag {
					margin: 22px 0 0;
					display: inline-flex;
					align-items: center;
					gap: 10px;
					padding: 10px 22px 10px 18px;
					border-radius: 999px;
					background: ${COLORS.red};
					box-shadow: 0 0 0 2px rgba(243, 214, 138, 0.55), 0 8px 24px rgba(0, 0, 0, 0.45);
					font-family: 'Source Serif 4', Georgia, serif;
					font-weight: 600;
					font-size: 22px;
					color: ${COLORS.cream};
				}
				.tag :global(svg) {
					color: ${COLORS.goldSoft};
				}
			`}</style>
		</div>
	);
}
