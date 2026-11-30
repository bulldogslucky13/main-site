export type SheetLayout = 'bottom' | 'side';

/** Where the phone reader sheet rests: low enough to watch the pup, or pulled up to read. */
export type SheetDetent = 'peek' | 'full';

export const SIDE_SHEET_WIDTH = 460;

/** Share of the visible screen (below the status area) left to the scene above the sheet at its peek detent. */
const PEEK_SCENE_FRACTION = 0.48;
/** The peek sheet never gets shorter than this (date, title, theme, scripture chips and a line or two of the text). */
const MIN_PEEK_HEIGHT = 270;
/** Scene left showing above the fully expanded sheet, below the status area: a sliver with the sound toggle in it. */
const FULL_TOP_GAP = 64;
/** Breathing room between the framed pup and the screen edges or the sheet's top edge. */
const FRAME_MARGIN = 10;

/** Wide, landscape screens get a side panel; phones and portrait tablets get a bottom sheet. */
export function computeSheetLayout(width: number, height: number): SheetLayout {
	return width >= 720 && width > height * 1.05 ? 'side' : 'bottom';
}

export function sideSheetWidth(width: number): number {
	return Math.min(SIDE_SHEET_WIDTH, Math.round(width * 0.46));
}

/** Pixel sizes of the phone reader sheet, from the visible viewport (not `100vh`, which ignores browser toolbars). */
export interface BottomSheetMetrics {
	viewportHeight: number;
	/** Height of the sheet element; at the full detent it fills the screen from `fullTop` down. */
	fullHeight: number;
	/** Visible height of the sheet at the peek detent. */
	peekHeight: number;
	/** Distance from the top of the screen to the sheet's top edge at each detent. */
	fullTop: number;
	peekTop: number;
	/** Translate-Y of the sheet (relative to fully expanded) at the peek detent. */
	peekOffset: number;
}

export function bottomSheetMetrics(viewportHeight: number, safeTop: number): BottomSheetMetrics {
	const height = Math.max(1, Math.round(viewportHeight));
	const fullTop = Math.min(height - 1, Math.round(safeTop + FULL_TOP_GAP));
	const fullHeight = height - fullTop;
	const usable = Math.max(0, height - safeTop);
	const sceneBottom = Math.round(safeTop + usable * PEEK_SCENE_FRACTION);
	const peekHeight = Math.min(fullHeight, Math.max(height - sceneBottom, Math.min(MIN_PEEK_HEIGHT, fullHeight)));
	const peekTop = height - peekHeight;
	return { viewportHeight: height, fullHeight, peekHeight, fullTop, peekTop, peekOffset: fullHeight - peekHeight };
}

/** The part of the screen above the peek sheet, where the focused pup is framed. */
export function peekSceneRect(width: number, metrics: BottomSheetMetrics, safeTop: number) {
	const top = Math.round(safeTop + FRAME_MARGIN);
	return { x: 0, y: top, width, height: Math.max(120, metrics.peekTop - FRAME_MARGIN - top) };
}
