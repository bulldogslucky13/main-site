export type SheetLayout = 'bottom' | 'side';

/** Bottom sheet height as a fraction of the viewport on phones. */
export const BOTTOM_SHEET_FRACTION = 0.66;
export const SIDE_SHEET_WIDTH = 460;

/** Wide, landscape screens get a side panel; phones and portrait tablets get a bottom sheet. */
export function computeSheetLayout(width: number, height: number): SheetLayout {
	return width >= 720 && width > height * 1.05 ? 'side' : 'bottom';
}

export function sideSheetWidth(width: number): number {
	return Math.min(SIDE_SHEET_WIDTH, Math.round(width * 0.46));
}
