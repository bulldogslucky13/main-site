import {
	ACESFilmicToneMapping,
	Box3,
	Box3Helper,
	CircleGeometry,
	Clock,
	Color,
	DirectionalLight,
	Group,
	HemisphereLight,
	Mesh,
	MeshStandardMaterial,
	PCFSoftShadowMap,
	PerspectiveCamera,
	Scene,
	SRGBColorSpace,
	Vector3,
	WebGLRenderer,
} from 'three';
import { DACHSHUND_COSTUMES } from '~/client/domains/advent/types';
import type { DachshundCostume, DachshundInstance, DachshundTrick } from '~/client/domains/advent/types';
import { createDachshund } from './create-dachshund';

export interface KennelStats {
	triangles: number;
	meshes: number;
}

export interface KennelStage {
	/** Show a single dog; returns its stats. */
	show(costume: DachshundCostume): KennelStats;
	/** Show all 25 dogs in a 5 x 5 grid (day 1 top-left). */
	showLineup(): KennelStats;
	celebrate(): void;
	/** Play a trick on every shown dog; returns the longest duration. */
	perform(trick: DachshundTrick): number;
	setShowBounds(show: boolean): void;
	setAutoRotate(rotate: boolean): void;
	dispose(): void;
}

const SINGLE_CAMERA = { position: new Vector3(1.25, 0.95, 1.85), target: new Vector3(0, 0.36, 0) };
const LINEUP_CAMERA = { position: new Vector3(0, 5.2, 7.6), target: new Vector3(0, 0.1, 0.25) };
const GRID_SPACING = 1.25;

/** Dev-only review stage for the dachshund models. Owns the renderer, lights and animation loop. */
export function createKennelStage(container: HTMLElement): KennelStage {
	const renderer = new WebGLRenderer({ antialias: true });
	renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
	renderer.outputColorSpace = SRGBColorSpace;
	renderer.toneMapping = ACESFilmicToneMapping;
	renderer.shadowMap.enabled = true;
	renderer.shadowMap.type = PCFSoftShadowMap;
	renderer.domElement.style.display = 'block';
	renderer.domElement.style.width = '100%';
	renderer.domElement.style.height = '100%';
	renderer.domElement.style.touchAction = 'none';
	container.appendChild(renderer.domElement);

	const scene = new Scene();
	scene.background = new Color(0x15233b);
	const camera = new PerspectiveCamera(35, 1, 0.05, 60);

	scene.add(new HemisphereLight(0xfff4e0, 0x3a2a20, 1.1));
	const key = new DirectionalLight(0xfff1d6, 2.4);
	key.position.set(2.5, 4, 3);
	key.castShadow = true;
	key.shadow.mapSize.set(2048, 2048);
	key.shadow.camera.left = -4;
	key.shadow.camera.right = 4;
	key.shadow.camera.top = 4;
	key.shadow.camera.bottom = -4;
	key.shadow.bias = -0.0005;
	scene.add(key);
	const rim = new DirectionalLight(0x9fc4ff, 0.8);
	rim.position.set(-3, 2, -2.5);
	scene.add(rim);

	const floorGeometry = new CircleGeometry(6, 48);
	const floorMaterial = new MeshStandardMaterial({ color: 0xe9eef5, roughness: 0.95 });
	const floor = new Mesh(floorGeometry, floorMaterial);
	floor.rotation.x = -Math.PI / 2;
	floor.receiveShadow = true;
	scene.add(floor);

	const turntable = new Group();
	scene.add(turntable);

	const bounds = new Box3Helper(new Box3(new Vector3(-0.5, 0, -0.5), new Vector3(0.5, 1, 0.5)), 0xffd54a);
	bounds.visible = false;
	scene.add(bounds);

	let dogs: DachshundInstance[] = [];
	let showBounds = false;
	let autoRotate = true;
	let lineup = false;

	function clearDogs(): void {
		dogs.forEach((dog) => dog.dispose());
		dogs = [];
		turntable.rotation.y = 0;
	}

	function stats(): KennelStats {
		let triangles = 0;
		let meshes = 0;
		turntable.traverse((object) => {
			if (object instanceof Mesh) {
				meshes += 1;
				const geometry = object.geometry;
				const count = geometry.index ? geometry.index.count : geometry.getAttribute('position').count;
				triangles += count / 3;
			}
		});
		return { triangles: Math.round(triangles), meshes };
	}

	function addDog(costume: DachshundCostume, x: number, z: number): void {
		const dog = createDachshund(costume);
		dog.group.position.set(x, 0, z);
		dog.group.traverse((object) => {
			if (object instanceof Mesh) object.receiveShadow = true;
		});
		turntable.add(dog.group);
		dogs.push(dog);
	}

	function frame(target: { position: Vector3; target: Vector3 }): void {
		camera.position.copy(target.position);
		camera.lookAt(target.target);
	}

	function syncBounds(): void {
		bounds.visible = showBounds && !lineup;
	}

	// ----- pointer: drag to spin, tap to celebrate -----
	let dragging = false;
	let moved = 0;
	let lastX = 0;
	const onPointerDown = (event: PointerEvent) => {
		dragging = true;
		moved = 0;
		lastX = event.clientX;
		renderer.domElement.setPointerCapture(event.pointerId);
	};
	const onPointerMove = (event: PointerEvent) => {
		if (!dragging) return;
		const dx = event.clientX - lastX;
		lastX = event.clientX;
		moved += Math.abs(dx);
		turntable.rotation.y += dx * 0.01;
	};
	const onPointerUp = (event: PointerEvent) => {
		if (!dragging) return;
		dragging = false;
		renderer.domElement.releasePointerCapture(event.pointerId);
		if (moved < 4) dogs.forEach((dog) => dog.celebrate());
	};
	renderer.domElement.addEventListener('pointerdown', onPointerDown);
	renderer.domElement.addEventListener('pointermove', onPointerMove);
	renderer.domElement.addEventListener('pointerup', onPointerUp);
	renderer.domElement.addEventListener('pointercancel', onPointerUp);

	// ----- sizing -----
	const resize = () => {
		const width = Math.max(1, container.clientWidth);
		const height = Math.max(1, container.clientHeight);
		renderer.setSize(width, height, false);
		camera.aspect = width / height;
		camera.updateProjectionMatrix();
	};
	const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(resize);
	if (observer) observer.observe(container);
	else window.addEventListener('resize', resize);
	resize();

	// ----- loop -----
	const clock = new Clock();
	let raf = 0;
	const tick = () => {
		raf = requestAnimationFrame(tick);
		const delta = clock.getDelta();
		const elapsed = clock.elapsedTime;
		if (autoRotate && !dragging && !lineup) turntable.rotation.y += delta * 0.35;
		for (let i = 0; i < dogs.length; i += 1) dogs[i]?.update(elapsed, delta);
		renderer.render(scene, camera);
	};
	raf = requestAnimationFrame(tick);

	return {
		show(costume) {
			clearDogs();
			lineup = false;
			addDog(costume, 0, 0);
			frame(SINGLE_CAMERA);
			syncBounds();
			return stats();
		},
		showLineup() {
			clearDogs();
			lineup = true;
			DACHSHUND_COSTUMES.forEach((costume, i) => {
				const col = i % 5;
				const row = Math.floor(i / 5);
				addDog(costume, (col - 2) * GRID_SPACING, (row - 2) * GRID_SPACING);
			});
			frame(LINEUP_CAMERA);
			syncBounds();
			return stats();
		},
		celebrate() {
			dogs.forEach((dog) => dog.celebrate());
		},
		perform(trick) {
			return dogs.reduce((longest, dog) => Math.max(longest, dog.perform(trick)), 0);
		},
		setShowBounds(show) {
			showBounds = show;
			syncBounds();
		},
		setAutoRotate(rotate) {
			autoRotate = rotate;
		},
		dispose() {
			cancelAnimationFrame(raf);
			clearDogs();
			observer?.disconnect();
			window.removeEventListener('resize', resize);
			renderer.domElement.removeEventListener('pointerdown', onPointerDown);
			renderer.domElement.removeEventListener('pointermove', onPointerMove);
			renderer.domElement.removeEventListener('pointerup', onPointerUp);
			renderer.domElement.removeEventListener('pointercancel', onPointerUp);
			floorGeometry.dispose();
			floorMaterial.dispose();
			bounds.dispose();
			renderer.dispose();
			renderer.domElement.remove();
		},
	};
}
