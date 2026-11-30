/**
 * What has to happen before the first frame of the calendar is on screen, in order, with the share of the wait each
 * step accounts for. Weights come from timing cold loads of the production build in a throttled phone profile (see
 * the PR): the calendar code (~270 KB gzipped, mostly three.js) dominates on a phone connection; on the main thread,
 * compiling shaders and uploading textures is the largest step, then creating the WebGL context and the first draw.
 */
export const LOAD_STAGES = [
	{ id: 'shell', weight: 4, label: 'Opening the calendar…' },
	{ id: 'hydrate', weight: 6, label: 'Opening the calendar…' },
	{ id: 'code', weight: 34, label: 'Unwrapping the calendar…' },
	{ id: 'fonts', weight: 4, label: 'Setting the numbers…' },
	{ id: 'renderer', weight: 10, label: 'Lighting the candles…' },
	{ id: 'world', weight: 6, label: 'Building the house…' },
	{ id: 'doors', weight: 4, label: 'Painting the doors…' },
	{ id: 'extras', weight: 3, label: 'Hanging the lights…' },
	{ id: 'shaders', weight: 20, label: 'Warming the hearth…' },
	{ id: 'frame', weight: 9, label: 'Letting it snow…' },
] as const;

export type LoadStage = (typeof LOAD_STAGES)[number]['id'];
/** The stages the 3D scene reports while it builds. */
export type SceneStage = Extract<LoadStage, 'renderer' | 'world' | 'doors' | 'extras' | 'shaders' | 'frame'>;

const TOTAL_WEIGHT = LOAD_STAGES.reduce((sum, stage) => sum + stage.weight, 0);

/** Completed share (0–100) and the label of the first stage still running. Monotonic as stages only get added. */
export function summarizeProgress(done: ReadonlySet<LoadStage>): { percent: number; label: string } {
	let completed = 0;
	let label: string | null = null;
	for (const stage of LOAD_STAGES) {
		if (done.has(stage.id)) {
			completed += stage.weight;
		} else if (label === null) {
			label = stage.label;
		}
	}
	return {
		percent: Math.round((completed / TOTAL_WEIGHT) * 100),
		label: label ?? 'Ready',
	};
}

/**
 * Resolve after the browser has had a chance to paint (so a progress bar update shows before the next chunk of
 * main-thread work). Falls back to a timer when animation frames are paused, e.g. in a background tab.
 */
export function yieldToPaint(): Promise<void> {
	return new Promise((resolve) => {
		let settled = false;
		const finish = () => {
			if (!settled) {
				settled = true;
				resolve();
			}
		};
		requestAnimationFrame(() => setTimeout(finish, 0));
		setTimeout(finish, 120);
	});
}

/** Wait for the display face (used by canvas-drawn numerals), but never longer than `timeoutMs`. */
export function waitForFont(font: string, timeoutMs: number): Promise<void> {
	if (typeof document === 'undefined' || !document.fonts?.load) {
		return Promise.resolve();
	}
	return Promise.race([
		document.fonts.load(font).then(
			() => undefined,
			() => undefined,
		),
		new Promise<void>((resolve) => setTimeout(resolve, timeoutMs)),
	]);
}
