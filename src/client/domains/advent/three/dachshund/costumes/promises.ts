import { Vector3 } from 'three';
import type { Group, Mesh } from 'three';
import { starsTexture } from '~/client/domains/advent/three/dachshund/textures';
import {
	bow,
	cape,
	curveThrough,
	DARK_WOOD,
	DEEP_RED,
	flame,
	GOLD,
	GREEN,
	hollySprig,
	RED,
	scarf,
	snowCap,
	star,
	taperedTube,
	texturedMaterial,
	wings,
} from './parts';
import type { CostumeSpec } from './types';

/** Day 1: the Word, light in the darkness. Sitting up holding a glowing candle. */
export const candleLight: CostumeSpec = {
	pose: 'beg',
	coat: 'red',
	tweaks: { headPitch: 0.28 },
	// the paws hold the candle and the flame sits just under the chin
	tricks: { pawsBusy: true, noseUpOnly: true },
	build(ctx) {
		const { kit, rig } = ctx;
		const holder = kit.group(rig.dog, { position: [0, 0.3, 0.13] }, 'held-candle');
		const gold = kit.metal(GOLD);
		kit.cylinder(gold, holder, [0, 0, 0], 0.05, 0.012, undefined, 18);
		kit.mesh(kit.torusGeo(0.05, 0.007, 5, 18), gold, holder, { rotation: [Math.PI / 2, 0, 0] });
		const wax = kit.color(0xfbf4e4, 0.5);
		kit.cylinder(wax, holder, [0, 0.055, 0], 0.024, 0.1, undefined, 14);
		kit.ball(wax, holder, [0.012, 0.098, 0.016], [0.008, 0.014, 0.008]);
		kit.cylinder(kit.color(0x2a2018), holder, [0, 0.11, 0], 0.002, 0.012, undefined, 4);
		const fire = flame(ctx, holder, [0, 0.112, 0], 1.15);
		for (let i = 0; i < 3; i += 1) {
			const a = (i / 3) * Math.PI * 2 + 0.4;
			hollySprig(kit, holder, [Math.sin(a) * 0.045, 0.012, Math.cos(a) * 0.045], [-1.2, a, 0], 0.8);
		}
		ctx.animate((s) => {
			holder.rotation.z = Math.sin(s.time * 1.4) * 0.03;
			// the flame stays upright while the body leans, and trails a little when turning
			fire.rotation.x = -s.bodyPitch;
			fire.rotation.z += -s.bodyRoll - holder.rotation.z + Math.max(-0.4, Math.min(0.4, s.spinRate * 0.04));
		});
	},
};

/** Day 2: the gift. Sitting in an open present. */
export const giftBox: CostumeSpec = {
	pose: 'sit',
	coat: 'cream',
	tweaks: { tailElevation: 1.15 },
	// tricks stay inside the box: hops and peekaboo instead of turns and leans
	tricks: { confined: true },
	build(ctx) {
		const { kit, rig } = ctx;
		// paws resting on (not in) the box floor, so tricks that tilt them do not dip through it
		rig.dog.position.y = 0.026;
		const box = kit.group(rig.props, { position: [0, 0, -0.02] });
		const paper = kit.color(RED, 0.55);
		const ribbon = kit.metal(GOLD, 0.3);
		const w = 0.42;
		const d = 0.5;
		const h = 0.24;
		const t = 0.02;
		kit.box(paper, box, [0, t / 2, 0], [w, t, d]);
		kit.box(paper, box, [0, h / 2, d / 2], [w, h, t]);
		kit.box(paper, box, [0, h / 2, -d / 2], [w, h, t]);
		kit.box(paper, box, [w / 2, h / 2, 0], [t, h, d]);
		kit.box(paper, box, [-w / 2, h / 2, 0], [t, h, d]);
		// ribbon bands on each wall and along the rim
		kit.box(ribbon, box, [0, h / 2, d / 2 + 0.012], [0.05, h, 0.006]);
		kit.box(ribbon, box, [0, h / 2, -d / 2 - 0.012], [0.05, h, 0.006]);
		kit.box(ribbon, box, [w / 2 + 0.012, h / 2, 0], [0.006, h, 0.05]);
		kit.box(ribbon, box, [-w / 2 - 0.012, h / 2, 0], [0.006, h, 0.05]);
		const front = bow(kit, box, ribbon, [0, h * 0.62, d / 2 + 0.02], 1.7);
		// tissue paper poking out of the corners
		const tissue = kit.color(0x3fa65a, 0.6);
		for (const [x, z] of [
			[1, 1],
			[-1, 1],
			[1, -1],
			[-1, -1],
		] as const) {
			kit.cone(tissue, box, [x * (w / 2 - 0.03), h + 0.02, z * (d / 2 - 0.03)], 0.045, 0.07, [x * 0.3, 0, -z * 0.2], 3);
		}
		// lid leaning on the back
		const lid = kit.group(box, { position: [0, 0, -d / 2 - 0.05], rotation: [-0.28, 0, 0] });
		kit.box(paper, lid, [0, (d + 0.04) / 2, 0], [w + 0.04, d + 0.04, 0.045]);
		kit.box(ribbon, lid, [0, (d + 0.04) / 2, -0.026], [0.05, d + 0.04, 0.006]);
		ctx.animate((s) => {
			const wobble = Math.sin(s.time * 3) * 0.04 + s.excitement * Math.sin(s.time * 20) * 0.15;
			front.rotation.z = wobble;
		});
	},
};

/** Day 3: all Scripture is a wrapped gift. A scroll tied with a big red bow. */
export const scrollAndBow: CostumeSpec = {
	pose: 'sit',
	coat: 'chocolateTan',
	tweaks: { headPitch: 0.18 },
	build(ctx) {
		const { kit, rig } = ctx;
		// on the floor at the paws: it follows the dog round but stays down when it hops
		const scroll = kit.group(rig.ground, { position: [0, 0.048, 0.25] });
		const parchment = kit.color(0xf2e2bb, 0.85);
		const wood = kit.color(DARK_WOOD, 0.6);
		const gold = kit.metal(GOLD);
		const ribbon = kit.color(RED, 0.4);
		kit.cylinder(parchment, scroll, [0, 0, 0], 0.042, 0.28, [0, 0, Math.PI / 2], 18);
		kit.cylinder(parchment, scroll, [0, -0.004, 0.012], 0.04, 0.27, [0, 0, Math.PI / 2], 18);
		kit.cylinder(wood, scroll, [0, 0, 0], 0.012, 0.36, [0, 0, Math.PI / 2], 8);
		kit.bead(gold, scroll, [0.185, 0, 0], 0.018);
		kit.bead(gold, scroll, [-0.185, 0, 0], 0.018);
		kit.mesh(kit.torusGeo(0.045, 0.009, 6, 18), ribbon, scroll, { rotation: [0, Math.PI / 2, 0] });
		const big = bow(kit, scroll, ribbon, [0, 0.05, 0.005], 1.35, [-0.25, 0, 0]);
		const small = bow(kit, rig.head, ribbon, [rig.headRadius * 0.55, rig.headRadius * 0.8, 0], 0.7, [0, 0.4, -0.5]);
		ctx.animate((s) => {
			big.rotation.z = Math.sin(s.time * 2.6) * 0.05 + s.excitement * Math.sin(s.time * 19) * 0.18;
			small.rotation.y = 0.4 + Math.sin(s.time * 2.1) * 0.08;
		});
	},
};

/** Day 4: promise to Abraham. Starry scarf, gazing up at the stars. */
export const starryScarf: CostumeSpec = {
	pose: 'sit',
	coat: 'blackTan',
	tweaks: { headPitch: -0.42 },
	build(ctx) {
		const { kit, rig } = ctx;
		const navy = 0x1f2f6b;
		const goldGlow = kit.material('star-gold', {
			color: 0xffd65a,
			emissive: 0xffc22e,
			emissiveIntensity: 0.6,
			metalness: 0.4,
			roughness: 0.35,
		});
		const fabric = texturedMaterial(kit, 'scarf-stars', navy, starsTexture(kit, navy, 0xffd65a), [3, 1]);
		const tailFabric = texturedMaterial(kit, 'scarf-stars-tail', navy, starsTexture(kit, navy, 0xffd65a), [1, 1.5]);
		scarf(ctx, {
			material: fabric,
			tailMaterial: tailFabric,
			fringe: kit.metal(GOLD),
			decorateTail: (tail) => {
				star(kit, tail, goldGlow, [0, 0.01, 0.012], 0.017);
			},
		});
		const sky: [number, number, number, number][] = [
			[-0.26, 0.74, 0.12, 0.034],
			[-0.12, 0.83, 0.16, 0.026],
			[0.04, 0.86, 0.14, 0.042],
			[0.2, 0.8, 0.1, 0.028],
			[0.3, 0.68, 0.04, 0.034],
		];
		const stars: Mesh[] = sky.map(([x, y, z, size]) => star(kit, rig.props, goldGlow, [x, y, z], size));
		ctx.animate((s) => {
			for (let i = 0; i < stars.length; i += 1) {
				const st = stars[i];
				const base = sky[i];
				if (!st || !base) continue;
				const twinkle = 1 + Math.sin(s.time * (2 + i * 0.6) + i * 1.3) * 0.18 + s.excitement * 0.3;
				st.scale.setScalar(base[3] * twinkle);
				st.rotation.z = Math.sin(s.time * 0.8 + i) * 0.25;
			}
			goldGlow.emissiveIntensity = 0.55 + Math.sin(s.time * 3.3) * 0.15 + s.excitement * 0.6;
		});
	},
};

/** Day 5: God provides the ram. Curly ram horns and a little thicket. */
export const ramHorns: CostumeSpec = {
	pose: 'stand',
	coat: 'chocolate',
	tweaks: { headYaw: 0.2 },
	// the thicket stands close by: pirouette away from it instead of a full turn
	tricks: { propsSide: -1 },
	build(ctx) {
		const { kit, rig } = ctx;
		const hr = rig.headRadius;
		const horn = kit.color(0xe5d3a8, 0.55);
		const ridge = kit.color(0xc9b383, 0.6);
		for (const side of [1, -1]) {
			const points: [number, number, number][] = [];
			const turns = 1.55;
			for (let i = 0; i <= 20; i += 1) {
				const u = i / 20;
				const a = u * turns * Math.PI * 2;
				const r = 0.055 * (1 - 0.6 * u);
				points.push([side * (hr * 0.55 + u * 0.05), 0.03 + Math.cos(a) * r, -0.025 - Math.sin(a) * r]);
			}
			const curve = curveThrough(points);
			kit.mesh(taperedTube(kit, curve, 40, 0.022, 0.35, 8), horn, rig.head);
			for (const u of [0.15, 0.35, 0.55]) {
				const p = curve.getPointAt(u);
				const tangent = curve.getTangentAt(u);
				const ring = kit.mesh(kit.torusGeo(0.021 * (1 - 0.65 * u), 0.004, 4, 12), ridge, rig.head, {
					position: [p.x, p.y, p.z],
				});
				ring.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), tangent);
			}
		}
		// small thicket beside the pup
		const thicket = kit.group(rig.props, { position: [-0.27, 0, -0.04] });
		const twig = kit.color(0x5b3a22, 0.8);
		const leaf = kit.color(GREEN, 0.6);
		const berry = kit.color(0xd3141f, 0.35);
		for (let i = 0; i < 9; i += 1) {
			const a = (i / 9) * Math.PI * 2 + ctx.rand() * 0.4;
			const lean = 0.25 + ctx.rand() * 0.45;
			const len = 0.13 + ctx.rand() * 0.1;
			const tip: [number, number, number] = [
				Math.sin(a) * Math.sin(lean) * len,
				Math.cos(lean) * len,
				Math.cos(a) * Math.sin(lean) * len,
			];
			kit.limb(twig, thicket, [0, 0.005, 0], tip, 0.007, 5);
			kit.bead(i % 3 === 0 ? berry : leaf, thicket, tip, i % 3 === 0 ? 0.013 : [0.022, 0.012, 0.016]);
		}
		kit.ball(leaf, thicket, [0, 0.05, 0], [0.08, 0.05, 0.07]);
		snowCap(kit, thicket, [0.01, 0.1, 0], [0.06, 0.018, 0.05]);
	},
};

/** Day 6: Jacob's ladder. Angel wings beside a little golden ladder. */
export const ladderAngel: CostumeSpec = {
	pose: 'stand',
	coat: 'cream',
	tweaks: { headPitch: -0.2, headYaw: -0.25 },
	tricks: { propsSide: -1 },
	build(ctx) {
		const { kit, rig } = ctx;
		wings(ctx, 1);
		const ladder = kit.group(rig.props, { position: [-0.27, 0, -0.1], rotation: [-0.16, 0, -0.04] });
		const gold = kit.material('ladder-gold', {
			color: GOLD,
			metalness: 0.6,
			roughness: 0.3,
			emissive: 0x6b4a00,
			emissiveIntensity: 0.4,
		});
		const height = 0.68;
		for (const x of [-0.055, 0.055]) kit.cylinder(gold, ladder, [x, height / 2, 0], 0.008, height, undefined, 6);
		const rungs = 7;
		for (let i = 0; i < rungs; i += 1) {
			kit.cylinder(gold, ladder, [0, 0.06 + i * 0.09, 0], 0.006, 0.11, [0, 0, Math.PI / 2], 6);
		}
		const cloud = kit.color(0xffffff, 0.95);
		for (const [x, y, z, r] of [
			[0, height + 0.02, 0, 0.05],
			[0.05, height, 0.01, 0.038],
			[-0.05, height + 0.005, 0, 0.04],
			[0.015, height + 0.05, -0.005, 0.035],
		] as const) {
			kit.puffAt(cloud, ladder, [x, y, z], r);
		}
		const spark = kit.glow('ladder-spark', 0xfff2b0, 1.8);
		const climber = kit.group(ladder, { position: [0, 0.05, 0] });
		const sparkle = star(kit, climber, spark, [0, 0, 0.02], 0.022);
		ctx.animate((s) => {
			const u = (s.time * 0.18) % 1;
			climber.position.y = 0.05 + u * (height - 0.08);
			sparkle.rotation.z = s.time * 2;
			const fade = Math.sin(u * Math.PI);
			sparkle.scale.setScalar(0.022 * (0.4 + fade * 0.8));
		});
	},
};

/** Day 7: the Lion of the tribe of Judah. */
export const lionMane: CostumeSpec = {
	pose: 'sit',
	coat: 'red',
	build(ctx) {
		const { kit, rig } = ctx;
		const hr = rig.headRadius;
		const mane = kit.color(0xd98a2b, 0.9);
		const maneDark = kit.color(0xa85a1c, 0.9);
		const ruff = kit.group(rig.head, { position: [0, -0.005, -0.03] });
		kit.mesh(kit.torusGeo(hr * 1.02, 0.055, 8, 22), mane, ruff, { scale: [1, 1.05, 0.8] });
		const tufts = 14;
		for (let i = 0; i < tufts; i += 1) {
			const a = (i / tufts) * Math.PI * 2;
			const r = hr * 1.02 + 0.045;
			kit.cone(i % 2 === 0 ? mane : maneDark, ruff, [Math.cos(a) * r, Math.sin(a) * r, -0.01], 0.032, 0.07, [
				0,
				0,
				a - Math.PI / 2,
			]);
		}
		// little round lion ears
		kit.ball(maneDark, ruff, [hr * 0.6, hr * 1.05, 0.02], [0.026, 0.026, 0.014]);
		kit.ball(maneDark, ruff, [-hr * 0.6, hr * 1.05, 0.02], [0.026, 0.026, 0.014]);
		hollySprig(kit, ruff, [hr * 0.95, hr * 0.55, 0.03], [0, 0, -0.6], 0.9);
		// tail tuft
		kit.ball(maneDark, rig.tailTip, [0, 0.012, 0], [0.024, 0.032, 0.024]);
		ctx.animate((s) => {
			const puff = 1 + Math.sin(s.time * 2) * 0.02 + s.excitement * 0.08;
			ruff.scale.set(puff, puff, 1);
		});
	},
};

/** Day 8: David's throne forever. Crown and royal robe. */
export const crown: CostumeSpec = {
	pose: 'sit',
	coat: 'blackTan',
	tweaks: { headPitch: -0.05 },
	build(ctx) {
		const { kit, rig } = ctx;
		const hr = rig.headRadius;
		const gold = kit.metal(GOLD, 0.25);
		const velvet = kit.doubleSided('velvet', { color: DEEP_RED, roughness: 0.9 });
		const jewels = [
			kit.material('jewel-red', { color: 0xe01836, emissive: 0x700010, emissiveIntensity: 0.5, roughness: 0.15 }),
			kit.material('jewel-green', { color: 0x1fbf6a, emissive: 0x005a25, emissiveIntensity: 0.5, roughness: 0.15 }),
			kit.material('jewel-blue', { color: 0x2d6cf0, emissive: 0x002070, emissiveIntensity: 0.5, roughness: 0.15 }),
		];
		const crownGroup: Group = kit.group(rig.head, { position: [0, hr * 0.88, -0.008], rotation: [-0.08, 0, 0.12] });
		kit.ball(velvet, crownGroup, [0, 0.012, 0], [0.056, 0.04, 0.056]);
		kit.mesh(kit.cylinderGeo(18, true), gold, crownGroup, { position: [0, 0.018, 0], scale: [0.064, 0.042, 0.064] });
		kit.mesh(kit.torusGeo(0.064, 0.006, 5, 20), gold, crownGroup, { rotation: [Math.PI / 2, 0, 0] });
		const points = 6;
		for (let i = 0; i < points; i += 1) {
			const a = (i / points) * Math.PI * 2;
			kit.cone(gold, crownGroup, [Math.sin(a) * 0.06, 0.055, Math.cos(a) * 0.06], 0.017, 0.04, undefined, 6);
			kit.bead(gold, crownGroup, [Math.sin(a) * 0.06, 0.078, Math.cos(a) * 0.06], 0.008);
			const jewel = jewels[i % jewels.length];
			if (jewel) kit.bead(jewel, crownGroup, [Math.sin(a) * 0.066, 0.018, Math.cos(a) * 0.066], 0.01);
		}
		kit.bead(gold, crownGroup, [0, 0.062, 0], 0.012);
		cape(ctx, velvet, gold);
		ctx.animate((s) => {
			const sparkle = 0.4 + Math.max(0, Math.sin(s.time * 2.5)) * 0.6 + s.excitement;
			for (let i = 0; i < jewels.length; i += 1) {
				const j = jewels[i];
				if (j) j.emissiveIntensity = sparkle * (0.6 + 0.4 * Math.sin(s.time * 3 + i * 2));
			}
		});
	},
};
