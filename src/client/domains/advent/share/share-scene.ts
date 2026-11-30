import {
	ACESFilmicToneMapping,
	Color,
	DirectionalLight,
	Fog,
	HemisphereLight,
	MathUtils,
	PerspectiveCamera,
	PointLight,
	Scene,
	SRGBColorSpace,
	Vector3,
	WebGLRenderer,
} from 'three';
import { createDachshund } from '~/client/domains/advent/three/dachshund/create-dachshund';
import { createDogManager } from '~/client/domains/advent/three/scene/dogs';
import { createDoors } from '~/client/domains/advent/three/scene/doors';
import type { DoorVisualState } from '~/client/domains/advent/three/scene/doors';
import { createEnvironment } from '~/client/domains/advent/three/scene/environment';
import { createHouse } from '~/client/domains/advent/three/scene/house';
import { STAR_Y } from '~/client/domains/advent/three/scene/layout';
import { createSnowFall } from '~/client/domains/advent/three/scene/snow';
import { createTwinkleLights } from '~/client/domains/advent/three/scene/twinkle-lights';
import type { DachshundCostume, DachshundInstance, DachshundTrick } from '~/client/domains/advent/types';

/**
 * The 3D half of the link-preview card: the snowy advent house under its star, a few doors open with pups
 * peeking out, and three costumed dachshunds sitting in the snow in front. Everything is stepped with a fixed
 * timestep up to `time`, so the same `time` always draws the same frame.
 */

export interface ShareSceneOptions {
	canvas: HTMLCanvasElement;
	/** CSS size of the canvas. */
	width: number;
	height: number;
	pixelRatio: number;
	/** Seconds of animation to simulate before drawing the frame. */
	time: number;
	/** Optional costumes for the front row, left to right (review aid). */
	cast?: readonly DachshundCostume[];
}

export interface ShareScene {
	dispose(): void;
}

const FOV = 40;
const STEP = 1 / 60;

/** Pups in open doors behind the front row (day -> costume). */
const CUBBY_PUPS: Record<number, DachshundCostume> = {
	1: 'candle-light',
	20: 'starry-scarf',
	9: 'lamb-fleece',
	11: 'lantern',
	16: 'gift-box',
	2: 'globe-lights',
};

interface FrontPup {
	costume: DachshundCostume;
	position: [number, number, number];
	/** Yaw in radians (0 faces the camera). */
	yaw: number;
	scale: number;
	/** Optional trick caught mid-way: started `lead` seconds before the frame. */
	trick?: { name: DachshundTrick; lead: number };
}

const FRONT_PUPS: FrontPup[] = [
	{ costume: 'shepherd', position: [-1.6, 0, 6.5], yaw: 0.3, scale: 2.6 },
	{ costume: 'lily-and-blue', position: [0, 0, 7.0], yaw: 0, scale: 2.6 },
	{ costume: 'wise-man', position: [1.72, 0, 6.5], yaw: -0.4, scale: 2.6 },
];

const CAMERA = {
	position: new Vector3(0, 1.05, 15),
	target: new Vector3(0, 3.45, 0),
};

export function renderShareScene(options: ShareSceneOptions): ShareScene {
	const { canvas, width, height, pixelRatio, time } = options;
	const renderer = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, alpha: false });
	renderer.outputColorSpace = SRGBColorSpace;
	renderer.toneMapping = ACESFilmicToneMapping;
	renderer.toneMappingExposure = 1.15;
	renderer.setPixelRatio(pixelRatio);
	renderer.setSize(width, height, false);

	const scene = new Scene();
	const environment = createEnvironment(scene);
	// Closer, bluer haze than the calendar's own fog: it sets the house back a step so the front-row pups pop.
	scene.fog = new Fog(new Color('#0e1738'), 9.5, 34);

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
	// A soft warm key on the front-row pups so their faces read at thumbnail size.
	const pupLight = new PointLight(new Color('#ffd9a8'), 40, 0, 2);
	pupLight.position.set(0.6, 3.2, 10);
	scene.add(pupLight);

	const house = createHouse();
	scene.add(house.group);
	const houseLights = createTwinkleLights(house.lightPositions, { size: 0.3, seed: 4 });
	scene.add(houseLights.points);

	const doors = createDoors();
	scene.add(doors.group);
	const openDays = new Set(Object.keys(CUBBY_PUPS).map(Number));
	const states: DoorVisualState[] = Array.from({ length: 25 }, (_, index) => ({
		unlocked: true,
		opened: openDays.has(index + 1),
	}));
	doors.sync(states, null, true);

	const cubbyPups = createDogManager((day) => CUBBY_PUPS[day] ?? 'candle-light');
	scene.add(cubbyPups.group);
	cubbyPups.setOpened(openDays);

	const cast = FRONT_PUPS.map((pup, index) => ({ ...pup, costume: options.cast?.[index] ?? pup.costume }));
	const front: { pup: FrontPup; dog: DachshundInstance; tricked: boolean }[] = cast.map((pup) => {
		const dog = createDachshund(pup.costume);
		dog.group.position.set(...pup.position);
		dog.group.rotation.y = pup.yaw;
		dog.group.scale.setScalar(pup.scale);
		scene.add(dog.group);
		return { pup, dog, tricked: false };
	});

	const snow = createSnowFall(700);
	scene.add(snow.points);

	const camera = new PerspectiveCamera(FOV, width / height, 0.1, 200);
	camera.position.copy(CAMERA.position);
	camera.lookAt(CAMERA.target);
	camera.updateProjectionMatrix();

	const pointScale = (height * pixelRatio) / (2 * Math.tan(MathUtils.degToRad(FOV / 2)));
	[houseLights, environment.stars, environment.treeLights, snow].forEach((user) => {
		user.setScale(pointScale);
		user.setMotion(true);
	});

	// Fixed-step simulation up to `time` so the frame is deterministic.
	const steps = Math.max(1, Math.round(time / STEP));
	for (let i = 0; i <= steps; i += 1) {
		const elapsed = i * STEP;
		environment.update(elapsed);
		house.update(elapsed, true);
		houseLights.update(elapsed);
		snow.update(elapsed);
		doors.update(elapsed, STEP, false);
		cubbyPups.update(elapsed, STEP, null, true);
		for (const entry of front) {
			const trick = entry.pup.trick;
			if (trick && !entry.tricked && elapsed >= time - trick.lead) {
				entry.tricked = true;
				entry.dog.perform(trick.name);
			}
			entry.dog.update(elapsed, STEP);
		}
	}

	renderer.render(scene, camera);

	return {
		dispose() {
			front.forEach(({ dog }) => dog.dispose());
			cubbyPups.dispose();
			renderer.dispose();
			renderer.forceContextLoss();
		},
	};
}
