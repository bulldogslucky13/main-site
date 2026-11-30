import {
	Color,
	ConeGeometry,
	CylinderGeometry,
	Fog,
	Group,
	InstancedMesh,
	Matrix4,
	Mesh,
	MeshStandardMaterial,
	PlaneGeometry,
	Quaternion,
	Scene,
	SphereGeometry,
	Sprite,
	SpriteMaterial,
	Vector3,
} from 'three';
import { HOUSE_W } from '~/client/domains/advent/three/scene/layout';
import { createMoonTexture, createSkyTexture, seeded } from '~/client/domains/advent/three/scene/textures';
import { createTwinkleLights, TwinkleLights } from '~/client/domains/advent/three/scene/twinkle-lights';

export interface Environment {
	group: Group;
	stars: TwinkleLights;
	treeLights: TwinkleLights;
	update(elapsed: number): void;
}

/** x, z, scale */
const TREES: readonly (readonly [number, number, number])[] = [
	[-HOUSE_W / 2 - 1.5, -1.4, 1.35],
	[HOUSE_W / 2 + 1.6, -1.9, 1.55],
	[-HOUSE_W / 2 - 3.9, -4.4, 1.9],
	[HOUSE_W / 2 + 4.4, -5.2, 2.1],
	[-HOUSE_W / 2 - 1.9, 1.6, 0.62],
	[HOUSE_W / 2 + 2.1, 1.9, 0.72],
	[-HOUSE_W / 2 - 7.5, -9, 2.6],
	[HOUSE_W / 2 + 8.5, -10, 2.8],
	[-1.8, -10, 2.4],
	[3.2, -13, 2.9],
];

const TIERS = 3;

function tierSpec(scale: number, tier: number) {
	const base = scale * (0.42 + tier * 0.72);
	const radius = scale * (1.12 - tier * 0.3);
	const height = scale * (1.45 - tier * 0.22);
	return { base, radius, height };
}

export function createEnvironment(scene: Scene): Environment {
	const group = new Group();
	group.name = 'environment';
	const rand = seeded(3);

	scene.background = createSkyTexture();
	scene.fog = new Fog(new Color('#1a2456'), 30, 85);

	// Snowy ground.
	const groundGeometry = new PlaneGeometry(160, 160, 40, 40);
	const groundPositions = groundGeometry.attributes.position;
	if (groundPositions) {
		for (let i = 0; i < groundPositions.count; i += 1) {
			const x = groundPositions.getX(i);
			const y = groundPositions.getY(i);
			const distance = Math.hypot(x, y);
			// Keep the area around the house flat; gentle drifts farther out.
			const bump = distance < 6 ? 0 : (Math.sin(x * 0.35) * Math.cos(y * 0.28) + Math.sin(x * 0.11 + y * 0.07)) * 0.35;
			groundPositions.setZ(i, bump);
		}
		groundGeometry.computeVertexNormals();
	}
	const snowMaterial = new MeshStandardMaterial({ color: '#e9f0ff', roughness: 0.95, emissive: '#1c2a55', emissiveIntensity: 0.35 });
	const ground = new Mesh(groundGeometry, snowMaterial);
	ground.rotation.x = -Math.PI / 2;
	group.add(ground);

	// Distant hills.
	const hillGeometry = new SphereGeometry(1, 24, 12);
	const hillMaterial = new MeshStandardMaterial({ color: '#c9d6f2', roughness: 1, emissive: '#18224a', emissiveIntensity: 0.5 });
	for (const [x, z, sx, sy] of [
		[-18, -34, 26, 6],
		[16, -38, 30, 8],
		[0, -46, 34, 10],
	] as const) {
		const hill = new Mesh(hillGeometry, hillMaterial);
		hill.position.set(x, -1.5, z);
		hill.scale.set(sx, sy, 10);
		group.add(hill);
	}

	// Snow drifts hugging the house.
	const driftGeometry = new SphereGeometry(1, 20, 10);
	for (const [x, z, sx, sy, sz] of [
		[-HOUSE_W / 2 - 0.2, 0.2, 1.1, 0.42, 0.9],
		[HOUSE_W / 2 + 0.25, 0.1, 1.2, 0.5, 1.0],
		[-1.3, 0.75, 1.4, 0.2, 0.55],
		[1.6, 0.7, 1.3, 0.18, 0.5],
		[-HOUSE_W / 2 - 2.2, 1.6, 1.6, 0.4, 1.0],
		[HOUSE_W / 2 + 2.6, 1.2, 1.8, 0.45, 1.1],
	] as const) {
		const drift = new Mesh(driftGeometry, snowMaterial);
		drift.position.set(x, 0, z);
		drift.scale.set(sx, sy, sz);
		group.add(drift);
	}

	// Evergreen trees: one instanced mesh for all tiers, one for snow caps, one for trunks.
	const tierGeometry = new ConeGeometry(1, 1, 10, 1);
	tierGeometry.translate(0, 0.5, 0);
	const snowCapGeometry = new ConeGeometry(1, 1, 10, 1);
	snowCapGeometry.translate(0, 0.5, 0);
	const trunkGeometry = new CylinderGeometry(0.12, 0.16, 1, 8);
	trunkGeometry.translate(0, 0.5, 0);
	const tierMaterial = new MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, flatShading: true });
	const tiers = new InstancedMesh(tierGeometry, tierMaterial, TREES.length * TIERS);
	const caps = new InstancedMesh(snowCapGeometry, snowMaterial, TREES.length * TIERS);
	const trunks = new InstancedMesh(
		trunkGeometry,
		new MeshStandardMaterial({ color: '#4a2d1c', roughness: 1 }),
		TREES.length,
	);
	const matrix = new Matrix4();
	const quaternion = new Quaternion();
	const scaleVector = new Vector3();
	const positionVector = new Vector3();
	const greens = ['#1c5a3a', '#17492f', '#22663f', '#195238'].map((hex) => new Color(hex));
	const treeLightPositions: Vector3[] = [];
	TREES.forEach(([x, z, scale], treeIndex) => {
		const rotation = rand() * Math.PI;
		quaternion.setFromAxisAngle(new Vector3(0, 1, 0), rotation);
		matrix.compose(positionVector.set(x, 0, z), quaternion, scaleVector.set(scale, scale * 0.6, scale));
		trunks.setMatrixAt(treeIndex, matrix);
		for (let tier = 0; tier < TIERS; tier += 1) {
			const index = treeIndex * TIERS + tier;
			const { base, radius, height } = tierSpec(scale, tier);
			matrix.compose(positionVector.set(x, base, z), quaternion, scaleVector.set(radius, height, radius));
			tiers.setMatrixAt(index, matrix);
			tiers.setColorAt(index, greens[(treeIndex + tier) % greens.length] ?? new Color('#1c5a3a'));
			matrix.compose(
				positionVector.set(x, base + height * 0.56, z),
				quaternion,
				scaleVector.set(radius * 0.47, height * 0.46, radius * 0.47),
			);
			caps.setMatrixAt(index, matrix);
		}
		// A little spiral of lights on the nearer trees, sitting just outside the cone surfaces.
		if (Math.abs(z) < 6) {
			const top = tierSpec(scale, TIERS - 1);
			const treeTop = top.base + top.height * 0.8;
			const bottom = tierSpec(scale, 0).base + scale * 0.1;
			const count = Math.round(18 * scale);
			for (let i = 0; i < count; i += 1) {
				const u = i / count;
				const y = bottom + u * (treeTop - bottom);
				let radius = 0;
				for (let tier = 0; tier < TIERS; tier += 1) {
					const spec = tierSpec(scale, tier);
					const t = (y - spec.base) / spec.height;
					if (t >= 0 && t <= 1) {
						radius = Math.max(radius, spec.radius * (1 - t));
					}
				}
				const angle = u * Math.PI * 9 + treeIndex;
				const r = radius + 0.06;
				treeLightPositions.push(new Vector3(x + Math.cos(angle) * r, y, z + Math.sin(angle) * r));
			}
		}
	});
	tiers.instanceMatrix.needsUpdate = true;
	if (tiers.instanceColor) {
		tiers.instanceColor.needsUpdate = true;
	}
	caps.instanceMatrix.needsUpdate = true;
	trunks.instanceMatrix.needsUpdate = true;
	group.add(tiers, caps, trunks);

	const treeLights = createTwinkleLights(treeLightPositions, { size: 0.34, seed: 9 });
	group.add(treeLights.points);

	// Twinkling stars on a far shell.
	const starPositions: Vector3[] = [];
	for (let i = 0; i < 260; i += 1) {
		const x = (rand() - 0.5) * 150;
		const y = 6 + Math.pow(rand(), 0.7) * 60;
		const z = -55 - rand() * 20;
		starPositions.push(new Vector3(x, y, z));
	}
	const stars = createTwinkleLights(starPositions, {
		size: 0.3,
		colors: ['#ffffff', '#dfe8ff', '#fff2cf', '#cfe0ff'],
		seed: 21,
		scaleJitter: 0.9,
	});
	group.add(stars.points);

	const moon = new Sprite(
		new SpriteMaterial({ map: createMoonTexture(), transparent: true, depthWrite: false, fog: false }),
	);
	moon.position.set(-11, 19, -50);
	moon.scale.set(9, 9, 1);
	group.add(moon);

	scene.add(group);

	return {
		group,
		stars,
		treeLights,
		update(elapsed) {
			stars.update(elapsed * 0.6);
			treeLights.update(elapsed);
		},
	};
}
