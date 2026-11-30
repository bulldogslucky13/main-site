import { useEffect, useState } from 'react';

export interface VisibleViewport {
	width: number;
	/** Height of the part of the page the visitor can see right now (between iOS Safari's toolbars, for instance). */
	height: number;
	/** `env(safe-area-inset-top)` in CSS px (the status bar / notch when the page runs edge to edge). */
	safeTop: number;
}

function readSafeTop(): number {
	const probe = document.createElement('div');
	probe.style.cssText =
		'position:fixed;top:0;left:0;width:0;height:env(safe-area-inset-top, 0px);visibility:hidden;pointer-events:none';
	document.body.appendChild(probe);
	const value = probe.getBoundingClientRect().height;
	probe.remove();
	return Number.isFinite(value) ? value : 0;
}

/**
 * The visible viewport, re-measured when it changes size: rotation, a browser toolbar showing or hiding, a split view.
 * `100vh` (and `innerHeight` in some browsers) can include the area under the toolbars, so sizes come from
 * `visualViewport` where it is reliable (not pinch-zoomed).
 */
export function readVisibleViewport(): VisibleViewport {
	const visual = window.visualViewport;
	const unzoomed = visual && Math.abs(visual.scale - 1) < 0.01;
	const height = unzoomed ? Math.min(visual.height, window.innerHeight) : window.innerHeight;
	return { width: window.innerWidth, height: Math.round(height), safeTop: readSafeTop() };
}

export function useVisibleViewport(): VisibleViewport {
	const [size, setSize] = useState(readVisibleViewport);
	useEffect(() => {
		let frame = 0;
		const measure = () => {
			// Coalesce the burst of resize events a toolbar animation or a rotation fires into one read per frame.
			cancelAnimationFrame(frame);
			frame = requestAnimationFrame(() => {
				const next = readVisibleViewport();
				setSize((previous) =>
					previous.width === next.width && previous.height === next.height && previous.safeTop === next.safeTop
						? previous
						: next,
				);
			});
		};
		const visual = window.visualViewport;
		window.addEventListener('resize', measure);
		window.addEventListener('orientationchange', measure);
		visual?.addEventListener('resize', measure);
		measure();
		return () => {
			cancelAnimationFrame(frame);
			window.removeEventListener('resize', measure);
			window.removeEventListener('orientationchange', measure);
			visual?.removeEventListener('resize', measure);
		};
	}, []);
	return size;
}
