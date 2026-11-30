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
import { createDogPlay } from '~/client/domains/advent/three/scene/dog-play';
import { createDogManager } from '~/client/domains/advent/three/scene/dogs';
import { createDoors, DoorVisualState } from '~/client/domains/advent/three/scene/doors';
import { createEnvironment } from '~/client/domains/advent/three/scene/environment';
import { createHouse } from '~/client/domains/advent/three/scene/house';
import { dayAtPoint, getCell, STAR_Y } from '~/client/domains/advent/three/scene/layout';
import { createPuffs } from '~/client/domains/advent/three/scene/puffs';
import { createSnowFall } from '~/client/domains/advent/three/scene/snow';
import { DISPLAY_FONT } from '~/client/domains/advent/three/scene/textures';
import { createTwinkleLights } from '~/client/domains/advent/three/scene/twinkle-lights';
import { SceneStage, waitForFont, yieldToPaint } from '~/client/domains/advent/lib/load-progress';
import type { AdventSfx, DachshundCostume, DachshundTrick } from '~/client/domains/advent/types';

export type { DoorVisualState } from '~/client/domains/advent/three/scene/doors';
export type { ViewMode, ViewRect } from '~/client/domains/advent/three/scene/camera-rig';

export interface AdventSceneOptions {
	canvas: HTMLCanvasElement;
	reducedMotion: boolean;
	/** Uncovered part of the screen (CSS px) for framing, e.g. above the reader sheet. */
	getViewRect(mode: ViewMode, width: number, height: number): ViewRect;
	getCostume(day: number): DachshundCostume;
	onDoorTap(day: number): void;
	/** The focused pup was tapped (or petted from the keyboard) and is doing `trick`. */
	onDogPet?(day: number, trick: DachshundTrick): void;
	/** A sound should play now, timed to the animation. */
	onSfx?(sfx: AdventSfx, day: number): void;
	onContextLost(): void;
	onContextRestored(): void;
}

export interface AdventSceneBuild {
	/** A build step finished (for the loading progress bar). */
	onStage(stage: SceneStage): void;
	/**
	 * Everything exists but nothing has been drawn: the place to sync door states so the very first frame (and the
	 * shader warm-up) already shows them.
	 */
	onBuilt(scene: AdventScene): void;
	/** Abort the build (e.g. the calendar unmounted); everything built so far is released. */
	signal: AbortSignal;
}

export interface AdventScene {
	syncDoors(states: readonly DoorVisualState[], featuredDay: number | null, instant?: boolean): void;
	/** Pop the dog up in its cubby with a sparkle burst. */
	celebrate(day: number): void;
	focus(day: number | null): void;
	rattle(day: number): void;
	/** Is this screen point on (or near) the focused pup? */
	hitTestDog(clientX: number, clientY: number): boolean;
	setReducedMotion(reduced: boolean): void;
	/** Re-read view rects (call when overlays change size). */
	refreshLayout(): void;
	/**
	 * Live top edge (CSS px) of the reader sheet while it covers the focused view, or null when it is gone. Cheap
	 * enough to call on every animation frame of a sheet drag.
	 */
	setSheetCover(top: number | null): void;
	dispose(): void;
}

/** Longest the build waits for the numeral font before drawing with the fallback (repainted when it arrives). */
const FONT_WAIT_MS = 2500;
const TAP_MAX_DISTANCE = 12;
const TAP_MAX_MS = 700;
/** Horizontal travel (CSS px) before a press on the pup becomes a turn rather than a tap. */
const TURN_START_DISTANCE = 8;
const TURN_PER_PIXEL = 0.0125;
/** Door-opening beats: the latch pops, then the sparkles and shimmer, then the pup's bark. */
const NEW_DOOR_BURST_DELAY = 0.16;
const POP_BARK_DELAY = 0.45;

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

function abortError(): Error {
	return new DOMException('The advent scene build was aborted', 'AbortError');
}

/**
 * Builds the whole festive scene on a canvas in stages, yielding to the browser between them so a progress bar can
 * paint, and resolves once the first frame is on screen. Rejects if WebGL is unavailable or the build is aborted.
 */
export async function createAdventScene(options: AdventSceneOptions, build: AdventSceneBuild): Promise<AdventScene> {
	const { canvas } = options;
	const { signal } = build;
	if (signal.aborted) {
		throw abortError();
	}
	// Let the loading screen paint before the first long task (creating the WebGL context can take a while).
	await yieldToPaint();
	if (signal.aborted) {
		throw abortError();
	}
	performance.mark('advent:scene-start');
	const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
	renderer.outputColorSpace = SRGBColorSpace;
	renderer.toneMapping = ACESFilmicToneMapping;
	renderer.toneMappingExposure = 1.15;

	let motion = !options.reducedMotion;
	const scene = new Scene();
	// Releases whatever has been built if the build stops part-way (run in reverse order).
	const undo: (() => void)[] = [
		() => {
			renderer.dispose();
			renderer.forceContextLoss();
		},
		() => {
			disposeTree(scene);
			if (scene.background instanceof Texture) {
				scene.background.dispose();
			}
		},
	];
	const step = async (stage: SceneStage) => {
		performance.mark(`advent:${stage}`);
		build.onStage(stage);
		await yieldToPaint();
		if (signal.aborted) {
			throw abortError();
		}
	};
	try {
		return await buildScene();
	} catch (error) {
		undo.reverse().forEach((release) => release());
		throw error;
	}

	async function buildScene(): Promise<AdventScene> {
		await step('renderer');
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
		await step('world');
		// Door numerals are drawn into canvases once, so give the display face a moment to arrive first.
		await waitForFont(`700 64px ${DISPLAY_FONT}`, FONT_WAIT_MS);
		if (signal.aborted) {
			throw abortError();
		}
		const doors = createDoors();
		scene.add(doors.group);
		await step('doors');
		const dogs = createDogManager(options.getCostume);
		scene.add(dogs.group);
		undo.push(() => {
			scene.remove(dogs.group);
			dogs.dispose();
			disposeTree(dogs.group);
		});
		// Pups for doors opened on earlier visits are restored one per frame, starting after the first frame.
		dogs.setRestorePaused(true);
		const snow = createSnowFall(motion ? 900 : 350);
		scene.add(snow.points);
		const burst = createSparkleBurst();
		scene.add(burst.points);
		const miniBurst = createSparkleBurst({ count: 56, spread: 0.42, size: 0.75, seed: 31 });
		scene.add(miniBurst.points);
		const puffs = createPuffs();
		scene.add(puffs.group);
		undo.push(() => puffs.dispose());
		const sfx = (name: AdventSfx, day: number) => options.onSfx?.(name, day);
		const play = createDogPlay(dogs, puffs, {
			onSfx: sfx,
			onStreakBurst: (origin) => miniBurst.fire(origin),
		});

		const pointUsers = [houseLights, environment.stars, environment.treeLights, snow, burst, miniBurst];
		const motionUsers = [houseLights, environment.stars, environment.treeLights, snow];
		motionUsers.forEach((user) => user.setMotion(motion));
		await step('extras');

		let width = 0;
		let height = 0;
		let focusedDay: number | null = null;
		let disposed = false;
		let contextLost = false;
		let frame = 0;
		let lastTime = 0;
		let elapsed = 0;
		let onFirstFrame: (() => void) | null = null;
		// Door sounds only play for doors opened after the first sync, never for doors restored from storage.
		let syncedOnce = false;
		const openedDoors = new Set<number>();
		let justOpenedDay: number | null = null;
		// Timed celebration beats, counted down in the render loop (-1 = idle).
		let burstIn = -1;
		let burstDay = 0;
		let barkIn = -1;
		let barkDay = 0;
		const burstOrigin = new Vector3();

		const fireCelebration = (day: number) => {
			if (motion) {
				const cell = getCell(day);
				burst.fire(burstOrigin.set(cell.cx, cell.cy - cell.holeH * 0.15, 0.15));
			}
			sfx('star-burst', day);
			barkDay = day;
			barkIn = POP_BARK_DELAY;
		};

		const updateBeats = (delta: number) => {
			if (burstIn >= 0) {
				burstIn -= delta;
				if (burstIn < 0) {
					fireCelebration(burstDay);
				}
			}
			if (barkIn >= 0) {
				barkIn -= delta;
				if (barkIn < 0) {
					sfx('bark', barkDay);
				}
			}
		};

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
			miniBurst.update(delta);
			updateBeats(delta);
			doors.update(elapsed, delta, motion);
			play.update(delta, motion);
			dogs.update(elapsed, delta, focusedDay, motion);
			puffs.update(delta, motion);
			renderer.render(scene, rig.camera);
			frame = requestAnimationFrame(render);
			if (onFirstFrame) {
				// The next animation frame starts once this one has been handed to the compositor.
				const presented = onFirstFrame;
				onFirstFrame = null;
				requestAnimationFrame(() => presented());
			}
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

		// Pointer handling: taps open doors, mouse movement and touch drags add gentle parallax. While zoomed in on a
		// cubby only the pup is interactive: a tap pets it, a horizontal drag turns it.
		const raycaster = new Raycaster();
		const ndc = new Vector2();
		const frontPlane = new Plane(new Vector3(0, 0, 1), 0);
		const hit = new Vector3();
		const gesture = {
			active: false,
			id: 0,
			x: 0,
			y: 0,
			time: 0,
			lastX: 0,
			lastTime: 0,
			/** Zoomed in when the pointer went down. */
			focused: false,
			onDog: false,
			turning: false,
			day: 0,
		};

		const setRay = (clientX: number, clientY: number) => {
			const bounds = canvas.getBoundingClientRect();
			ndc.set(((clientX - bounds.left) / bounds.width) * 2 - 1, -((clientY - bounds.top) / bounds.height) * 2 + 1);
			raycaster.setFromCamera(ndc, rig.camera);
		};

		const pickDay = (clientX: number, clientY: number): number | null => {
			setRay(clientX, clientY);
			return raycaster.ray.intersectPlane(frontPlane, hit) ? dayAtPoint(hit.x, hit.y) : null;
		};

		const hitsFocusedDog = (clientX: number, clientY: number): boolean => {
			if (focusedDay === null || !dogs.has(focusedDay)) {
				return false;
			}
			setRay(clientX, clientY);
			if (dogs.hitTest(focusedDay, raycaster.ray)) {
				return true;
			}
			// Generous for fingers: anywhere in the pup's own cubby counts.
			return raycaster.ray.intersectPlane(frontPlane, hit) !== null && dayAtPoint(hit.x, hit.y) === focusedDay;
		};

		const petFocused = (): DachshundTrick | null => {
			if (focusedDay === null) {
				return null;
			}
			const trick = play.pet(focusedDay, motion);
			if (trick) {
				options.onDogPet?.(focusedDay, trick);
			}
			return trick;
		};

		const endDogGesture = (idleSeconds: number) => {
			if (gesture.turning) {
				dogs.endTurn(gesture.day, motion, idleSeconds);
			}
			gesture.turning = false;
			gesture.onDog = false;
		};

		const onPointerDown = (event: PointerEvent) => {
			if (gesture.active && gesture.turning && gesture.id !== event.pointerId) {
				// A second finger while turning the pup: ignore it.
				return;
			}
			const now = performance.now();
			gesture.active = true;
			gesture.id = event.pointerId;
			gesture.x = event.clientX;
			gesture.y = event.clientY;
			gesture.time = now;
			gesture.lastX = event.clientX;
			gesture.lastTime = now;
			gesture.focused = focusedDay !== null;
			gesture.turning = false;
			gesture.onDog = gesture.focused && hitsFocusedDog(event.clientX, event.clientY);
			gesture.day = focusedDay ?? 0;
			if (gesture.onDog) {
				try {
					canvas.setPointerCapture(event.pointerId);
				} catch {
					// The pointer is already gone; the up/cancel handlers still tidy up.
				}
			}
		};
		const onPointerMove = (event: PointerEvent) => {
			const mine = gesture.active && gesture.id === event.pointerId;
			if (mine && gesture.onDog) {
				const now = performance.now();
				const dx = event.clientX - gesture.x;
				const dy = event.clientY - gesture.y;
				if (
					!gesture.turning &&
					focusedDay === gesture.day &&
					Math.abs(dx) > TURN_START_DISTANCE &&
					Math.abs(dx) > Math.abs(dy) * 1.1
				) {
					gesture.turning = true;
					dogs.beginTurn(gesture.day);
					play.touch();
					if (event.pointerType === 'mouse') {
						canvas.style.cursor = 'grabbing';
					}
				}
				if (gesture.turning) {
					dogs.turnBy(gesture.day, (event.clientX - gesture.lastX) * TURN_PER_PIXEL, (now - gesture.lastTime) / 1000);
				}
				gesture.lastX = event.clientX;
				gesture.lastTime = now;
				return;
			}
			if (event.pointerType === 'mouse') {
				rig.setParallax((event.clientX / window.innerWidth) * 2 - 1, (event.clientY / window.innerHeight) * 2 - 1);
				if (event.target === canvas) {
					if (focusedDay === null) {
						canvas.style.cursor = pickDay(event.clientX, event.clientY) === null ? 'default' : 'pointer';
					} else {
						canvas.style.cursor = hitsFocusedDog(event.clientX, event.clientY) ? 'grab' : 'default';
					}
				}
			} else if (mine) {
				rig.setParallax((event.clientX - gesture.x) / 140, (event.clientY - gesture.y) / 220);
			}
		};
		const onPointerUp = (event: PointerEvent) => {
			if (event.pointerType !== 'mouse') {
				rig.setParallax(0, 0);
			}
			if (!gesture.active || gesture.id !== event.pointerId) {
				return;
			}
			gesture.active = false;
			const now = performance.now();
			const distance = Math.hypot(event.clientX - gesture.x, event.clientY - gesture.y);
			const isTap = distance <= TAP_MAX_DISTANCE && now - gesture.time <= TAP_MAX_MS;
			if (gesture.onDog) {
				if (canvas.hasPointerCapture(event.pointerId)) {
					canvas.releasePointerCapture(event.pointerId);
				}
				if (event.pointerType === 'mouse') {
					canvas.style.cursor = 'grab';
				}
				const wasTurning = gesture.turning;
				endDogGesture((now - gesture.lastTime) / 1000);
				if (!wasTurning && isTap && focusedDay === gesture.day) {
					petFocused();
				}
				return;
			}
			// While zoomed in, a tap away from the pup is left to the reader sheet (it closes on outside taps).
			if (gesture.focused || !isTap) {
				return;
			}
			const day = pickDay(event.clientX, event.clientY);
			if (day !== null) {
				options.onDoorTap(day);
			}
		};
		const onPointerCancel = (event: PointerEvent) => {
			if (gesture.active && gesture.id === event.pointerId) {
				gesture.active = false;
				endDogGesture(1);
			}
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

		// Repaint numerals if the display font arrives late (canvas text cannot wait for it on its own).
		if (document.fonts?.load && !document.fonts.check(`700 64px ${DISPLAY_FONT}`)) {
			document.fonts
				.load(`700 64px ${DISPLAY_FONT}`)
				.then(() => {
					if (!disposed) {
						doors.repaint();
					}
				})
				.catch(() => undefined);
		}

		const api: AdventScene = {
			syncDoors(states, featuredDay, instant = false) {
				const opened = new Set<number>();
				let newlyOpened: number | null = null;
				for (let index = 0; index < states.length; index += 1) {
					const state = states[index];
					if (state?.opened && state.unlocked) {
						opened.add(index + 1);
						if (syncedOnce && !openedDoors.has(index + 1)) {
							newlyOpened = index + 1;
						}
					}
				}
				openedDoors.clear();
				opened.forEach((day) => openedDoors.add(day));
				syncedOnce = true;
				doors.sync(states, featuredDay, instant || !motion);
				dogs.setOpened(opened);
				if (newlyOpened !== null) {
					justOpenedDay = newlyOpened;
					sfx('door-open', newlyOpened);
				}
			},
			celebrate(day) {
				dogs.celebrate(day, motion);
				// A freshly opened door pops off its latch first; a revisit sparkles straight away.
				burstDay = day;
				burstIn = justOpenedDay === day ? NEW_DOOR_BURST_DELAY : 0;
				justOpenedDay = null;
			},
			focus(day) {
				if (day !== focusedDay && gesture.onDog) {
					endDogGesture(1);
				}
				focusedDay = day;
				play.setFocus(day);
				rig.setFocus(day, viewRect(), !motion);
			},
			rattle(day) {
				doors.rattle(day);
				sfx('door-locked', day);
			},
			hitTestDog(clientX, clientY) {
				return hitsFocusedDog(clientX, clientY);
			},
			setReducedMotion(reduced) {
				motion = !reduced;
				motionUsers.forEach((user) => user.setMotion(motion));
			},
			refreshLayout() {
				rig.setFocus(focusedDay, viewRect(), !motion);
			},
			setSheetCover(top) {
				rig.setCoverTop(top);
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
				puffs.dispose();
				disposeTree(scene);
				if (scene.background instanceof Texture) {
					scene.background.dispose();
				}
				renderer.dispose();
				renderer.forceContextLoss();
			},
		};
		// From here on, api.dispose() releases everything (listeners included).
		undo.length = 0;
		undo.push(() => api.dispose());

		build.onBuilt(api);
		// Compile every shader the first frame needs before drawing it (in parallel where the GPU driver allows).
		await renderer.compileAsync(scene, rig.camera);
		if (signal.aborted) {
			throw abortError();
		}
		// Upload textures now too, so the first frame does not stall on them.
		const textures = new Set<Texture>();
		if (scene.background instanceof Texture) {
			textures.add(scene.background);
		}
		scene.traverse((object) => {
			if (object instanceof Mesh || object instanceof Points || object instanceof Sprite) {
				const material = object.material as Material | Material[];
				for (const item of Array.isArray(material) ? material : [material]) {
					for (const value of Object.values(item)) {
						if (value instanceof Texture) {
							textures.add(value);
						}
					}
				}
			}
		});
		textures.forEach((texture) => renderer.initTexture(texture));
		await step('shaders');
		// If the tab is hidden, start() waits and the first frame is drawn when it becomes visible again.
		await new Promise<void>((resolve) => {
			onFirstFrame = resolve;
			signal.addEventListener('abort', () => resolve(), { once: true });
			start();
		});
		if (signal.aborted) {
			throw abortError();
		}
		performance.mark('advent:frame');
		performance.measure('advent:scene-build', 'advent:scene-start', 'advent:frame');
		build.onStage('frame');
		dogs.setRestorePaused(false);
		return api;
	}
}
