import type { Group, Mesh } from 'three';
import type { Vec3 } from '~/client/domains/advent/three/dachshund/kit';
import { knitTexture } from '~/client/domains/advent/three/dachshund/textures';
import {
	bell,
	collar,
	curveThrough,
	DARK_GREEN,
	GOLD,
	hollySprig,
	leafGeometry,
	PURPLE,
	RED,
	snowCap,
	star,
	sweater,
	taperedTube,
	texturedMaterial,
	WARM_WHITE,
	WOOD,
} from './parts';
import type { CostumeSpec } from './types';

/** Day 9: the offspring crushes the serpent. Little boots standing on a squashed plush snake. */
export const serpentStomper: CostumeSpec = {
	pose: 'stand',
	coat: 'dapple',
	tweaks: { headPitch: 0.12 },
	build(ctx) {
		const { kit, rig } = ctx;
		const boot = kit.color(RED, 0.5);
		const cuff = kit.color(WARM_WHITE, 0.95);
		const pose = rig.pose;
		const paws: [number, number, number][] = [];
		if (pose.frontLeg) {
			const p = pose.frontLeg.paw;
			paws.push([p[0], p[1], p[2]], [-p[0], p[1], p[2]]);
		}
		if (pose.rearLeg) {
			const p = pose.rearLeg.paw;
			paws.push([p[0], p[1], p[2]], [-p[0], p[1], p[2]]);
		}
		const legR = rig.variation.legRadius;
		paws.forEach(([x, y, z], i) => {
			// boots ride on the leg hinges so they stay on the paws when tricks tuck the legs
			const legs = i < 2 && pose.frontLeg ? rig.frontLegRoot : rig.rearLegRoot;
			const at = (p: Vec3) => ctx.convert(rig.dog, p, legs);
			kit.cylinder(boot, legs, at([x, y + 0.02, z]), legR * 1.45, 0.05, undefined, 12);
			kit.ball(boot, legs, at([x, y - 0.002, z + 0.02]), [legR * 1.45, legR * 0.9, legR * 1.8]);
			kit.mesh(kit.torusGeo(legR * 1.5, 0.011, 5, 14), cuff, legs, {
				position: at([x, y + 0.048, z]),
				rotation: [Math.PI / 2, 0, 0],
			});
		});
		// squashed plush snake (clearly a toy: felt, button eyes, stitched tongue)
		const snake = kit.group(rig.props, { position: [0, 0, 0.21] });
		const body = curveThrough([
			[0.34, 0.02, 0.06],
			[0.22, 0.02, -0.02],
			[0.07, 0.02, 0.01],
			[-0.06, 0.02, 0.04],
			[-0.18, 0.02, -0.01],
			[-0.28, 0.02, 0.03],
		]);
		const felt = kit.color(0x56b947, 0.95);
		const spots = kit.color(0xf7d23e, 0.95);
		const squash = kit.group(snake, {});
		kit.mesh(taperedTube(kit, body, 36, 0.032, 0.3, 8), felt, squash);
		for (const u of [0.12, 0.3, 0.5, 0.7, 0.86]) {
			const p = body.getPointAt(u);
			kit.bead(spots, squash, [p.x, p.y + 0.026 * (1 - u * 0.6), p.z], [0.016, 0.006, 0.016]);
		}
		const head = kit.group(squash, { position: [-0.3, 0.024, 0.04], rotation: [0, -0.4, 0] });
		kit.ball(felt, head, [0, 0, 0], [0.05, 0.034, 0.045]);
		const button = kit.color(0x111111, 0.3);
		const thread = kit.color(WARM_WHITE, 0.8);
		for (const side of [1, -1]) {
			kit.cylinder(thread, head, [-0.02, 0.028, side * 0.022], 0.012, 0.006, undefined, 10);
			kit.cylinder(button, head, [-0.02, 0.032, side * 0.022], 0.009, 0.006, undefined, 10);
		}
		const tongue = kit.color(0xe0303a, 0.9);
		kit.box(tongue, head, [-0.06, -0.004, 0.006], [0.03, 0.004, 0.008], [0, 0.35, 0]);
		kit.box(tongue, head, [-0.06, -0.004, -0.006], [0.03, 0.004, 0.008], [0, -0.35, 0]);
		squash.scale.set(1, 0.62, 1);
		ctx.animate((s) => {
			squash.scale.y = 0.62 - s.excitement * 0.18 + Math.sin(s.time * 1.7) * 0.02;
			head.rotation.z = Math.sin(s.time * 1.1) * 0.05;
		});
	},
};

/** Day 10: a great light dawns. Carrying a glowing lantern. */
export const lantern: CostumeSpec = {
	pose: 'stand',
	coat: 'chocolateTan',
	mouthBusy: true,
	tweaks: { headPitch: 0.05 },
	// a shallow bow keeps the hanging lantern off the floor
	tricks: { bowDepth: 0.45 },
	build(ctx) {
		const { kit, rig } = ctx;
		const brass = kit.metal(0xc9962c, 0.3);
		const frame = kit.color(0x2a2420, 0.5);
		const glass = kit.material('lantern-glass', {
			color: 0xffe39a,
			emissive: 0xffb43b,
			emissiveIntensity: 1.4,
			roughness: 0.2,
		});
		const anchor = kit.upright(rig.head, rig.mouth, rig.dog);
		const swing = kit.group(anchor, {});
		kit.mesh(kit.torusGeo(0.028, 0.004, 4, 14, Math.PI), brass, swing, { position: [0, -0.028, 0] });
		const body = kit.group(swing, { position: [0, -0.1, 0] }, 'held-lantern');
		kit.cylinder(frame, body, [0, -0.045, 0], 0.042, 0.014, undefined, 6);
		kit.cylinder(glass, body, [0, 0, 0], 0.035, 0.08, undefined, 6);
		for (let i = 0; i < 6; i += 1) {
			const a = (i / 6) * Math.PI * 2;
			kit.cylinder(frame, body, [Math.sin(a) * 0.037, 0, Math.cos(a) * 0.037], 0.004, 0.084, undefined, 4);
		}
		kit.cone(brass, body, [0, 0.062, 0], 0.048, 0.04, undefined, 6);
		kit.bead(brass, body, [0, 0.088, 0], 0.01);
		hollySprig(kit, body, [0.02, 0.07, 0.02], [-0.6, 0.4, 0], 0.7);
		// pendulum: hangs plumb against head and body tilts, lags behind with a little spring
		const lag = { x: 0, vx: 0, z: 0, vz: 0 };
		ctx.animate((s, delta) => {
			const t = s.time;
			const dt = Math.min(delta, 0.05);
			const outward = Math.min(0.5, Math.abs(s.spinRate) * 0.035);
			const tx = -s.hop * 1.5 - outward;
			const tz = Math.max(-0.35, Math.min(0.35, -s.spinRate * 0.03));
			lag.vx += ((tx - lag.x) * 140 - lag.vx * 9) * dt;
			lag.x += lag.vx * dt;
			lag.vz += ((tz - lag.z) * 140 - lag.vz * 9) * dt;
			lag.z += lag.vz * dt;
			swing.rotation.z = Math.sin(t * 2.1) * 0.12 - s.headRoll * 0.8 - s.bodyRoll + lag.z;
			swing.rotation.x = Math.sin(t * 1.7 + 1) * 0.06 - s.bodyPitch - s.headPitch + lag.x;
			glass.emissiveIntensity =
				1.25 + Math.sin(t * 11.3) * 0.12 + Math.sin(t * 23.1) * 0.08 + Math.sin(t * 3.7) * 0.1 + s.excitement * 0.6;
		});
	},
};

/** Day 11: to us a child is born. A pup bundled in a soft blanket, napping. */
export const swaddledPup: CostumeSpec = {
	pose: 'lie',
	coat: 'cream',
	sleepy: true,
	build(ctx) {
		const { kit, rig } = ctx;
		rig.dog.position.y = 0.036;
		for (const part of [...rig.frontLegs, ...rig.rearLegs]) part.removeFromParent();
		rig.tail.removeFromParent();
		const blanket = kit.color(0xf8f2e4, 0.95);
		const trim = kit.color(0x8fb3dd, 0.9);
		const gold = kit.metal(GOLD);
		const r = rig.bodyRadius * 1.3;
		const len = rig.torsoHalfLength * 2;
		kit.mesh(kit.capsuleGeo(r, len, 16), blanket, rig.torso, {
			position: [0, 0, -0.01],
			rotation: [Math.PI / 2, 0, 0],
		});
		kit.mesh(kit.torusGeo(r * 1.01, 0.012, 6, 24), trim, rig.torso, { position: [0, 0, -0.06] });
		kit.mesh(kit.torusGeo(r * 1.0, 0.012, 6, 24), trim, rig.torso, { position: [0, 0, 0.06] });
		// folded-over flap at the front, around the shoulders
		kit.mesh(kit.torusGeo(r * 0.86, 0.04, 8, 24), blanket, rig.torso, {
			position: [0, 0.006, len / 2 + 0.02],
			scale: [1, 1, 0.8],
		});
		star(kit, rig.torso, gold, [r * 0.98, 0.02, 0.0], 0.026, [0, Math.PI / 2, 0]);
		// soft pillow under the chin
		kit.ball(kit.color(0xdfe9f5, 0.95), rig.props, [0, 0.06, 0.3], [0.13, 0.06, 0.09]);
	},
};

/** Day 12: a shoot from the stump of Jesse. */
export const jesseSprout: CostumeSpec = {
	pose: 'sit',
	coat: 'red',
	tweaks: { headYaw: 0.35, headPitch: 0.12 },
	tricks: { propsSide: 1 },
	build(ctx) {
		const { kit, rig } = ctx;
		const bark = kit.color(0x6a4428, 0.9);
		const cut = kit.color(0xd8b27a, 0.8);
		const ring = kit.color(0xa47a48, 0.8);
		const stump = kit.group(rig.props, { position: [0.27, 0, 0.12] });
		kit.cylinder(bark, stump, [0, 0.055, 0], 0.075, 0.11, undefined, 12);
		kit.cylinder(cut, stump, [0, 0.111, 0], 0.07, 0.004, undefined, 14);
		kit.mesh(kit.torusGeo(0.045, 0.003, 4, 16), ring, stump, {
			position: [0, 0.114, 0],
			rotation: [Math.PI / 2, 0, 0],
		});
		kit.mesh(kit.torusGeo(0.022, 0.003, 4, 14), ring, stump, {
			position: [0, 0.114, 0],
			rotation: [Math.PI / 2, 0, 0],
		});
		for (let i = 0; i < 4; i += 1) {
			const a = (i / 4) * Math.PI * 2 + 0.3;
			kit.cone(bark, stump, [Math.sin(a) * 0.075, 0.015, Math.cos(a) * 0.075], 0.03, 0.05, [
				Math.cos(a) * 0.6,
				0,
				-Math.sin(a) * 0.6,
			]);
		}
		snowCap(kit, stump, [-0.025, 0.116, -0.02], [0.035, 0.008, 0.03]);
		// the sprout
		const sprout = kit.group(stump, { position: [0.015, 0.112, 0.01] });
		const stemMat = kit.color(0x4caf50, 0.6);
		const leafMat = kit.color(0x5cc35a, 0.55);
		const stem = curveThrough([
			[0, 0, 0],
			[0.005, 0.05, 0],
			[-0.01, 0.1, 0.01],
			[0.0, 0.14, 0.015],
		]);
		kit.mesh(taperedTube(kit, stem, 12, 0.007, 0.5, 5), stemMat, sprout);
		const leaves: Mesh[] = [];
		for (const [y, side, size] of [
			[0.07, 1, 0.05],
			[0.1, -1, 0.055],
			[0.135, 1, 0.045],
		] as const) {
			leaves.push(
				kit.mesh(leafGeometry(kit), leafMat, sprout, {
					position: [0, y, 0.005],
					rotation: [0.2, 0, side * -1.0],
					scale: size,
				}),
			);
		}
		kit.bead(leafMat, sprout, [0, 0.145, 0.015], 0.012);
		hollySprig(kit, rig.head, [rig.headRadius * 0.6, rig.headRadius * 0.75, 0.0], [0, 0.3, -0.5], 1);
		ctx.animate((s) => {
			sprout.rotation.z = Math.sin(s.time * 1.3) * 0.08;
			sprout.rotation.x = Math.sin(s.time * 0.9 + 1) * 0.05;
			const grow = 1 + s.excitement * 0.25;
			sprout.scale.setScalar(grow);
		});
	},
};

/** Day 13: he will not break a bruised reed. Gently tending a bent reed. */
export const gentleReed: CostumeSpec = {
	pose: 'stand',
	coat: 'dapple',
	calm: true,
	tweaks: { headPitch: 0.32, headYaw: 0.42 },
	// nose to the reed: no full turns, and a shallower bow
	tricks: { propsSide: 1, bowDepth: 0.6 },
	build(ctx) {
		const { kit, rig } = ctx;
		const knit = texturedMaterial(
			kit,
			'reed-sweater',
			DARK_GREEN,
			knitTexture(kit, 0x2f7d46, 0xf3ead6, 'zigzag'),
			[3, 1],
		);
		sweater(ctx, { material: knit, cuff: kit.color(0xc43a3a, 0.85) });
		const spot = kit.group(rig.props, { position: [0.24, 0, 0.3] });
		const moss = kit.color(0x4f8f3a, 0.9);
		for (const [x, z, r] of [
			[0, 0, 0.045],
			[0.04, 0.02, 0.032],
			[-0.035, 0.015, 0.03],
			[0.01, -0.035, 0.03],
		] as const) {
			kit.puffAt(moss, spot, [x, r * 0.4, z], [r, r * 0.6, r]);
		}
		snowCap(kit, spot, [0.03, 0.03, -0.02], [0.02, 0.008, 0.02]);
		const reed = kit.group(spot, { position: [0, 0.02, 0] });
		const stemMat = kit.color(0x7cb35a, 0.6);
		const curve = curveThrough([
			[0, 0, 0],
			[0, 0.12, 0],
			[-0.01, 0.22, 0.01],
			[-0.06, 0.27, 0.03],
			[-0.11, 0.25, 0.05],
		]);
		kit.mesh(taperedTube(kit, curve, 24, 0.008, 0.55, 5), stemMat, reed);
		const tip = curve.getPointAt(1);
		const cattail = kit.color(0x7a4a2a, 0.85);
		const head = kit.limb(
			cattail,
			reed,
			[tip.x + 0.02, tip.y + 0.01, tip.z - 0.005],
			[tip.x - 0.03, tip.y - 0.025, tip.z + 0.01],
			0.013,
			8,
		);
		const leafMat = kit.color(0x6aa84f, 0.6);
		kit.mesh(leafGeometry(kit), leafMat, reed, {
			position: [0, 0.01, 0],
			rotation: [0.15, 0, 0.35],
			scale: [0.4, 0.16, 1],
		});
		kit.mesh(leafGeometry(kit), leafMat, reed, {
			position: [0, 0.01, 0],
			rotation: [-0.1, 0.5, -0.3],
			scale: [0.4, 0.13, 1],
		});
		ctx.animate((s) => {
			reed.rotation.z = Math.sin(s.time * 1.1) * 0.05;
			reed.rotation.x = Math.sin(s.time * 0.8 + 0.5) * 0.03;
			head.rotation.y = s.excitement * 0.2;
		});
	},
};

/** Day 14: the Lamb of God. Woolly fleece suit with a lamb hood. */
export const lambFleece: CostumeSpec = {
	pose: 'stand',
	coat: 'blackTan',
	build(ctx) {
		const { kit, rig } = ctx;
		const wool = kit.color(0xfbf8f0, 1);
		const woolShade = kit.color(0xece6d8, 1);
		const h = rig.torsoHalfLength;
		const r = rig.bodyRadius;
		for (let i = 0; i < 6; i += 1) {
			const z = -h * 0.95 + (i / 5) * h * 1.9;
			for (let j = 0; j < 5; j += 1) {
				const a = -1.5 + (j / 4) * 3;
				const size = 0.045 + ctx.rand() * 0.012;
				kit.puffAt(
					(i + j) % 3 === 0 ? woolShade : wool,
					rig.torso,
					[Math.sin(a) * r * 0.98, Math.cos(a) * r * 0.98, z],
					size,
				);
			}
		}
		const hr = rig.headRadius;
		const hood = kit.group(rig.head, { position: [0, 0.01, -0.01] });
		for (let i = 0; i < 7; i += 1) {
			const a = -1.2 + (i / 6) * 2.4;
			kit.puffAt(i % 2 === 0 ? wool : woolShade, hood, [Math.sin(a) * hr * 0.85, Math.cos(a) * hr * 0.9, -0.01], 0.038);
		}
		kit.puffAt(wool, hood, [0, hr * 0.7, -0.05], 0.045);
		const inner = kit.color(0xf3c2c5, 0.8);
		for (const side of [1, -1]) {
			const ear = kit.group(hood, { position: [side * hr * 0.95, hr * 0.5, -0.02], rotation: [0, 0, side * -1.2] });
			kit.ball(wool, ear, [0, 0.035, 0], [0.018, 0.04, 0.024]);
			kit.ball(inner, ear, [0, 0.035, 0.012], [0.01, 0.028, 0.012]);
		}
		collar(ctx, kit.color(RED, 0.45), 0.012);
		bell(ctx, rig.neck, [0, -0.012, rig.neckRadius + 0.02], 0.9);
		kit.puffAt(wool, rig.tailTip, [0, 0, 0], 0.026);
	},
};

/** Day 15: Psalm 22 and the cross. A quiet pup in a purple sash beside a small wooden cross. */
export const crossSash: CostumeSpec = {
	pose: 'lie',
	coat: 'chocolate',
	calm: true,
	tweaks: { headYaw: 0.25 },
	build(ctx) {
		const { kit, rig } = ctx;
		const sash = kit.color(PURPLE, 0.75);
		const gold = kit.metal(GOLD);
		const r = rig.bodyRadius * 1.03;
		kit.mesh(kit.torusGeo(r, 0.014, 6, 24), sash, rig.torso, { rotation: [0.55, 0, 0], scale: [1, 1, 2.2] });
		kit.mesh(kit.torusGeo(r * 1.01, 0.004, 4, 24), gold, rig.torso, {
			position: [0, 0, 0.018],
			rotation: [0.55, 0, 0],
		});
		const knot = kit.group(rig.torso, { position: [r * 0.95, 0.01, 0.0] });
		kit.ball(sash, knot, [0, 0, 0], [0.018, 0.022, 0.022]);
		kit.box(sash, knot, [0.006, -0.035, 0.01], [0.006, 0.06, 0.024], [0.2, 0, 0.1]);
		kit.box(sash, knot, [0.006, -0.032, -0.014], [0.006, 0.055, 0.024], [-0.25, 0, 0.1]);
		// small wooden cross on a snowy mound
		const site = kit.group(rig.props, { position: [0.27, 0, -0.02], rotation: [0, -0.3, 0] });
		const ground = kit.color(0x5f8f45, 0.95);
		kit.ball(ground, site, [0, 0, 0], [0.09, 0.035, 0.08]);
		snowCap(kit, site, [0, 0.012, 0], [0.08, 0.026, 0.07]);
		const wood = kit.color(WOOD, 0.85);
		kit.box(wood, site, [0, 0.16, 0], [0.026, 0.3, 0.026]);
		kit.box(wood, site, [0, 0.235, 0], [0.15, 0.024, 0.024]);
		const drape = kit.color(PURPLE, 0.8);
		kit.box(drape, site, [0.045, 0.2, 0.016], [0.026, 0.07, 0.004], [0, 0, 0.08]);
		kit.box(drape, site, [-0.045, 0.2, 0.016], [0.026, 0.07, 0.004], [0, 0, -0.08]);
		kit.box(drape, site, [0, 0.235, 0.015], [0.1, 0.026, 0.006]);
		const flower = kit.color(0xffffff, 0.6);
		const centre = kit.color(GOLD, 0.6);
		for (const [x, z] of [
			[-0.05, 0.05],
			[0.055, 0.04],
		] as const) {
			kit.bead(flower, site, [x, 0.04, z], [0.016, 0.006, 0.016]);
			kit.bead(centre, site, [x, 0.045, z], 0.006);
		}
		ctx.animate((s) => {
			knot.rotation.x = Math.sin(s.time * 1.2) * 0.05;
		});
	},
};

/** Day 16: Psalm 118, hosanna. Waving a palm branch. */
export const palmBranch: CostumeSpec = {
	pose: 'stand',
	coat: 'red',
	mouthBusy: true,
	tweaks: { headPitch: -0.12 },
	build(ctx) {
		const { kit, rig } = ctx;
		const stemMat = kit.color(0x6f8f2a, 0.6);
		const leafMat = kit.doubleSided('palm-leaf', { color: 0x3c9a3c, roughness: 0.6 });
		const frond = kit.group(rig.head, { position: rig.mouth, rotation: [0, 0, -0.55] });
		const length = 0.3;
		kit.cylinder(stemMat, frond, [0, length / 2 - 0.02, 0], 0.006, length, undefined, 6);
		const leaflets: Group[] = [];
		const count = 9;
		for (let i = 0; i < count; i += 1) {
			const y = 0.05 + (i / count) * (length - 0.06);
			const size = 0.11 * (1 - (i / count) * 0.6);
			for (const side of [1, -1]) {
				const pivot = kit.group(frond, { position: [0, y, 0], rotation: [0.25, 0, side * -1.1] });
				kit
					.mesh(leafGeometry(kit), leafMat, pivot, { scale: [0.22, 1, 1], rotation: [0, 0, 0] })
					.scale.multiplyScalar(size);
				leaflets.push(pivot);
			}
		}
		kit.mesh(leafGeometry(kit), leafMat, frond, { position: [0, length - 0.02, 0], scale: [0.02, 0.07, 0.07] });
		const ribbon = kit.color(RED, 0.4);
		kit.mesh(kit.torusGeo(0.01, 0.004, 4, 10), ribbon, frond, {
			position: [0, 0.03, 0],
			rotation: [Math.PI / 2, 0, 0],
		});
		ctx.animate((s) => {
			const wave =
				Math.sin(s.time * (2.2 + s.excitement * 6)) * (0.22 + s.excitement * 0.25) +
				Math.sin(s.time * 16) * s.mouthAction * 0.3;
			frond.rotation.z = -0.55 + wave - s.headRoll;
			for (let i = 0; i < leaflets.length; i += 1) {
				const l = leaflets[i];
				if (l) l.rotation.x = 0.25 + Math.sin(s.time * 3 + i * 0.4) * 0.08;
			}
		});
	},
};
