import {
	ACESFilmicToneMapping,
	Color,
	DirectionalLight,
	HemisphereLight,
	Material,
	Mesh,
	Object3D,
	Plane,
	PointLight,
	Points,
	Raycaster,
	Scene,
	Sprite,
	SRGBColorSpace,
	Texture,
	Vector2,
	Vector3,
	WebGLRenderer,
} from 'three';
import { createSparkleBurst } from '~/client/domains/advent/three/scene/burst';
import { createCameraRig, ViewMode, ViewRect } from '~/client/domains/advent/three/scene/camera-rig';
import { createDogManager } from '~/client/domains/advent/three/scene/dogs';
import { createDoors, DoorVisualState } from '~/client/domains/advent/three/scene/doors';
import { createEnvironment } from '~/client/domains/advent/three/scene/environment';
import { createHouse } from '~/client/domains/advent/three/scene/house';
import { dayAtPoint, getCell, STAR_Y } from '~/client/domains/advent/three/scene/layout';
import { createSnowFall } from '~/client/domains/advent/three/scene/snow';
import { DISPLAY_FONT } from '~/client/domains/advent/three/scene/textures';
import { createTwinkleLights } from '~/client/domains/advent/three/scene/twinkle-lights';
import type { DachshundCostume } from '~/client/domains/advent/types';

export type { DoorVisualState } from '~/client/domains/advent/three/scene/doors';
export type { ViewMode, ViewRect } from '~/client/domains/advent/three/scene/camera-rig';

export interface AdventSceneOptions {
	canvas: HTMLCanvasElement;
	reducedMotion: boolean;
	/** Uncovered part of the screen (CSS px) for framing, e.g. above the reader sheet. */
	getViewRect(mode: ViewMode, width: number, height: number): ViewRect;
	getCostume(day: number): DachshundCostume;
	onDoorTap(day: number): void;
	onContextLost(): void;
	onContextRestored(): void;
}

export interface AdventScene {
	syncDoors(states: readonly DoorVisualState[], featuredDay: number | null, instant?: boolean): void;
	/** Pop the dog up in its cubby with a sparkle burst. */
	celebrate(day: number): void;
	focus(day: number | null): void;
	rattle(day: number): void;
	setReducedMotion(reduced: boolean): void;
	/** Re-read view rects (call when overlays change size). */
	refreshLayout(): void;
	dispose(): void;
}

const TAP_MAX_DISTANCE = 12;
const TAP_MAX_MS = 700;

function disposeMaterial(material: Material, textures: Set<Texture>) {
	for (const value of Object.values(material)) {
		if (value instanceof Texture) {
			textures.add(value);
		}
	}
	material.dispose();
}

function disposeTree(root: Object3D) {
	const textures = new Set<Texture>();
	const materials = new Set<Material>();
	root.traverse((object) => {
		if (object instanceof Mesh || object instanceof Points || object instanceof Sprite) {
			object.geometry.dispose();
			const material = object.material as Material | Material[];
			(Array.isArray(material) ? material : [material]).forEach((item) => materials.add(item));
		}
	});
	materials.forEach((material) => disposeMaterial(material, textures));
	textures.forEach((texture) => texture.dispose());
}

/** Builds the whole festive scene on a canvas. Throws if WebGL is unavailable. */
export function createAdventScene(options: AdventSceneOptions): AdventScene {
	const { canvas } = options;
	const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
	renderer.outputColorSpace = SRGBColorSpace;
	renderer.toneMapping = ACESFilmicToneMapping;
	renderer.toneMappingExposure = 1.15;

	let motion = !options.reducedMotion;
	const scene = new Scene();
	const rig = createCameraRig();
	const environment = createEnvironment(scene);

	scene.add(new HemisphereLight(new Color('#9fb2ee'), new Color('#4a3428'), 1.5));
	const moonLight = new DirectionalLight(new Color('#c8d4ff'), 1.7);
	moonLight.position.set(-6, 12, 9);
	scene.add(moonLight);
	const warmLight = new PointLight(new Color('#ffb46b'), 55, 0, 2);
	warmLight.position.set(0.5, 3.4, 4.6);
	scene.add(warmLight);
	const starLight = new PointLight(new Color('#ffd27a'), 7, 9, 2);
	starLight.position.set(0, STAR_Y, 0.8);
	scene.add(starLight);

	const house = createHouse();
	scene.add(house.group);
	const houseLights = createTwinkleLights(house.lightPositions, { size: 0.3, seed: 4 });
	scene.add(houseLights.points);
	const doors = createDoors();
	scene.add(doors.group);
	const dogs = createDogManager(options.getCostume);
	scene.add(dogs.group);
	const snow = createSnowFall(motion ? 900 : 350);
	scene.add(snow.points);
	const burst = createSparkleBurst();
	scene.add(burst.points);

	const pointUsers = [houseLights, environment.stars, environment.treeLights, snow, burst];
	const motionUsers = [houseLights, environment.stars, environment.treeLights, snow];
	motionUsers.forEach((user) => user.setMotion(motion));

	let width = 0;
	let height = 0;
	let focusedDay: number | null = null;
	let disposed = false;
	let contextLost = false;
	let frame = 0;
	let lastTime = 0;
	let elapsed = 0;

	const viewRect = () => options.getViewRect(focusedDay === null ? 'overview' : 'focus', width, height);

	const resize = () => {
		const nextWidth = canvas.clientWidth || window.innerWidth;
		const nextHeight = canvas.clientHeight || window.innerHeight;
		if (nextWidth === width && nextHeight === height) {
			return;
		}
		width = nextWidth;
		height = nextHeight;
		const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
		renderer.setPixelRatio(pixelRatio);
		renderer.setSize(width, height, false);
		rig.resize(width, height, viewRect());
		const scale = rig.pointScale(pixelRatio);
		pointUsers.forEach((user) => user.setScale(scale));
	};

	const render = (time: number) => {
		frame = 0;
		if (disposed || contextLost) {
			return;
		}
		const delta = lastTime === 0 ? 1 / 60 : Math.min((time - lastTime) / 1000, 0.1);
		lastTime = time;
		elapsed += delta;
		rig.update(elapsed, delta, motion);
		environment.update(elapsed);
		house.update(elapsed, motion);
		houseLights.update(elapsed);
		snow.update(elapsed);
		burst.update(delta);
		doors.update(elapsed, delta, motion);
		dogs.update(elapsed, delta, focusedDay, motion);
		renderer.render(scene, rig.camera);
		frame = requestAnimationFrame(render);
	};

	const start = () => {
		if (frame === 0 && !disposed && !contextLost && !document.hidden) {
			lastTime = 0;
			frame = requestAnimationFrame(render);
		}
	};
	const stop = () => {
		if (frame !== 0) {
			cancelAnimationFrame(frame);
			frame = 0;
		}
	};

	// Pointer handling: taps open doors, mouse movement and touch drags add gentle parallax.
	const raycaster = new Raycaster();
	const ndc = new Vector2();
	const frontPlane = new Plane(new Vector3(0, 0, 1), 0);
	const hit = new Vector3();
	let down: { id: number; x: number; y: number; time: number } | null = null;

	const pickDay = (clientX: number, clientY: number): number | null => {
		const bounds = canvas.getBoundingClientRect();
		ndc.set(((clientX - bounds.left) / bounds.width) * 2 - 1, -((clientY - bounds.top) / bounds.height) * 2 + 1);
		raycaster.setFromCamera(ndc, rig.camera);
		return raycaster.ray.intersectPlane(frontPlane, hit) ? dayAtPoint(hit.x, hit.y) : null;
	};

	const onPointerDown = (event: PointerEvent) => {
		down = {
			id: event.pointerId,
			x: event.clientX,
			y: event.clientY,
			time: performance.now(),
		};
	};
	const onPointerMove = (event: PointerEvent) => {
		if (event.pointerType === 'mouse') {
			rig.setParallax((event.clientX / window.innerWidth) * 2 - 1, (event.clientY / window.innerHeight) * 2 - 1);
			if (event.target === canvas) {
				canvas.style.cursor = pickDay(event.clientX, event.clientY) === null ? 'default' : 'pointer';
			}
		} else if (down && down.id === event.pointerId) {
			rig.setParallax((event.clientX - down.x) / 140, (event.clientY - down.y) / 220);
		}
	};
	const onPointerUp = (event: PointerEvent) => {
		const origin = down;
		down = null;
		if (event.pointerType !== 'mouse') {
			rig.setParallax(0, 0);
		}
		if (!origin || origin.id !== event.pointerId) {
			return;
		}
		const distance = Math.hypot(event.clientX - origin.x, event.clientY - origin.y);
		if (distance <= TAP_MAX_DISTANCE && performance.now() - origin.time <= TAP_MAX_MS) {
			const day = pickDay(event.clientX, event.clientY);
			if (day !== null) {
				options.onDoorTap(day);
			}
		}
	};
	const onPointerCancel = () => {
		down = null;
		rig.setParallax(0, 0);
	};

	const onVisibility = () => {
		if (document.hidden) {
			stop();
		} else {
			start();
		}
	};
	const onContextLost = (event: Event) => {
		event.preventDefault();
		contextLost = true;
		stop();
		options.onContextLost();
	};
	const onContextRestored = () => {
		contextLost = false;
		options.onContextRestored();
		start();
	};

	canvas.addEventListener('pointerdown', onPointerDown);
	canvas.addEventListener('pointerup', onPointerUp);
	canvas.addEventListener('pointercancel', onPointerCancel);
	window.addEventListener('pointermove', onPointerMove, { passive: true });
	window.addEventListener('resize', resize);
	window.addEventListener('orientationchange', resize);
	document.addEventListener('visibilitychange', onVisibility);
	canvas.addEventListener('webglcontextlost', onContextLost);
	canvas.addEventListener('webglcontextrestored', onContextRestored);
	const resizeObserver = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => resize());
	resizeObserver?.observe(canvas);

	resize();
	start();

	// Repaint numerals once the display font arrives (canvas text cannot wait for it on its own).
	if (document.fonts?.load) {
		document.fonts
			.load(`700 64px ${DISPLAY_FONT}`)
			.then(() => {
				if (!disposed) {
					doors.repaint();
				}
			})
			.catch(() => undefined);
	}

	const burstOrigin = new Vector3();

	return {
		syncDoors(states, featuredDay, instant = false) {
			const opened = new Set<number>();
			states.forEach((state, index) => {
				if (state.opened && state.unlocked) {
					opened.add(index + 1);
				}
			});
			doors.sync(states, featuredDay, instant || !motion);
			dogs.setOpened(opened);
		},
		celebrate(day) {
			dogs.celebrate(day, motion);
			if (motion) {
				const cell = getCell(day);
				burst.fire(burstOrigin.set(cell.cx, cell.cy - cell.holeH * 0.15, 0.15));
			}
		},
		focus(day) {
			focusedDay = day;
			rig.setFocus(day, viewRect(), !motion);
		},
		rattle(day) {
			doors.rattle(day);
		},
		setReducedMotion(reduced) {
			motion = !reduced;
			motionUsers.forEach((user) => user.setMotion(motion));
		},
		refreshLayout() {
			rig.setFocus(focusedDay, viewRect(), !motion);
		},
		dispose() {
			disposed = true;
			stop();
			canvas.removeEventListener('pointerdown', onPointerDown);
			canvas.removeEventListener('pointerup', onPointerUp);
			canvas.removeEventListener('pointercancel', onPointerCancel);
			window.removeEventListener('pointermove', onPointerMove);
			window.removeEventListener('resize', resize);
			window.removeEventListener('orientationchange', resize);
			document.removeEventListener('visibilitychange', onVisibility);
			canvas.removeEventListener('webglcontextlost', onContextLost);
			canvas.removeEventListener('webglcontextrestored', onContextRestored);
			resizeObserver?.disconnect();
			// Dogs own their resources; detach them before the generic traversal.
			scene.remove(dogs.group);
			dogs.dispose();
			disposeTree(dogs.group);
			disposeTree(scene);
			if (scene.background instanceof Texture) {
				scene.background.dispose();
			}
			renderer.dispose();
			renderer.forceContextLoss();
		},
	};
}
