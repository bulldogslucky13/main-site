import { Box3, BoxGeometry, Color, Group, InstancedMesh, MeshStandardMaterial, Object3D, Ray, Vector3 } from 'three';
import { createDachshund } from '~/client/domains/advent/three/dachshund/create-dachshund';
import { CUBBY_DEPTH, FRAME_DEPTH, getCell } from '~/client/domains/advent/three/scene/layout';
import type { DachshundCostume, DachshundInstance, DachshundTrick } from '~/client/domains/advent/types';

/** Most dogs kept alive at once (each one is a few dozen meshes). Older ones are swapped for a gift box. */
const MAX_DOGS = 10;
/** Most dogs animated per frame; the rest hold still until they are looked at again. */
const MAX_ANIMATED = 5;
const POP_DURATION = 0.7;
/** Extra world-space margin around a pup's bounds for finger-friendly hit testing. */
const HIT_MARGIN = 0.09;
/** Seconds after letting go of a turned pup before it springs back to face forward. */
const TURN_SETTLE_PAUSE = 1.1;
const TURN_FRICTION = 2.6;
const TURN_SPRING = 26;
const TURN_DAMPING = 2 * Math.sqrt(TURN_SPRING) * 0.62;
const TURN_MAX_SPEED = 16;

interface DogSlot {
	day: number;
	instance: DachshundInstance;
	holder: Group;
	/** Wrapper between the holder and the pup's own group, rotated when the visitor turns the pup. */
	turn: Group;
	turnAngle: number;
	turnVelocity: number;
	dragging: boolean;
	/** Seconds since the visitor let go (drives the pause before springing back). */
	turnRest: number;
	springing: boolean;
	scale: number;
	popAge: number;
	celebrateIn: number;
	lastUsed: number;
}

export interface DogManager {
	group: Group;
	/** Doors that are open. Dogs are created lazily (one per frame) for them, newest first. */
	setOpened(days: ReadonlySet<number>): void;
	/** Hold off restoring queued pups (their gift placeholders show meanwhile), e.g. until the first frame is up. */
	setRestorePaused(paused: boolean): void;
	/** Make sure a dog is in this cubby, popping it up and celebrating. */
	celebrate(day: number, motion: boolean): void;
	update(elapsed: number, delta: number, focusedDay: number | null, motion: boolean): void;
	/** Whether a pup is loaded in this cubby. */
	has(day: number): boolean;
	/** Does the ray pass through (or near) this pup? */
	hitTest(day: number, ray: Ray): boolean;
	/** Point just above the pup's head, in world space. False if there is no pup. */
	topOf(day: number, out: Vector3): boolean;
	/** Play a trick; returns its duration in seconds (0 when there is no pup). */
	perform(day: number, trick: DachshundTrick): number;
	/** One-shot happy reaction without the pop-up. */
	cheer(day: number): void;
	beginTurn(day: number): void;
	/** Turn by `radians` during a drag; `seconds` since the last step feeds the release velocity. */
	turnBy(day: number, radians: number, seconds: number): void;
	/** Let go. `idleSeconds` is how long the pointer had been still, which cancels any fling. */
	endTurn(day: number, motion: boolean, idleSeconds: number): void;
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
	let restorePaused = false;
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
		// three caches an InstancedMesh's bounds the first time it is frustum-culled (here: with no gifts yet) and never
		// refreshes them, so recompute after every change or gifts in visible cubbies can be culled.
		giftBoxes.computeBoundingSphere();
		giftRibbons.computeBoundingSphere();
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
			console.error(`Could not create the dachshund for day ${day}`, error);
			return null;
		}
		const cell = getCell(day);
		const holder = new Group();
		const turn = new Group();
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
		turn.add(instance.group);
		holder.add(turn);
		holder.scale.setScalar(pop ? 0.001 : scale);
		group.add(holder);
		const slot: DogSlot = {
			day,
			instance,
			holder,
			turn,
			turnAngle: 0,
			turnVelocity: 0,
			dragging: false,
			turnRest: 0,
			springing: false,
			scale,
			popAge: pop ? 0 : POP_DURATION,
			celebrateIn: -1,
			lastUsed: clock,
		};
		slots.set(day, slot);
		return slot;
	};

	const updateTurn = (slot: DogSlot, delta: number, motion: boolean) => {
		if (slot.dragging || (slot.turnAngle === 0 && slot.turnVelocity === 0)) {
			return;
		}
		const dt = Math.min(delta, 1 / 30);
		slot.turnRest += dt;
		if (slot.turnRest < TURN_SETTLE_PAUSE && !slot.springing) {
			// Coast on the release velocity, slowing down like a lazy-susan.
			slot.turnAngle += slot.turnVelocity * dt;
			slot.turnVelocity *= Math.exp(-dt * TURN_FRICTION);
		} else {
			if (!slot.springing) {
				slot.springing = true;
				// Return the short way round, however many spins the pup did.
				slot.turnAngle = Math.atan2(Math.sin(slot.turnAngle), Math.cos(slot.turnAngle));
				slot.turnVelocity *= motion ? 0.4 : 0;
			}
			const acceleration = -TURN_SPRING * slot.turnAngle - TURN_DAMPING * slot.turnVelocity;
			slot.turnVelocity += acceleration * dt;
			slot.turnAngle += slot.turnVelocity * dt;
			if (Math.abs(slot.turnAngle) < 0.0008 && Math.abs(slot.turnVelocity) < 0.003) {
				slot.turnAngle = 0;
				slot.turnVelocity = 0;
				slot.springing = false;
			}
		}
		slot.turn.rotation.y = slot.turnAngle;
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
		setRestorePaused(paused) {
			restorePaused = paused;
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
			const next = restorePaused ? undefined : queue.shift();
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
				updateTurn(slot, delta, motion);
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
		has(day) {
			return slots.has(day);
		},
		hitTest(day, ray) {
			const slot = slots.get(day);
			if (!slot) {
				return false;
			}
			bounds.setFromObject(slot.holder).expandByScalar(HIT_MARGIN);
			return ray.intersectsBox(bounds);
		},
		topOf(day, out) {
			const slot = slots.get(day);
			if (!slot) {
				return false;
			}
			bounds.setFromObject(slot.holder);
			bounds.getCenter(out);
			out.y = bounds.max.y - (bounds.max.y - bounds.min.y) * 0.05;
			out.z = bounds.max.z;
			return true;
		},
		perform(day, trick) {
			const slot = slots.get(day);
			if (!slot) {
				return 0;
			}
			slot.lastUsed = clock;
			return slot.instance.perform(trick);
		},
		cheer(day) {
			slots.get(day)?.instance.celebrate();
		},
		beginTurn(day) {
			const slot = slots.get(day);
			if (slot) {
				slot.dragging = true;
				slot.springing = false;
				slot.turnVelocity = 0;
			}
		},
		turnBy(day, radians, seconds) {
			const slot = slots.get(day);
			if (!slot) {
				return;
			}
			slot.turnAngle += radians;
			slot.turn.rotation.y = slot.turnAngle;
			if (seconds > 0.001) {
				const speed = Math.max(-TURN_MAX_SPEED, Math.min(TURN_MAX_SPEED, radians / seconds));
				// Smooth the estimate so one jittery pointer sample cannot fling the pup.
				slot.turnVelocity = slot.turnVelocity * 0.4 + speed * 0.6;
			}
		},
		endTurn(day, motion, idleSeconds) {
			const slot = slots.get(day);
			if (!slot) {
				return;
			}
			slot.dragging = false;
			slot.turnRest = 0;
			if (!motion || idleSeconds > 0.1) {
				slot.turnVelocity = 0;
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
