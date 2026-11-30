import { Box3, BoxGeometry, Color, Group, InstancedMesh, MeshStandardMaterial, Object3D, Vector3 } from 'three';
import { createDachshund } from '~/client/domains/advent/three/dachshund/create-dachshund';
import { CUBBY_DEPTH, FRAME_DEPTH, getCell } from '~/client/domains/advent/three/scene/layout';
import type { DachshundCostume, DachshundInstance } from '~/client/domains/advent/types';

/** Most dogs kept alive at once (each one is a few dozen meshes). Older ones are swapped for a gift box. */
const MAX_DOGS = 10;
/** Most dogs animated per frame; the rest hold still until they are looked at again. */
const MAX_ANIMATED = 5;
const POP_DURATION = 0.7;

interface DogSlot {
	day: number;
	instance: DachshundInstance;
	holder: Group;
	scale: number;
	popAge: number;
	celebrateIn: number;
	lastUsed: number;
}

export interface DogManager {
	group: Group;
	/** Doors that are open. Dogs are created lazily (one per frame) for them, newest first. */
	setOpened(days: ReadonlySet<number>): void;
	/** Make sure a dog is in this cubby, popping it up and celebrating. */
	celebrate(day: number, motion: boolean): void;
	update(elapsed: number, delta: number, focusedDay: number | null, motion: boolean): void;
	dispose(): void;
}

function easeOutBack(t: number): number {
	const c1 = 1.9;
	const c3 = c1 + 1;
	return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

export function createDogManager(getCostume: (day: number) => DachshundCostume): DogManager {
	const group = new Group();
	group.name = 'dogs';
	const slots = new Map<number, DogSlot>();
	let opened: number[] = [];
	let queue: number[] = [];
	let clock = 0;
	const animated: DogSlot[] = [];
	const failed = new Set<number>();

	// Gift boxes stand in for dogs that are not loaded (beyond the cap, or still queued).
	const giftBoxes = new InstancedMesh(
		new BoxGeometry(1, 1, 1),
		new MeshStandardMaterial({ color: '#ffffff', roughness: 0.5 }),
		25,
	);
	const giftRibbons = new InstancedMesh(
		new BoxGeometry(1, 1, 1),
		new MeshStandardMaterial({ color: '#f2c14e', roughness: 0.35, metalness: 0.3, emissive: '#3a2404' }),
		50,
	);
	giftBoxes.count = 0;
	giftRibbons.count = 0;
	group.add(giftBoxes, giftRibbons);
	const giftColors = ['#c3152a', '#1f6a3f', '#2b4c9a', '#f3e6c8'].map((hex) => new Color(hex));
	const dummy = new Object3D();
	const bounds = new Box3();
	const size = new Vector3();
	let focusedSlot: DogSlot | undefined;
	const byPriority = (a: DogSlot, b: DogSlot) =>
		a === focusedSlot ? -1 : b === focusedSlot ? 1 : b.lastUsed - a.lastUsed;

	const cubbyAnchor = (day: number, out: Vector3) => {
		const cell = getCell(day);
		return out.set(cell.cx, cell.bottom + 0.004, -(FRAME_DEPTH + CUBBY_DEPTH) / 2 - 0.02);
	};

	const refreshGifts = () => {
		let boxes = 0;
		let ribbons = 0;
		for (const day of opened) {
			if (slots.has(day)) {
				continue;
			}
			const cell = getCell(day);
			const size = Math.min(cell.holeW, cell.holeH) * 0.42;
			cubbyAnchor(day, dummy.position);
			dummy.position.y += size / 2;
			dummy.rotation.set(0, (day % 3) * 0.3 - 0.3, 0);
			dummy.scale.setScalar(size);
			dummy.updateMatrix();
			giftBoxes.setMatrixAt(boxes, dummy.matrix);
			giftBoxes.setColorAt(boxes, giftColors[day % giftColors.length] ?? new Color('#c3152a'));
			boxes += 1;
			for (const across of [0, 1]) {
				dummy.scale.set(across ? size * 1.04 : size * 0.18, size * 1.04, across ? size * 0.18 : size * 1.04);
				dummy.updateMatrix();
				giftRibbons.setMatrixAt(ribbons, dummy.matrix);
				ribbons += 1;
			}
		}
		giftBoxes.count = boxes;
		giftRibbons.count = ribbons;
		giftBoxes.instanceMatrix.needsUpdate = true;
		giftRibbons.instanceMatrix.needsUpdate = true;
		if (giftBoxes.instanceColor) {
			giftBoxes.instanceColor.needsUpdate = true;
		}
	};

	const evictIfNeeded = (keep: number) => {
		while (slots.size >= MAX_DOGS) {
			let oldest: DogSlot | undefined;
			for (const slot of slots.values()) {
				if (slot.day !== keep && (oldest === undefined || slot.lastUsed < oldest.lastUsed)) {
					oldest = slot;
				}
			}
			if (oldest === undefined) {
				return;
			}
			group.remove(oldest.holder);
			oldest.instance.dispose();
			slots.delete(oldest.day);
		}
	};

	const create = (day: number, pop: boolean): DogSlot | null => {
		const existing = slots.get(day);
		if (existing) {
			return existing;
		}
		if (failed.has(day)) {
			return null;
		}
		evictIfNeeded(day);
		let instance: DachshundInstance;
		try {
			instance = createDachshund(getCostume(day));
		} catch (error) {
			failed.add(day);
			// eslint-disable-next-line no-console
			console.error(`Could not create the dachshund for day ${day}`, error);
			return null;
		}
		const cell = getCell(day);
		const holder = new Group();
		cubbyAnchor(day, holder.position);
		// Turn each pup slightly toward the middle of the calendar for a friendlier three-quarter view.
		holder.rotation.y = (2 - cell.col) * 0.17;
		// Size from the pup's real bounds (costumes differ) so it fills the cubby without clipping.
		bounds.setFromObject(instance.group);
		bounds.getSize(size);
		const scale = Math.min(
			(cell.holeH * 0.74) / Math.max(size.y, 0.05),
			(cell.holeW * 0.86) / Math.max(size.x, 0.05),
			(CUBBY_DEPTH + 0.05) / Math.max(size.z, 0.05),
		);
		// Keep the tail off the back wall; let the nose come right up to the opening.
		holder.position.z = Math.min(-CUBBY_DEPTH + 0.04 - bounds.min.z * scale, -FRAME_DEPTH * 0.5 - bounds.max.z * scale + 0.12);
		holder.add(instance.group);
		holder.scale.setScalar(pop ? 0.001 : scale);
		group.add(holder);
		const slot: DogSlot = {
			day,
			instance,
			holder,
			scale,
			popAge: pop ? 0 : POP_DURATION,
			celebrateIn: -1,
			lastUsed: clock,
		};
		slots.set(day, slot);
		return slot;
	};

	return {
		group,
		setOpened(days) {
			opened = Array.from(days).sort((a, b) => a - b);
			// Newest doors first; never queue more than we can keep.
			queue = opened
				.filter((day) => !slots.has(day))
				.reverse()
				.slice(0, Math.max(0, MAX_DOGS - slots.size));
			slots.forEach((slot) => {
				if (!days.has(slot.day)) {
					group.remove(slot.holder);
					slot.instance.dispose();
					slots.delete(slot.day);
				}
			});
			refreshGifts();
		},
		celebrate(day, motion) {
			const isNew = !slots.has(day);
			const slot = create(day, motion);
			if (!slot) {
				return;
			}
			slot.lastUsed = clock;
			queue = queue.filter((queued) => queued !== day);
			if (isNew) {
				refreshGifts();
			}
			if (motion) {
				slot.popAge = isNew ? 0 : slot.popAge;
				slot.celebrateIn = isNew ? 0.28 : 0.05;
			} else {
				slot.popAge = POP_DURATION;
				slot.holder.scale.setScalar(slot.scale);
				slot.instance.celebrate();
			}
		},
		update(elapsed, delta, focusedDay, motion) {
			clock = elapsed;
			// Stage creation of dogs for previously opened doors so first load never hitches.
			const next = queue.shift();
			if (next !== undefined) {
				create(next, false);
				refreshGifts();
			}

			animated.length = 0;
			const focused = focusedDay === null ? undefined : slots.get(focusedDay);
			if (focused) {
				focused.lastUsed = elapsed;
				animated.push(focused);
			}
			slots.forEach((slot) => {
				if (slot.popAge < POP_DURATION) {
					slot.popAge = Math.min(POP_DURATION, slot.popAge + delta);
					const t = slot.popAge / POP_DURATION;
					slot.holder.scale.setScalar(Math.max(0.001, slot.scale * easeOutBack(t)));
				}
				if (slot.celebrateIn >= 0) {
					slot.celebrateIn -= delta;
					if (slot.celebrateIn < 0) {
						slot.instance.celebrate();
					}
				}
				if (slot !== focused && (focused === undefined || slot.popAge < POP_DURATION)) {
					animated.push(slot);
				}
			});
			// When zoomed in, only the focused (and any popping) dog moves; otherwise the most recently used few.
			focusedSlot = focused;
			animated.sort(byPriority);
			const limit = motion ? MAX_ANIMATED : 1;
			for (let i = 0; i < animated.length && i < limit; i += 1) {
				animated[i]?.instance.update(elapsed, motion ? delta : delta * 0.5);
			}
		},
		dispose() {
			slots.forEach((slot) => {
				group.remove(slot.holder);
				slot.instance.dispose();
			});
			slots.clear();
		},
	};
}
