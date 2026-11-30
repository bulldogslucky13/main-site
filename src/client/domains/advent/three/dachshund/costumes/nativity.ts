import { CylinderGeometry, PlaneGeometry, Vector3 } from 'three';
import type { Group, Mesh } from 'three';
import {
	globeTexture,
	knitTexture,
	signTexture,
	stripesTexture,
} from '~/client/domains/advent/three/dachshund/textures';
import {
	bell,
	cape,
	collar,
	curveThrough,
	DARK_WOOD,
	GOLD,
	GREEN,
	hay,
	headcloth,
	heartGeometry,
	hollySprig,
	leafGeometry,
	lightsAlongCurve,
	PURPLE,
	RED,
	scarf,
	snowCap,
	star,
	sweater,
	texturedMaterial,
	WARM_WHITE,
	WOOD,
} from './parts';
import type { CostumeSpec } from './types';

/** Day 17: a light for the nations. A globe wrapped in twinkling lights. */
export const globeLights: CostumeSpec = {
	pose: 'sit',
	coat: 'piebald',
	tweaks: { headYaw: 0.4, headPitch: 0.1 },
	tricks: { propsSide: 1 },
	build(ctx) {
		const { kit, rig } = ctx;
		const gold = kit.metal(GOLD);
		const stand = kit.group(rig.props, { position: [0.26, 0, 0.14] });
		kit.cylinder(gold, stand, [0, 0.01, 0], 0.07, 0.02, undefined, 16);
		kit.cylinder(gold, stand, [0, 0.04, 0], 0.012, 0.05, undefined, 8);
		const radius = 0.12;
		const center = 0.07 + radius;
		kit.mesh(kit.torusGeo(radius + 0.012, 0.005, 4, 24, Math.PI), gold, stand, {
			position: [0, center, 0],
			rotation: [0, 0.4, -Math.PI / 2 + 0.25],
		});
		const spin = kit.group(stand, { position: [0, center, 0], rotation: [0, 0, 0.25] });
		const texture = globeTexture(kit);
		const ocean = texture
			? kit.material('globe', { map: texture, color: 0xffffff, roughness: 0.6 })
			: kit.color(0x2f74c0, 0.6);
		kit.ball(ocean, spin, [0, 0, 0], radius);
		if (!texture) {
			const land = kit.color(0x4caf50, 0.7);
			const forward = new Vector3(0, 0, 1);
			for (const [lat, lon, size] of [
				[0.5, 0.3, 0.05],
				[-0.2, 0.9, 0.04],
				[0.3, 2.2, 0.06],
				[-0.4, 3.4, 0.045],
				[0.6, 4.6, 0.05],
				[0.0, 5.5, 0.035],
			] as const) {
				const n = new Vector3(Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon));
				const patch = kit.bead(
					land,
					spin,
					[n.x * radius * 0.97, n.y * radius * 0.97, n.z * radius * 0.97],
					[size, size * 0.8, 0.012],
				);
				patch.quaternion.setFromUnitVectors(forward, n);
			}
		}
		const wrap = kit.group(stand, { position: [0, center, 0] });
		const points: [number, number, number][] = [];
		const turns = 2.6;
		for (let i = 0; i <= 40; i += 1) {
			const u = i / 40;
			const lat = -1.2 + u * 2.4;
			const lon = u * turns * Math.PI * 2;
			const r = radius + 0.006;
			points.push([Math.cos(lat) * Math.sin(lon) * r, Math.sin(lat) * r, Math.cos(lat) * Math.cos(lon) * r]);
		}
		lightsAlongCurve(ctx, wrap, curveThrough(points), 16, (p) => p.clone());
		hollySprig(kit, stand, [0.04, 0.025, 0.05], [-1.3, 0.5, 0], 1.1);
		ctx.animate((s) => {
			spin.rotation.y = s.time * 0.35;
			wrap.rotation.y = Math.sin(s.time * 0.5) * 0.1;
		});
	},
};

/** Day 18: the sign. A pup with a soft blue scarf carrying a white lily. */
export const lilyAndBlue: CostumeSpec = {
	pose: 'sit',
	coat: 'cream',
	mouthBusy: true,
	tweaks: { headPitch: 0.04 },
	build(ctx) {
		const { kit, rig } = ctx;
		const blue = kit.color(0x6f9fd8, 0.85);
		const light = kit.color(0xcfe0f5, 0.85);
		scarf(ctx, { material: blue, stripe: light, fringe: light });
		const lily = kit.group(rig.head, { position: rig.mouth, rotation: [0.1, 0.2, -0.9] });
		const stem = kit.color(0x4f9a43, 0.6);
		const leafMat = kit.doubleSided('lily-leaf', { color: 0x4f9a43, roughness: 0.6 });
		kit.cylinder(stem, lily, [0, 0.07, 0], 0.005, 0.2, undefined, 6);
		kit.mesh(leafGeometry(kit), leafMat, lily, {
			position: [0, 0.05, 0],
			rotation: [0, 0, 0.7],
			scale: [0.03, 0.08, 0.05],
		});
		kit.mesh(leafGeometry(kit), leafMat, lily, {
			position: [0, 0.09, 0],
			rotation: [0, 0, -0.6],
			scale: [0.03, 0.07, 0.05],
		});
		const bloom = kit.group(lily, { position: [0, 0.17, 0] });
		const petal = kit.doubleSided('lily-petal', { color: 0xfffdf6, roughness: 0.5 });
		for (let i = 0; i < 6; i += 1) {
			const a = (i / 6) * Math.PI * 2;
			const pivot = kit.group(bloom, { rotation: [0, a, 0] });
			kit.ball(petal, pivot, [0, 0.03, 0.018], [0.014, 0.04, 0.007], [0.55, 0, 0]);
			kit.ball(petal, pivot, [0, 0.062, 0.042], [0.011, 0.016, 0.006], [1.3, 0, 0]);
		}
		const anther = kit.color(0xe39b25, 0.6);
		const filament = kit.color(0xd8e6a0, 0.6);
		for (let i = 0; i < 3; i += 1) {
			const a = (i / 3) * Math.PI * 2 + 0.5;
			const tip: [number, number, number] = [Math.sin(a) * 0.012, 0.055, Math.cos(a) * 0.012];
			kit.limb(filament, bloom, [0, 0.01, 0], tip, 0.0022, 4);
			kit.bead(anther, bloom, tip, [0.005, 0.008, 0.004]);
		}
		ctx.animate((s) => {
			lily.rotation.z = -0.9 + Math.sin(s.time * 1.5) * 0.06 - s.headRoll * 0.5;
			bloom.rotation.y = Math.sin(s.time * 0.7) * 0.3;
			bloom.rotation.x = s.excitement * Math.sin(s.time * 12) * 0.15 + s.mouthAction * Math.sin(s.time * 20) * 0.25;
		});
	},
};

/** Day 19: Immanuel, God with us. Cosy sweater with a big heart. */
export const immanuelSweater: CostumeSpec = {
	pose: 'stand',
	coat: 'dapple',
	build(ctx) {
		const { kit, rig } = ctx;
		const knit = texturedMaterial(kit, 'heart-sweater', RED, knitTexture(kit, 0xc4202b, 0xf7f0e2, 'hearts'), [4, 1]);
		const { radius } = sweater(ctx, { material: knit, cuff: kit.color(0x2e7d32, 0.85) });
		const heartMat = kit.material('big-heart', {
			color: 0xfff6ee,
			roughness: 0.6,
			emissive: 0x3a0a0a,
			emissiveIntensity: 0.2,
		});
		const hearts: Mesh[] = [];
		for (const side of [1, -1]) {
			hearts.push(
				kit.mesh(heartGeometry(kit), heartMat, rig.torso, {
					position: [side * (radius + 0.006), 0.01, rig.torsoHalfLength * 0.05],
					rotation: [0, side * (Math.PI / 2), 0],
					scale: 0.12,
				}),
			);
		}
		hollySprig(kit, rig.neck, [0.03, 0.0, rig.neckRadius + 0.02], [0.2, 0.3, 0], 1);
		ctx.animate((s) => {
			const beat = Math.max(0, Math.sin(s.time * 3.2)) ** 6 * 0.12;
			const scale = 0.12 * (1 + beat + s.excitement * 0.2);
			for (let i = 0; i < hearts.length; i += 1) {
				const h = hearts[i];
				if (h) h.scale.setScalar(scale);
			}
		});
	},
};

/** Day 20: born in Bethlehem. A traveller's pack and a signpost. */
export const bethlehemTraveler: CostumeSpec = {
	pose: 'stand',
	coat: 'chocolateTan',
	tweaks: { headYaw: -0.3 },
	tricks: { propsSide: -1 },
	build(ctx) {
		const { kit, rig } = ctx;
		const leather = kit.color(0x8a5530, 0.8);
		const strap = kit.color(0x5a3418, 0.8);
		const r = rig.bodyRadius;
		const pack = kit.group(rig.torso, { position: [0, 0, rig.torsoHalfLength * 0.05] });
		kit.mesh(kit.torusGeo(r * 1.04, 0.012, 5, 22), strap, pack, { scale: [1, 1, 1.6] });
		for (const side of [1, -1]) {
			kit.ball(leather, pack, [side * (r + 0.025), -0.02, 0], [0.035, 0.06, 0.07]);
			kit.ball(strap, pack, [side * (r + 0.055), -0.005, 0.0], [0.008, 0.022, 0.026]);
			kit.bead(kit.metal(GOLD), pack, [side * (r + 0.062), -0.005, 0], 0.007);
		}
		const roll = texturedMaterial(
			kit,
			'bedroll',
			RED,
			stripesTexture(kit, [0xc4202b, 0xf3e6c8, 0x2e7d32, 0xf3e6c8], 8, true),
			[1, 1],
		);
		kit.cylinder(roll, pack, [0, r + 0.03, -0.01], 0.034, 0.19, [0, 0, Math.PI / 2], 14);
		kit.mesh(kit.torusGeo(0.036, 0.005, 4, 14), strap, pack, {
			position: [0.05, r + 0.03, -0.01],
			rotation: [0, Math.PI / 2, 0],
		});
		kit.mesh(kit.torusGeo(0.036, 0.005, 4, 14), strap, pack, {
			position: [-0.05, r + 0.03, -0.01],
			rotation: [0, Math.PI / 2, 0],
		});
		// signpost
		const post = kit.group(rig.props, { position: [-0.3, 0, 0.05] });
		const wood = kit.color(WOOD, 0.85);
		kit.cylinder(kit.color(DARK_WOOD, 0.9), post, [0, 0.26, 0], 0.016, 0.52, undefined, 8);
		const board = kit.group(post, { position: [0.09, 0.42, 0.0], rotation: [0, -0.25, 0] });
		kit.box(wood, board, [0, 0, 0], [0.2, 0.06, 0.014]);
		kit.mesh(
			kit.geometry('arrow-tip', () => new CylinderGeometry(1, 1, 1, 3)),
			wood,
			board,
			{
				position: [0.115, 0, 0],
				rotation: [Math.PI / 2, 0, -Math.PI / 2],
				scale: [0.04, 0.014, 0.04],
			},
		);
		const text = signTexture(kit, 'Bethlehem', 0xc9945c, 0x3a1f0d);
		if (text) {
			const label = kit.material('sign-label', { map: text, color: 0xffffff, roughness: 0.8 });
			const plane = kit.geometry('sign-plane', () => new PlaneGeometry(1, 1));
			kit.mesh(plane, label, board, { position: [0, 0, 0.0075], scale: [0.19, 0.05, 1] });
			kit.mesh(plane, label, board, { position: [0, 0, -0.0075], rotation: [0, Math.PI, 0], scale: [0.19, 0.05, 1] });
		}
		const lower = kit.group(post, { position: [-0.06, 0.3, 0.0], rotation: [0, 0.4, 0] });
		kit.box(wood, lower, [0, 0, 0], [0.14, 0.045, 0.012]);
		snowCap(kit, post, [0, 0.525, 0], [0.024, 0.012, 0.024]);
		const starMat = kit.glow('sign-star', 0xffd34d, 0.8);
		const topStar = star(kit, post, starMat, [0, 0.57, 0], 0.03);
		ctx.animate((s) => {
			pack.rotation.z = Math.sin(s.time * 2) * 0.02 + s.excitement * Math.sin(s.time * 18) * 0.06;
			topStar.rotation.y = s.time * 0.8;
		});
	},
};

/** Day 21: the fullness of time. A golden hourglass. */
export const hourglass: CostumeSpec = {
	pose: 'sit',
	coat: 'red',
	tweaks: { headYaw: 0.35, headPitch: 0.15 },
	tricks: { propsSide: 1 },
	build(ctx) {
		const { kit, rig } = ctx;
		collar(ctx, kit.color(GREEN, 0.5), 0.012);
		bell(ctx, rig.neck, [0, -0.012, rig.neckRadius + 0.02], 0.85);
		const gold = kit.metal(GOLD, 0.25);
		const glassMat = kit.material('hourglass-glass', {
			color: 0xdff3ff,
			transparent: true,
			opacity: 0.3,
			roughness: 0.05,
			depthWrite: false,
		});
		const sand = kit.color(0xe8c47a, 0.9);
		const glass = kit.group(rig.props, { position: [0.26, 0, 0.12] });
		const height = 0.3;
		kit.cylinder(gold, glass, [0, 0.012, 0], 0.075, 0.024, undefined, 16);
		kit.cylinder(gold, glass, [0, height - 0.012, 0], 0.075, 0.024, undefined, 16);
		for (let i = 0; i < 3; i += 1) {
			const a = (i / 3) * Math.PI * 2;
			kit.cylinder(
				gold,
				glass,
				[Math.sin(a) * 0.062, height / 2, Math.cos(a) * 0.062],
				0.008,
				height - 0.02,
				undefined,
				6,
			);
			kit.bead(gold, glass, [Math.sin(a) * 0.062, height / 2, Math.cos(a) * 0.062], 0.012);
		}
		const mid = height / 2;
		const topBulb = kit.ball(glassMat, glass, [0, mid + 0.058, 0], [0.05, 0.065, 0.05]);
		const bottomBulb = kit.ball(glassMat, glass, [0, mid - 0.058, 0], [0.05, 0.065, 0.05]);
		topBulb.renderOrder = 2;
		bottomBulb.renderOrder = 2;
		const topSand = kit.group(glass, { position: [0, mid + 0.008, 0] });
		kit.cone(sand, topSand, [0, 0.04, 0], 0.042, 0.08, [Math.PI, 0, 0], 12);
		const bottomSand = kit.group(glass, { position: [0, mid - 0.112, 0] });
		kit.cone(sand, bottomSand, [0, 0.03, 0], 0.044, 0.06, undefined, 12);
		const stream = kit.cylinder(sand, glass, [0, mid - 0.045, 0], 0.0025, 0.09, undefined, 4);
		hollySprig(kit, glass, [0.03, height + 0.004, 0.03], [-1.4, 0.4, 0], 1);
		ctx.animate((s) => {
			const u = (s.time / 12) % 1;
			const top = Math.max(0.05, 1 - u);
			topSand.scale.set(Math.sqrt(top), top, Math.sqrt(top));
			const bottom = Math.max(0.12, u);
			bottomSand.scale.set(Math.sqrt(bottom), bottom, Math.sqrt(bottom));
			stream.visible = u < 0.97;
			glass.rotation.y = Math.sin(s.time * 0.4) * 0.15 + s.excitement * 0.6;
		});
	},
};

/** Day 22: the sign of the manger. Curled up asleep beside a manger of hay. */
export const manger: CostumeSpec = {
	pose: 'curl',
	coat: 'piebald',
	sleepy: true,
	build(ctx) {
		const { kit, rig } = ctx;
		rig.dog.position.x = -0.16;
		const crib = kit.group(rig.props, { position: [0.25, 0, 0.0] });
		const wood = kit.color(WOOD, 0.85);
		const dark = kit.color(DARK_WOOD, 0.9);
		const length = 0.36;
		const width = 0.24;
		const top = 0.25;
		// crossed legs at each end
		for (const z of [length / 2 - 0.02, -length / 2 + 0.02]) {
			kit.box(dark, crib, [0, top / 2 - 0.02, z], [0.022, top + 0.02, 0.022], [0, 0, 0.42]);
			kit.box(dark, crib, [0, top / 2 - 0.02, z], [0.022, top + 0.02, 0.022], [0, 0, -0.42]);
		}
		// slanted trough sides
		for (const side of [1, -1]) {
			kit.box(wood, crib, [side * width * 0.36, top - 0.03, 0], [0.016, 0.1, length], [0, 0, side * 0.45]);
		}
		kit.box(wood, crib, [0, top - 0.06, 0], [width * 0.45, 0.016, length]);
		for (const z of [length / 2, -length / 2]) kit.box(wood, crib, [0, top - 0.035, z], [width * 0.8, 0.07, 0.016]);
		hay(ctx, crib, [0, top - 0.01, 0], [width * 0.4, 0.05, length * 0.48], 26);
		// a little hay spilled near the pup
		hay(ctx, rig.props, [0.02, 0.005, 0.1], [0.08, 0.012, 0.06], 8);
		const blanket = kit.color(0x8fb3dd, 0.95);
		kit.box(blanket, crib, [width * 0.44, top - 0.06, 0.04], [0.008, 0.12, 0.14], [0, 0, 0.45]);
	},
};

/** Day 23: the shepherds believe. Headcloth and crook. */
export const shepherd: CostumeSpec = {
	pose: 'stand',
	coat: 'blackTan',
	build(ctx) {
		const { kit, rig } = ctx;
		const cloth = texturedMaterial(
			kit,
			'headcloth',
			0xe9dcc0,
			stripesTexture(kit, [0xefe3c8, 0xefe3c8, 0x9c6b3e, 0xefe3c8], 8, true),
			[3, 1],
		);
		headcloth(ctx, cloth, kit.color(0x7a3b22, 0.8));
		// planted on the floor: follows the dog round but stays down when it hops or rears up
		const crook = kit.group(rig.ground, { position: [0.17, 0, 0.12], rotation: [0.05, 0, -0.12] });
		const wood = kit.color(0x9a6a3c, 0.75);
		const staff = 0.56;
		kit.cylinder(wood, crook, [0, staff / 2, 0], 0.011, staff, undefined, 8);
		kit.mesh(kit.torusGeo(0.05, 0.011, 6, 16, Math.PI * 1.15), wood, crook, {
			position: [-0.05, staff, 0],
			rotation: [0, 0, -0.08],
		});
		const ribbon = kit.color(RED, 0.45);
		kit.mesh(kit.torusGeo(0.014, 0.005, 4, 10), ribbon, crook, {
			position: [0, staff - 0.04, 0],
			rotation: [Math.PI / 2, 0, 0],
		});
		const tie = bowTail(ctx, crook, staff - 0.05);
		ctx.animate((s) => {
			crook.rotation.z = -0.12 + Math.sin(s.time * 1.2) * 0.02;
			tie.rotation.z = Math.sin(s.time * 2.3) * 0.15;
		});
	},
};

function bowTail(ctx: Parameters<CostumeSpec['build']>[0], parent: Group, y: number): Group {
	const { kit } = ctx;
	const ribbon = kit.color(RED, 0.45);
	const tail = kit.group(parent, { position: [0.012, y, 0] });
	kit.box(ribbon, tail, [0.004, -0.03, 0], [0.012, 0.06, 0.004], [0, 0, 0.1]);
	kit.box(ribbon, tail, [0.012, -0.026, 0.004], [0.012, 0.05, 0.004], [0, 0, 0.35]);
	return tail;
}

/** Day 24: the star and the Magi. Turban, gift and a guiding star. */
export const wiseMan: CostumeSpec = {
	pose: 'sit',
	coat: 'chocolate',
	tweaks: { headPitch: -0.3 },
	build(ctx) {
		const { kit, rig } = ctx;
		const hr = rig.headRadius;
		const silk = kit.color(0x2f6fa8, 0.6);
		const silkLight = kit.color(WARM_WHITE, 0.6);
		const gold = kit.metal(GOLD, 0.25);
		const turban = kit.group(rig.head, { position: [0, hr * 0.7, -0.01] });
		kit.mesh(kit.torusGeo(hr * 0.85, 0.028, 8, 20), silk, turban, { rotation: [Math.PI / 2, 0, 0] });
		kit.mesh(kit.torusGeo(hr * 0.75, 0.026, 8, 20), silkLight, turban, {
			position: [0, 0.03, 0],
			rotation: [Math.PI / 2 + 0.1, 0, 0.1],
		});
		kit.mesh(kit.torusGeo(hr * 0.58, 0.024, 8, 18), silk, turban, {
			position: [0, 0.056, 0],
			rotation: [Math.PI / 2 - 0.1, 0, -0.1],
		});
		kit.ball(silkLight, turban, [0, 0.05, 0], [hr * 0.7, 0.05, hr * 0.7]);
		const ruby = kit.material('turban-ruby', {
			color: 0xd8143a,
			emissive: 0x6a0010,
			emissiveIntensity: 0.6,
			roughness: 0.15,
		});
		kit.mesh(kit.torusGeo(0.016, 0.004, 4, 12), gold, turban, { position: [0, 0.02, hr * 0.85 + 0.02] });
		kit.bead(ruby, turban, [0, 0.02, hr * 0.85 + 0.024], 0.013);
		const plume = kit.color(0xf7f3ea, 0.7);
		kit.ball(plume, turban, [0, 0.075, hr * 0.78], [0.012, 0.05, 0.016], [-0.35, 0, 0]);
		cape(ctx, kit.doubleSided('magi-robe', { color: PURPLE, roughness: 0.75 }), gold);
		// gift chest in front of the paws
		const gift = kit.group(rig.ground, { position: [0, 0, 0.27] });
		kit.box(gold, gift, [0, 0.04, 0], [0.11, 0.07, 0.08]);
		kit.mesh(
			kit.geometry('chest-lid', () => new CylinderGeometry(1, 1, 1, 12, 1, false, 0, Math.PI)),
			gold,
			gift,
			{
				position: [0, 0.075, 0],
				rotation: [0, 0, Math.PI / 2],
				scale: [0.04, 0.11, 0.04],
			},
		);
		kit.bead(ruby, gift, [0, 0.06, 0.042], 0.012);
		kit.box(kit.color(RED, 0.5), gift, [0, 0.04, 0], [0.02, 0.072, 0.082]);
		// the star
		const starMat = kit.material('magi-star', {
			color: 0xffe07a,
			emissive: 0xffc533,
			emissiveIntensity: 1.1,
			roughness: 0.3,
		});
		const guide = kit.group(rig.props, { position: [-0.06, 0.84, 0.16] });
		const big = star(kit, guide, starMat, [0, 0, 0], 0.06);
		for (let i = 0; i < 4; i += 1) {
			const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
			kit.cone(
				starMat,
				guide,
				[Math.cos(a) * 0.06, Math.sin(a) * 0.06, -0.006],
				0.005,
				0.035,
				[0, 0, a - Math.PI / 2],
				4,
			);
		}
		ctx.animate((s) => {
			// the star rises with the pup when it hops or stretches, so the turban never bumps it
			guide.position.y =
				0.84 + Math.sin(s.time * 1.1) * 0.012 + s.hop * 1.2 + Math.max(0, s.stretch) + s.excitement * 0.03;
			big.rotation.y = Math.sin(s.time * 0.9) * 0.4;
			starMat.emissiveIntensity = 1 + Math.sin(s.time * 2.6) * 0.2 + s.excitement * 0.8;
		});
	},
};

/** Day 25: he is coming again. Gold halo and a herald's trumpet. */
export const trumpetHerald: CostumeSpec = {
	pose: 'beg',
	coat: 'red',
	mouthBusy: true,
	tweaks: { headPitch: -0.18 },
	build(ctx) {
		const { kit, rig } = ctx;
		const hr = rig.headRadius;
		const haloMat = kit.material('halo', {
			color: 0xffd34d,
			emissive: 0xffb400,
			emissiveIntensity: 0.9,
			metalness: 0.5,
			roughness: 0.25,
		});
		const halo = kit.group(rig.head, { position: [0, hr + 0.06, -0.02], rotation: [Math.PI / 2 - 0.25, 0, 0] });
		kit.mesh(kit.torusGeo(0.065, 0.011, 8, 28), haloMat, halo);
		const brass = kit.metal(0xe8b93a, 0.2);
		const horn = kit.group(rig.head, { position: rig.mouth, rotation: [-0.35, 0, 0] });
		kit.cylinder(brass, horn, [0, 0, 0.005], 0.007, 0.014, [Math.PI / 2, 0, 0], 8);
		kit.cylinder(brass, horn, [0, 0, 0.1], 0.008, 0.19, [Math.PI / 2, 0, 0], 8);
		const bellGeo = kit.geometry('trumpet-bell', () => new CylinderGeometry(0.048, 0.008, 0.08, 16, 1, true));
		// the bell flares on each toot (its "bark")
		const flare = kit.group(horn, { position: [0, 0, 0.19] });
		kit.mesh(bellGeo, kit.doubleSided('trumpet-brass', { color: 0xe8b93a, metalness: 0.65, roughness: 0.2 }), flare, {
			position: [0, 0, 0.04],
			rotation: [Math.PI / 2, 0, 0],
		});
		kit.mesh(kit.torusGeo(0.048, 0.004, 4, 18), brass, flare, { position: [0, 0, 0.08] });
		kit.bead(brass, horn, [0, 0.012, 0.08], [0.008, 0.012, 0.008]);
		kit.bead(brass, horn, [0, 0.012, 0.1], [0.008, 0.012, 0.008]);
		// banner hanging from the trumpet
		const banner = kit.group(horn, { position: [0, -0.008, 0.14] });
		const red = kit.doubleSided('banner', { color: RED, roughness: 0.6 });
		kit.box(red, banner, [0, -0.04, 0], [0.004, 0.08, 0.09]);
		kit.box(kit.metal(GOLD), banner, [0, -0.082, 0], [0.006, 0.008, 0.092]);
		star(kit, banner, kit.metal(GOLD), [0.004, -0.04, 0], 0.018, [0, Math.PI / 2, 0]);
		ctx.animate((s) => {
			halo.position.y = hr + 0.06 + Math.sin(s.time * 1.6) * 0.008;
			haloMat.emissiveIntensity = 0.8 + Math.sin(s.time * 2.2) * 0.15 + s.excitement * 0.7;
			horn.rotation.x = -0.35 + Math.sin(s.time * 1.3) * 0.04 - s.excitement * 0.15 - s.mouthAction * 0.2;
			const toot = 1 + s.mouthAction * 0.3;
			flare.scale.set(toot, toot, 1 + s.mouthAction * 0.12);
			banner.rotation.x = Math.sin(s.time * 2.4) * 0.12;
		});
	},
};
