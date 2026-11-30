import {
	AdditiveBlending,
	BoxGeometry,
	Color,
	Group,
	Mesh,
	MeshBasicMaterial,
	MeshStandardMaterial,
	PlaneGeometry,
	SphereGeometry,
} from 'three';
import {
	CELLS,
	CellLayout,
	DOOR_CLEARANCE,
	DOOR_THICKNESS,
	doorStyle,
	getCell,
} from '~/client/domains/advent/three/scene/layout';
import {
	createDoorBackTexture,
	createDoorFaceTexture,
	createHaloTexture,
	DoorFaceTexture,
} from '~/client/domains/advent/three/scene/textures';

/** Resting angle of an opened door (swung out toward the viewer on its left hinge). */
const OPEN_ANGLE = -1.88;
const SPRING_STIFFNESS = 30;
const SPRING_DAMPING = 2 * Math.sqrt(SPRING_STIFFNESS) * 0.5;
const RATTLE_DURATION = 0.6;
const INVITE_PERIOD = 3.6;
const INVITE_LENGTH = 0.8;
const HALO_RING_FRACTION = 176 / 256;

export interface DoorVisualState {
	unlocked: boolean;
	opened: boolean;
}

interface DoorRuntime {
	day: number;
	cell: CellLayout;
	pivot: Group;
	baseX: number;
	face: MeshStandardMaterial;
	faceTexture: DoorFaceTexture;
	angle: number;
	velocity: number;
	target: number;
	unlocked: boolean;
	opened: boolean;
	rattleAge: number;
}

export interface DoorSystem {
	group: Group;
	/** Apply lock/open state. Newly opened doors swing open unless `instant`. */
	sync(states: readonly DoorVisualState[], featuredDay: number | null, instant: boolean): void;
	rattle(day: number): void;
	update(elapsed: number, delta: number, motion: boolean): void;
	/** Repaint door numerals (after the display font finishes loading). */
	repaint(): void;
}

export function createDoors(): DoorSystem {
	const group = new Group();
	group.name = 'doors';
	const geometryCache = new Map<string, BoxGeometry>();
	const edgeMaterial = new MeshStandardMaterial({ color: '#c58f3e', roughness: 0.5, metalness: 0.2 });
	const backMaterial = new MeshStandardMaterial({ map: createDoorBackTexture(), roughness: 0.7 });
	const knobGeometry = new SphereGeometry(0.035, 14, 10);
	const knobMaterial = new MeshStandardMaterial({
		color: '#f3c75a',
		metalness: 0.6,
		roughness: 0.25,
		emissive: '#5a3a08',
	});
	const lockedTint = new Color('#c3b9ae');
	const white = new Color('#ffffff');

	const doors: DoorRuntime[] = CELLS.map((cell) => {
		const width = cell.holeW - DOOR_CLEARANCE * 2;
		const height = cell.holeH - DOOR_CLEARANCE * 2;
		const key = `${width.toFixed(3)}x${height.toFixed(3)}`;
		let geometry = geometryCache.get(key);
		if (!geometry) {
			geometry = new BoxGeometry(width, height, DOOR_THICKNESS);
			// Hinge on the left edge.
			geometry.translate(width / 2, 0, 0);
			geometryCache.set(key, geometry);
		}
		const style = doorStyle(cell);
		const faceTexture = createDoorFaceTexture(cell.day, style, width / height);
		const face = new MeshStandardMaterial({
			map: faceTexture.texture,
			emissiveMap: faceTexture.texture,
			emissive: '#ffffff',
			emissiveIntensity: 0,
			roughness: style === 'gold' ? 0.35 : 0.55,
			metalness: style === 'gold' ? 0.25 : 0,
		});
		const mesh = new Mesh(geometry, [edgeMaterial, edgeMaterial, edgeMaterial, edgeMaterial, face, backMaterial]);
		mesh.userData.day = cell.day;
		const knob = new Mesh(knobGeometry, knobMaterial);
		knob.position.set(width - 0.085, cell.day === 25 ? -height * 0.12 : -height * 0.04, DOOR_THICKNESS / 2 + 0.02);
		mesh.add(knob);
		const pivot = new Group();
		const baseX = cell.left + DOOR_CLEARANCE;
		pivot.position.set(baseX, cell.cy, -DOOR_THICKNESS / 2 - 0.012);
		pivot.add(mesh);
		group.add(pivot);
		return {
			day: cell.day,
			cell,
			pivot,
			baseX,
			face,
			faceTexture,
			angle: 0,
			velocity: 0,
			target: 0,
			unlocked: false,
			opened: false,
			rattleAge: RATTLE_DURATION,
		};
	});

	// Soft golden ring that invites a tap on today's door.
	const halo = new Mesh(
		new PlaneGeometry(1, 1),
		new MeshBasicMaterial({
			map: createHaloTexture(),
			color: '#ffd77a',
			transparent: true,
			depthWrite: false,
			blending: AdditiveBlending,
		}),
	);
	const haloMaterial = halo.material;
	halo.visible = false;
	halo.renderOrder = 5;
	group.add(halo);
	let featured: DoorRuntime | null = null;

	const getDoor = (day: number) => doors[day - 1];

	return {
		group,
		sync(states, featuredDay, instant) {
			doors.forEach((door, index) => {
				const state = states[index];
				if (!state) {
					return;
				}
				door.unlocked = state.unlocked;
				door.face.color.copy(state.unlocked ? white : lockedTint);
				const shouldOpen = state.opened && state.unlocked;
				if (shouldOpen !== door.opened) {
					door.opened = shouldOpen;
					door.target = shouldOpen ? OPEN_ANGLE : 0;
					if (instant) {
						door.angle = door.target;
						door.velocity = 0;
					} else if (shouldOpen) {
						// A little kick so the door "pops" off its latch.
						door.velocity = -2.5;
					}
				}
			});
			if (featured) {
				featured.face.emissiveIntensity = 0;
			}
			featured = featuredDay === null ? null : getDoor(featuredDay) ?? null;
			if (featured) {
				const cell = getCell(featured.day);
				halo.position.set(cell.cx, cell.cy, 0.035);
				halo.scale.set((cell.holeW + 0.1) / HALO_RING_FRACTION, (cell.holeH + 0.1) / HALO_RING_FRACTION, 1);
			}
		},
		rattle(day) {
			const door = getDoor(day);
			if (door) {
				door.rattleAge = 0;
			}
		},
		update(elapsed, delta, motion) {
			const dt = Math.min(delta, 1 / 30);
			const inviteDoor = featured && featured.unlocked && !featured.opened ? featured : null;
			halo.visible = inviteDoor !== null;
			if (inviteDoor) {
				const pulse = motion ? 0.5 + 0.5 * Math.sin(elapsed * 2.6) : 0.7;
				haloMaterial.opacity = 0.55 + pulse * 0.45;
				inviteDoor.face.emissiveIntensity = 0.06 + pulse * 0.16;
			} else if (featured) {
				featured.face.emissiveIntensity = 0;
			}

			for (const door of doors) {
				if (!motion) {
					door.angle = door.target;
					door.velocity = 0;
				} else if (door.angle !== door.target || door.velocity !== 0) {
					const acceleration = SPRING_STIFFNESS * (door.target - door.angle) - SPRING_DAMPING * door.velocity;
					door.velocity += acceleration * dt;
					door.angle += door.velocity * dt;
					if (Math.abs(door.target - door.angle) < 0.0005 && Math.abs(door.velocity) < 0.002) {
						door.angle = door.target;
						door.velocity = 0;
					}
				}
				let offset = 0;
				let shake = 0;
				if (door.rattleAge < RATTLE_DURATION) {
					door.rattleAge += dt;
					const fade = Math.max(0, 1 - door.rattleAge / RATTLE_DURATION);
					const strength = motion ? 1 : 0.35;
					offset = -0.085 * Math.abs(Math.sin(door.rattleAge * 34)) * fade * strength;
					shake = Math.sin(door.rattleAge * 70) * 0.012 * fade * strength;
				} else if (door === inviteDoor && motion) {
					const cycle = elapsed % INVITE_PERIOD;
					if (cycle < INVITE_LENGTH) {
						const wiggle = Math.sin((cycle / INVITE_LENGTH) * Math.PI * 2);
						offset = -0.16 * wiggle * wiggle;
					}
				}
				door.pivot.rotation.y = door.angle + offset;
				door.pivot.position.x = door.baseX + shake;
			}
		},
		repaint() {
			doors.forEach((door) => door.faceTexture.repaint());
		},
	};
}
