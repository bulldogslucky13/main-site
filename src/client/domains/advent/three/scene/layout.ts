/**
 * Geometry of the advent house in world units. The front face of the door frame is the plane z = 0,
 * the house is centered on x = 0 and stands on the ground at y = 0.
 */

/** Column widths, left to right. The middle column is a little wider so the Christmas door can be bigger. */
export const COL_PITCH = [0.9, 0.9, 1.06, 0.9, 0.9] as const;
/** Row heights, top to bottom. The bottom row is the "ground floor" holding the big day-25 front door. */
export const ROW_PITCH = [1.02, 1.02, 1.02, 1.02, 1.34] as const;

/** Traditional shuffled placement. Day 25 is the front door, bottom center. */
export const DOOR_GRID: readonly (readonly number[])[] = [
	[7, 18, 3, 12, 22],
	[14, 1, 20, 9, 5],
	[24, 11, 16, 2, 19],
	[4, 21, 8, 23, 13],
	[17, 10, 25, 6, 15],
];

export const BAR = 0.13;
export const FRAME_SIDE = 0.3;
export const FRAME_TOP = 0.3;
export const FRAME_BOTTOM = 0.3;
export const PLINTH_H = 0.34;
export const FRAME_DEPTH = 0.1;
export const CUBBY_DEPTH = 0.74;
export const DOOR_THICKNESS = 0.05;
export const DOOR_CLEARANCE = 0.022;

const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);

export const GRID_W = sum(COL_PITCH);
export const GRID_H = sum(ROW_PITCH);
export const HOUSE_W = GRID_W + FRAME_SIDE * 2;
export const FRAME_H = GRID_H + FRAME_TOP + FRAME_BOTTOM;
export const FRAME_BOTTOM_Y = PLINTH_H;
export const FRAME_TOP_Y = PLINTH_H + FRAME_H;
export const GRID_TOP_Y = FRAME_TOP_Y - FRAME_TOP;
export const ROOF_OVERHANG = 0.3;
export const ROOF_W = HOUSE_W + ROOF_OVERHANG * 2;
export const ROOF_H = 1.7;
export const ROOF_FRONT_Z = 0.22;
export const ROOF_APEX_Y = FRAME_TOP_Y + ROOF_H;
export const STAR_Y = ROOF_APEX_Y + 0.62;

/** Bounding box used to frame the whole calendar on screen (includes roof snow and star glow). */
export const HOUSE_BOUNDS = {
	minX: -ROOF_W / 2 - 0.15,
	maxX: ROOF_W / 2 + 0.15,
	minY: -0.05,
	maxY: STAR_Y + 0.6,
};

export interface CellLayout {
	day: number;
	row: number;
	col: number;
	/** Center of the opening. */
	cx: number;
	cy: number;
	/** Size of the opening in the frame. */
	holeW: number;
	holeH: number;
	left: number;
	right: number;
	bottom: number;
	top: number;
}

function buildCells(): CellLayout[] {
	const cells: CellLayout[] = [];
	let y = GRID_TOP_Y;
	ROW_PITCH.forEach((rowH, row) => {
		let x = -GRID_W / 2;
		COL_PITCH.forEach((colW, col) => {
			const day = DOOR_GRID[row]?.[col];
			if (day === undefined) {
				throw new Error('Advent door grid is incomplete');
			}
			const holeW = colW - BAR;
			const holeH = rowH - BAR;
			const cx = x + colW / 2;
			const cy = y - rowH / 2;
			cells.push({
				day,
				row,
				col,
				cx,
				cy,
				holeW,
				holeH,
				left: cx - holeW / 2,
				right: cx + holeW / 2,
				bottom: cy - holeH / 2,
				top: cy + holeH / 2,
			});
			x += colW;
		});
		y -= rowH;
	});
	return cells.sort((a, b) => a.day - b.day);
}

/** Cells indexed by day - 1. */
export const CELLS: readonly CellLayout[] = buildCells();

export function getCell(day: number): CellLayout {
	const cell = CELLS[day - 1];
	if (!cell) {
		throw new Error(`No advent door for day ${day}`);
	}
	return cell;
}

/** Which door a point on the front plane belongs to. Hits on the bars between doors count for the nearest door. */
export function dayAtPoint(x: number, y: number): number | null {
	const pad = BAR / 2;
	for (const cell of CELLS) {
		if (x >= cell.left - pad && x <= cell.right + pad && y >= cell.bottom - pad && y <= cell.top + pad) {
			return cell.day;
		}
	}
	return null;
}

/** Visual style for a door face: a three-color checkerboard so neighbours never match. */
export type DoorStyle = 'red' | 'green' | 'cream' | 'gold';

export function doorStyle(cell: CellLayout): DoorStyle {
	if (cell.day === 25) {
		return 'gold';
	}
	const styles: DoorStyle[] = ['red', 'cream', 'green'];
	return styles[(cell.row + cell.col) % 3] ?? 'red';
}
