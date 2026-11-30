import { MathUtils, PerspectiveCamera, Vector2, Vector3 } from 'three';
import { CUBBY_DEPTH, getCell, HOUSE_BOUNDS } from '~/client/domains/advent/three/scene/layout';

/** Screen-space rectangle (CSS pixels) where the subject should be framed. */
export interface ViewRect {
	x: number;
	y: number;
	width: number;
	height: number;
}

export type ViewMode = 'overview' | 'focus';

const FOV = 32;
const TAN_HALF_FOV = Math.tan(MathUtils.degToRad(FOV / 2));
/** Gap (CSS px) kept between the framed pup and a reader sheet that has been pulled up over its frame. */
const COVER_GAP = 6;
/** Smallest the focused cubby is drawn while the sheet covers most of the screen (a peek in the sliver above it). */
const MIN_COVER_ZOOM = 0.16;
/** How quickly the framing follows the sheet's live position (per second; high enough to feel attached). */
const COVER_FOLLOW_RATE = 22;

export interface CameraRig {
	camera: PerspectiveCamera;
	resize(width: number, height: number, rect: ViewRect): void;
	/** Focus a door's cubby (or null for the whole house). `rect` is the uncovered part of the screen. */
	setFocus(day: number | null, rect: ViewRect, instant: boolean): void;
	/**
	 * Live top edge (CSS px from the top of the canvas) of a sheet drawn over the focused view, or null for none. When
	 * it rises above the focus rect's bottom, the framed cubby shrinks and slides up to stay centred in what is left.
	 */
	setCoverTop(top: number | null): void;
	/** Pointer position in -1..1 for gentle parallax. */
	setParallax(x: number, y: number): void;
	update(elapsed: number, delta: number, motion: boolean): void;
	/** Pixels per world unit at distance 1, for sizing shader points. */
	pointScale(pixelRatio: number): number;
}

export function createCameraRig(): CameraRig {
	const camera = new PerspectiveCamera(FOV, 1, 0.1, 200);
	const position = new Vector3(0, 4, 26);
	const target = new Vector3(0, 4.5, 0);
	const goalPosition = new Vector3().copy(position);
	const goalTarget = new Vector3().copy(target);
	const parallax = new Vector2();
	const parallaxGoal = new Vector2();
	const offset = new Vector2();
	const offsetGoal = new Vector2();
	const zero = new Vector2();
	/** Projection shift and zoom actually applied (the lerped framing, adjusted for a sheet covering it). */
	const viewOffset = new Vector2();
	const viewOffsetGoal = new Vector2();
	let viewZoom = 1;
	const focusRect: ViewRect = { x: 0, y: 0, width: 1, height: 1 };
	let coverTop: number | null = null;
	let width = 1;
	let height = 1;
	let focusDay: number | null = null;

	const computeGoal = (rect: ViewRect) => {
		focusRect.x = rect.x;
		focusRect.y = rect.y;
		focusRect.width = rect.width;
		focusRect.height = rect.height;
		const aspect = width / height;
		const fx = Math.max(0.2, rect.width / width);
		const fy = Math.max(0.2, rect.height / height);
		if (focusDay === null) {
			const halfW = (HOUSE_BOUNDS.maxX - HOUSE_BOUNDS.minX) / 2;
			const halfH = (HOUSE_BOUNDS.maxY - HOUSE_BOUNDS.minY) / 2;
			const centerY = (HOUSE_BOUNDS.maxY + HOUSE_BOUNDS.minY) / 2;
			const byHeight = halfH / (TAN_HALF_FOV * fy);
			const byWidth = halfW / (TAN_HALF_FOV * aspect * fx);
			// Keep a comfortable margin, and never get so far away on wide screens that it feels tiny.
			const distance = Math.max(byHeight, byWidth) * 1.06;
			goalTarget.set(0, centerY, 0);
			goalPosition.set(0, centerY + distance * 0.09, distance);
		} else {
			const cell = getCell(focusDay);
			// Frame the cubby snugly (a peek of the open door on the left) so the pup is big enough to tap and
			// watch. Tighter still in the short strip above a phone's reader sheet, where every pixel counts.
			const strip = rect.height < height * 0.75;
			const viewW = cell.holeW * (strip ? 1.42 : 1.75);
			const viewH = cell.holeH * (strip ? 1.16 : 1.32);
			const byHeight = viewH / 2 / (TAN_HALF_FOV * fy);
			const byWidth = viewW / 2 / (TAN_HALF_FOV * aspect * fx);
			const distance = Math.max(byHeight, byWidth, 2.1);
			goalTarget.set(cell.cx, cell.cy - cell.holeH * (strip ? 0.08 : 0.06), -CUBBY_DEPTH * 0.45);
			goalPosition.set(cell.cx + 0.15, cell.cy + distance * 0.12, distance - CUBBY_DEPTH * 0.45);
		}
		// Shift the projection so the subject sits in the middle of the visible rect (see setViewOffset).
		offsetGoal.set(width / 2 - (rect.x + rect.width / 2), height / 2 - (rect.y + rect.height / 2));
	};

	/**
	 * Where the projection should be shifted (into `viewOffsetGoal`) and how far zoomed out (returned) so that what the
	 * lerped framing puts in the focus rect lands in the part of it a sheet has left uncovered. With a zoom `s`, a point
	 * at `p` (px from the centre) is drawn at `s * p - offset`, so mapping the rect centred at `c0` to one centred at
	 * `c1` (scaled by `s`) needs `offset = s * (lerpedOffset + c0) - c1`.
	 */
	const computeView = (): number => {
		const rectBottom = focusRect.y + focusRect.height;
		if (focusDay === null || coverTop === null || coverTop - COVER_GAP >= rectBottom) {
			viewOffsetGoal.copy(offset);
			return 1;
		}
		const bottom = Math.max(1, coverTop - COVER_GAP);
		// The top margin shrinks with the space, so a sliver above a fully expanded sheet still shows the pup.
		const top = focusRect.y * MathUtils.clamp(bottom / rectBottom, 0, 1);
		const zoom = MathUtils.clamp((bottom - top) / focusRect.height, MIN_COVER_ZOOM, 1);
		const c0y = rectBottom - focusRect.height / 2 - height / 2;
		const c1y = (top + bottom) / 2 - height / 2;
		const cx = focusRect.x + focusRect.width / 2 - width / 2;
		viewOffsetGoal.set(zoom * (offset.x + cx) - cx, zoom * (offset.y + c0y) - c1y);
		return zoom;
	};

	const snap = () => {
		position.copy(goalPosition);
		target.copy(goalTarget);
		offset.copy(offsetGoal);
		viewZoom = computeView();
		viewOffset.copy(viewOffsetGoal);
	};

	return {
		camera,
		resize(nextWidth, nextHeight, rect) {
			width = Math.max(1, nextWidth);
			height = Math.max(1, nextHeight);
			camera.aspect = width / height;
			computeGoal(rect);
			snap();
			camera.updateProjectionMatrix();
		},
		setFocus(day, rect, instant) {
			focusDay = day;
			computeGoal(rect);
			if (instant) {
				snap();
			}
		},
		setCoverTop(top) {
			coverTop = top;
		},
		setParallax(x, y) {
			parallaxGoal.set(MathUtils.clamp(x, -1, 1), MathUtils.clamp(y, -1, 1));
		},
		update(elapsed, delta, motion) {
			const ease = motion ? 1 - Math.exp(-delta * (focusDay === null ? 2.6 : 3.4)) : 1;
			position.lerp(goalPosition, ease);
			target.lerp(goalTarget, ease);
			offset.lerp(offsetGoal, ease);
			// The framing tracks a sheet being dragged almost at once; the overview zooms back in at the camera's pace.
			const zoomGoal = computeView();
			const follow = motion ? (focusDay === null ? ease : 1 - Math.exp(-delta * COVER_FOLLOW_RATE)) : 1;
			viewZoom += (zoomGoal - viewZoom) * follow;
			viewOffset.lerp(viewOffsetGoal, follow);
			parallax.lerp(motion ? parallaxGoal : zero, 1 - Math.exp(-delta * 3));

			const swayScale = focusDay === null ? 1 : 0.25;
			const swayX = motion ? Math.sin(elapsed * 0.23) * 0.22 * swayScale : 0;
			const swayY = motion ? Math.sin(elapsed * 0.31 + 1) * 0.1 * swayScale : 0;
			camera.position.set(
				position.x + parallax.x * 0.9 * swayScale + swayX,
				position.y - parallax.y * 0.5 * swayScale + swayY,
				position.z,
			);
			camera.lookAt(target);
			camera.zoom = viewZoom;
			// Updates the projection matrix (zoom included).
			camera.setViewOffset(width, height, viewOffset.x, viewOffset.y, width, height);
		},
		pointScale(pixelRatio) {
			return (height * pixelRatio) / (2 * TAN_HALF_FOV);
		},
	};
}

export function viewRectEquals(a: ViewRect, b: ViewRect): boolean {
	return a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;
}
