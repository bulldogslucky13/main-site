import {
	BufferAttribute,
	CatmullRomCurve3,
	CylinderGeometry,
	ExtrudeGeometry,
	Shape,
	SphereGeometry,
	TubeGeometry,
	Vector3,
} from 'three';
import type { BufferGeometry, Curve, Group, Material, MeshStandardMaterial, Object3D, Texture } from 'three';
import type { Kit, Vec3 } from '~/client/domains/advent/three/dachshund/kit';
import type { CostumeContext } from './types';

export const RED = 0xc4202b;
export const DEEP_RED = 0x8e1520;
export const GREEN = 0x2e7d32;
export const DARK_GREEN = 0x1b5e20;
export const GOLD = 0xe0b23a;
export const WARM_WHITE = 0xfaf3e3;
export const WOOD = 0x8a5a33;
export const DARK_WOOD = 0x5e3a1e;
export const PURPLE = 0x6a3d9a;
export const HAY = 0xe3c15a;
export const SNOW = 0xffffff;

// ---------------------------------------------------------------------------
// shapes

export function starGeometry(kit: Kit, outer = 1, inner = 0.45, depth = 0.25): BufferGeometry {
	return kit.geometry(`star-${outer}-${inner}-${depth}`, () => {
		const shape = new Shape();
		for (let i = 0; i < 10; i += 1) {
			const r = i % 2 === 0 ? outer : inner;
			const a = Math.PI / 2 + (i * Math.PI) / 5;
			if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
			else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
		}
		shape.closePath();
		const geometry = new ExtrudeGeometry(shape, {
			depth,
			bevelEnabled: true,
			bevelSize: outer * 0.08,
			bevelThickness: depth * 0.4,
			bevelSegments: 1,
		});
		geometry.center();
		return geometry;
	});
}

export function heartGeometry(kit: Kit): BufferGeometry {
	return kit.geometry('heart', () => {
		const shape = new Shape();
		shape.moveTo(0, -0.5);
		shape.bezierCurveTo(-0.15, -0.35, -0.55, -0.1, -0.5, 0.18);
		shape.bezierCurveTo(-0.45, 0.48, -0.08, 0.52, 0, 0.25);
		shape.bezierCurveTo(0.08, 0.52, 0.45, 0.48, 0.5, 0.18);
		shape.bezierCurveTo(0.55, -0.1, 0.15, -0.35, 0, -0.5);
		const geometry = new ExtrudeGeometry(shape, {
			depth: 0.18,
			bevelEnabled: true,
			bevelSize: 0.06,
			bevelThickness: 0.06,
			bevelSegments: 2,
			curveSegments: 8,
		});
		geometry.center();
		return geometry;
	});
}

/** Spiky holly leaf, unit length along +Y, flat in XY. */
export function hollyLeafGeometry(kit: Kit): BufferGeometry {
	return kit.geometry('holly-leaf', () => {
		const shape = new Shape();
		const points = 4;
		shape.moveTo(0, 0);
		for (let i = 1; i <= points; i += 1) {
			const y = i / points;
			const inY = y - 0.5 / points;
			const width = 0.3 * Math.sin(Math.PI * Math.min(0.95, inY + 0.1));
			shape.lineTo(width * 0.6, inY);
			shape.lineTo(width + 0.08, y - 0.1 / points);
		}
		shape.lineTo(0, 1.05);
		for (let i = points; i >= 1; i -= 1) {
			const y = i / points;
			const inY = y - 0.5 / points;
			const width = 0.3 * Math.sin(Math.PI * Math.min(0.95, inY + 0.1));
			shape.lineTo(-(width + 0.08), y - 0.1 / points);
			shape.lineTo(-width * 0.6, inY);
		}
		shape.lineTo(0, 0);
		return new ExtrudeGeometry(shape, { depth: 0.04, bevelEnabled: false });
	});
}

/** Simple soft leaf (lily, sprout, palm leaflet). Unit length along +Y. */
export function leafGeometry(kit: Kit): BufferGeometry {
	return kit.geometry('leaf', () => {
		const shape = new Shape();
		shape.moveTo(0, 0);
		shape.quadraticCurveTo(0.32, 0.35, 0, 1);
		shape.quadraticCurveTo(-0.32, 0.35, 0, 0);
		return new ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: false, curveSegments: 5 });
	});
}

/** Tube along `curve` that tapers from `radius` to `radius * endFactor`. */
export function taperedTube(
	kit: Kit,
	curve: Curve<Vector3>,
	segments: number,
	radius: number,
	endFactor: number,
	radial = 8,
): BufferGeometry {
	const geometry = kit.own(new TubeGeometry(curve, segments, radius, radial, false));
	const position = geometry.getAttribute('position') as BufferAttribute;
	const center = new Vector3();
	const point = new Vector3();
	for (let i = 0; i <= segments; i += 1) {
		const u = i / segments;
		curve.getPointAt(u, center);
		const factor = 1 + (endFactor - 1) * u;
		for (let j = 0; j <= radial; j += 1) {
			const index = i * (radial + 1) + j;
			point.fromBufferAttribute(position, index).sub(center).multiplyScalar(factor).add(center);
			position.setXYZ(index, point.x, point.y, point.z);
		}
	}
	position.needsUpdate = true;
	geometry.computeVertexNormals();
	return geometry;
}

export function curveThrough(points: Vec3[], closed = false): CatmullRomCurve3 {
	return new CatmullRomCurve3(
		points.map((p) => new Vector3(p[0], p[1], p[2])),
		closed,
	);
}

// ---------------------------------------------------------------------------
// small props

export function star(
	kit: Kit,
	parent: Object3D,
	material: Material,
	position: Vec3,
	size: number,
	rotation: Vec3 = [0, 0, 0],
) {
	return kit.mesh(starGeometry(kit), material, parent, { position, rotation, scale: size });
}

export function hollySprig(kit: Kit, parent: Object3D, position: Vec3, rotation: Vec3, size = 1): Group {
	const sprig = kit.group(parent, { position, rotation, scale: size });
	const leaf = kit.color(0x1f7a35, 0.45);
	const berry = kit.color(0xd3141f, 0.3);
	kit.mesh(hollyLeafGeometry(kit), leaf, sprig, { rotation: [0, 0, 0.9], scale: 0.07 });
	kit.mesh(hollyLeafGeometry(kit), leaf, sprig, { rotation: [0, 0.3, -0.9], scale: 0.07 });
	kit.bead(berry, sprig, [0, 0.008, 0.012], 0.012);
	kit.bead(berry, sprig, [0.014, 0.0, 0.016], 0.011);
	kit.bead(berry, sprig, [-0.012, -0.004, 0.016], 0.011);
	return sprig;
}

/** Bow made of two loops, a knot and two tails. Built facing +Z. */
export function bow(kit: Kit, parent: Object3D, material: Material, position: Vec3, size = 1, rotation?: Vec3): Group {
	const group = kit.group(parent, { position, rotation, scale: size });
	const loop = kit.torusGeo(0.032, 0.011, 6, 14);
	kit.mesh(loop, material, group, { position: [0.036, 0.008, 0], rotation: [0, 0.35, 0.25], scale: [1.2, 0.8, 1] });
	kit.mesh(loop, material, group, { position: [-0.036, 0.008, 0], rotation: [0, -0.35, -0.25], scale: [1.2, 0.8, 1] });
	kit.ball(material, group, [0, 0, 0.006], [0.016, 0.016, 0.014]);
	kit.box(material, group, [0.02, -0.035, 0], [0.018, 0.06, 0.006], [0, 0, 0.35]);
	kit.box(material, group, [-0.02, -0.035, 0], [0.018, 0.06, 0.006], [0, 0, -0.35]);
	return group;
}

/** Candle flame that flickers. Returns the flame group (pivot at its base). */
export function flame(ctx: CostumeContext, parent: Object3D, position: Vec3, size = 1): Group {
	const { kit } = ctx;
	const group = kit.group(parent, { position, scale: size });
	const outer = kit.glow('flame-outer', 0xffa22b, 1.6);
	const inner = kit.glow('flame-inner', 0xfff1b0, 2.2);
	kit.bead(outer, group, [0, 0.022, 0], [0.014, 0.03, 0.014]);
	kit.bead(inner, group, [0, 0.016, 0.004], [0.007, 0.016, 0.007]);
	ctx.animate((s) => {
		const t = s.time;
		const flick = Math.sin(t * 13.1) * 0.08 + Math.sin(t * 29.7) * 0.05 + Math.sin(t * 7.3) * 0.04;
		group.scale.set(size * (1 - flick * 0.4), size * (1 + flick), size * (1 - flick * 0.4));
		group.rotation.z = Math.sin(t * 5.1) * 0.08;
		outer.emissiveIntensity = 1.5 + flick * 2;
	});
	return group;
}

/** Glowing string-light bulbs in four colours that twinkle out of step. */
export function twinkleBulbs(ctx: CostumeContext): MeshStandardMaterial[] {
	const { kit } = ctx;
	const colors = [0xff3b3b, 0x3bd16f, 0xffc93b, 0x4fa3ff];
	const materials = colors.map((c, i) => kit.glow(`bulb-${i}`, c, 1));
	ctx.animate((s) => {
		for (let i = 0; i < materials.length; i += 1) {
			const m = materials[i];
			if (!m) continue;
			const wave = Math.sin(s.time * (2.2 + i * 0.37) + i * 1.7);
			m.emissiveIntensity = 0.35 + Math.max(0, wave) * 1.4 + s.excitement * 0.8;
		}
	});
	return materials;
}

/** Wire and bulbs along a curve. `outward(u, point)` gives the bulb direction. */
export function lightsAlongCurve(
	ctx: CostumeContext,
	parent: Object3D,
	curve: Curve<Vector3>,
	bulbs: number,
	outward: (point: Vector3) => Vector3,
): void {
	const { kit } = ctx;
	const wire = kit.color(0x1d4d26, 0.6);
	kit.mesh(kit.own(new TubeGeometry(curve, Math.max(24, bulbs * 5), 0.0045, 4, false)), wire, parent);
	const materials = twinkleBulbs(ctx);
	const forward = new Vector3(0, 0, 1);
	for (let i = 0; i < bulbs; i += 1) {
		const point = curve.getPointAt((i + 0.5) / bulbs);
		const dir = outward(point).normalize();
		const material = materials[i % materials.length];
		if (!material) continue;
		const bulb = kit.bead(
			material,
			parent,
			[point.x + dir.x * 0.012, point.y + dir.y * 0.012, point.z + dir.z * 0.012],
			[0.011, 0.011, 0.017],
		);
		bulb.quaternion.setFromUnitVectors(forward, dir);
	}
}

// ---------------------------------------------------------------------------
// clothing

/** Collar ring around the neck. Returns the ring's parent (neck frame). */
export function collar(ctx: CostumeContext, material: Material, thickness = 0.014): void {
	const { kit, rig } = ctx;
	kit.mesh(kit.torusGeo(rig.neckRadius + thickness * 0.5, thickness, 6, 20), material, rig.neck, {
		rotation: [Math.PI / 2, 0, 0],
	});
}

export interface ScarfOptions {
	material: Material;
	tailMaterial?: Material;
	stripe?: Material;
	fringe?: Material;
	/** Extra bits on each tail (e.g. stars). */
	decorateTail?: (tail: Group, index: number) => void;
}

/** Knitted scarf: ring around the neck and two tails that hang and sway. */
export function scarf(ctx: CostumeContext, options: ScarfOptions): void {
	const { kit, rig } = ctx;
	const ringRadius = rig.neckRadius + 0.016;
	kit.mesh(kit.torusGeo(ringRadius, 0.028, 8, 22), options.material, rig.neck, {
		rotation: [Math.PI / 2, 0, 0],
		scale: [1, 1, 1.35],
	});
	const anchor = ctx.convert(rig.neck, [0.035, -0.01, ringRadius + 0.012], rig.dog);
	const tailMat = options.tailMaterial ?? options.material;
	const available = Math.max(0.05, anchor[1] - 0.015);
	const lengths = [Math.min(0.15, available), Math.min(0.12, available * 0.85)];
	const pivots: Group[] = [];
	lengths.forEach((length, i) => {
		const pivot = kit.group(rig.dog, {
			position: [anchor[0] - i * 0.03, anchor[1], anchor[2] + 0.005 - i * 0.006],
			rotation: [0.12, 0, (i === 0 ? 1 : -1) * 0.12],
		});
		const tail = kit.group(pivot, { position: [0, -length / 2, 0] });
		kit.box(tailMat, tail, [0, 0, 0], [0.05, length, 0.016]);
		if (options.stripe) {
			kit.box(options.stripe, tail, [0, -length * 0.22, 0], [0.052, 0.014, 0.018]);
			kit.box(options.stripe, tail, [0, -length * 0.36, 0], [0.052, 0.01, 0.018]);
		}
		if (options.fringe) {
			for (let f = 0; f < 4; f += 1) {
				kit.box(options.fringe, tail, [-0.019 + f * 0.0127, -length / 2 - 0.012, 0], [0.005, 0.024, 0.006]);
			}
		}
		options.decorateTail?.(tail, i);
		pivots.push(pivot);
	});
	ctx.animate((s) => {
		// tails hang with gravity against trick leans and fly out when spinning
		const flyOut = Math.min(0.6, Math.abs(s.spinRate) * 0.04);
		for (let i = 0; i < pivots.length; i += 1) {
			const p = pivots[i];
			if (!p) continue;
			p.rotation.x = 0.12 + Math.sin(s.time * 1.6 + i) * 0.06 - s.hop * 2 - s.bodyPitch - flyOut;
			p.rotation.z = (i === 0 ? 1 : -1) * 0.12 + Math.sin(s.time * 1.3 + i * 2) * 0.05 - s.bodyRoll;
		}
	});
}

export interface SweaterOptions {
	material: Material;
	cuff: Material;
	/** Coverage of the torso length, 0..1. */
	coverage?: number;
	turtleneck?: boolean;
}

/** Knitted jumper around the torso. Returns radius and half length for decorating. */
export function sweater(ctx: CostumeContext, options: SweaterOptions): { radius: number; halfLength: number } {
	const { kit, rig } = ctx;
	const radius = rig.bodyRadius * 1.17;
	const halfLength = rig.torsoHalfLength * (options.coverage ?? 0.95);
	const offset = rig.torsoHalfLength * 0.12;
	kit.mesh(kit.cylinderGeo(22, true), options.material, rig.torso, {
		position: [0, 0, offset],
		rotation: [Math.PI / 2, 0, 0],
		scale: [radius, halfLength * 2, radius],
	});
	const cuffGeo = kit.torusGeo(radius, 0.016, 6, 24);
	kit.mesh(cuffGeo, options.cuff, rig.torso, { position: [0, 0, offset + halfLength] });
	kit.mesh(cuffGeo, options.cuff, rig.torso, { position: [0, 0, offset - halfLength] });
	if (options.turtleneck !== false) {
		kit.mesh(kit.cylinderGeo(18, true), options.cuff, rig.neck, {
			position: [0, -0.01, 0],
			scale: [rig.neckRadius + 0.012, 0.05, rig.neckRadius + 0.012],
		});
		kit.mesh(kit.torusGeo(rig.neckRadius + 0.012, 0.012, 6, 18), options.cuff, rig.neck, {
			position: [0, 0.016, 0],
			rotation: [Math.PI / 2, 0, 0],
		});
	}
	return { radius, halfLength };
}

/** Royal cape over the back plus an ermine collar. */
export function cape(ctx: CostumeContext, material: Material, trim: Material): void {
	const { kit, rig } = ctx;
	const geo = kit.geometry(
		'cape',
		() => new CylinderGeometry(0.88, 1.12, 1, 20, 1, true, Math.PI * 0.38, Math.PI * 1.24),
	);
	const radius = rig.bodyRadius * 1.2;
	kit.mesh(geo, material, rig.torso, {
		position: [0, 0.005, -rig.torsoHalfLength * 0.05],
		rotation: [Math.PI / 2, 0, 0],
		scale: [radius, rig.torsoHalfLength * 2.05, radius],
	});
	const ermine = kit.color(WARM_WHITE, 0.9);
	const spot = kit.color(0x151515, 0.6);
	const count = 10;
	const r = rig.neckRadius + 0.018;
	for (let i = 0; i < count; i += 1) {
		const a = (i / count) * Math.PI * 2;
		kit.ball(ermine, rig.neck, [Math.sin(a) * r, -0.035, Math.cos(a) * r], 0.026);
		if (i % 2 === 0) kit.bead(spot, rig.neck, [Math.sin(a) * (r + 0.024), -0.03, Math.cos(a) * (r + 0.024)], 0.006);
	}
	kit.mesh(kit.torusGeo(rig.bodyRadius * 1.21, 0.01, 5, 24, Math.PI * 1.24), trim, rig.torso, {
		position: [0, 0.005, -rig.torsoHalfLength * 1.07],
		rotation: [0, 0, -Math.PI * 0.12],
	});
}

/** Feathered wings on the back that flutter. */
export function wings(ctx: CostumeContext, size = 1): void {
	const { kit, rig } = ctx;
	const feather = kit.color(0xfffaf0, 0.55);
	const tip = kit.metal(GOLD, 0.3);
	const anchor = kit.group(rig.torso, { position: [0, rig.bodyRadius * 0.92, rig.torsoHalfLength * 0.35] });
	const pivots: Group[] = [];
	for (const side of [1, -1]) {
		const pivot = kit.group(anchor, { position: [side * 0.035, 0, 0], rotation: [0, 0, side * -0.6] });
		const wing = kit.group(pivot, { scale: size });
		const feathers: [number, number][] = [
			[0.35, 0.19],
			[0.72, 0.17],
			[1.08, 0.14],
			[1.42, 0.11],
		];
		for (const [angle, length] of feathers) {
			kit.ball(
				feather,
				wing,
				[0, Math.sin(angle) * length * 0.5, -Math.cos(angle) * length * 0.5],
				[0.011, 0.034, length * 0.55],
				[angle, 0, 0],
			);
		}
		kit.ball(feather, wing, [0, 0.03, -0.03], [0.014, 0.05, 0.055]);
		kit.bead(tip, wing, [0, 0.02, 0], 0.014);
		pivots.push(pivot);
	}
	ctx.animate((s) => {
		const flap = Math.sin(s.time * 3.1) * 0.12 + s.excitement * Math.sin(s.time * 22) * 0.35;
		const right = pivots[0];
		const left = pivots[1];
		if (right) right.rotation.z = -0.6 - flap;
		if (left) left.rotation.z = 0.6 + flap;
	});
}

/** Arch over the head between the ears (for horns, antennae, stars). */
export function headband(ctx: CostumeContext, material: Material): void {
	const { kit, rig } = ctx;
	kit.mesh(kit.torusGeo(rig.headRadius * 1.03, 0.009, 5, 16, Math.PI), material, rig.head, {
		position: [0, 0.005, -0.005],
	});
}

/** A wrapped headcloth like the shepherds wore. */
export function headcloth(ctx: CostumeContext, cloth: Material, band: Material): void {
	const { kit, rig } = ctx;
	const hr = rig.headRadius;
	const dome = kit.geometry('headcloth-dome', () => new SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.55));
	kit.mesh(dome, cloth, rig.head, { position: [0, 0.008, -0.01], scale: [hr * 1.12, hr * 1.1, hr * 1.12] });
	const drape = kit.geometry(
		'headcloth-drape',
		() => new CylinderGeometry(0.95, 1.2, 1, 16, 1, true, Math.PI * 0.55, Math.PI * 0.9),
	);
	kit.mesh(drape, cloth, rig.head, { position: [0, -0.06, -0.012], scale: [hr * 1.12, 0.14, hr * 1.12] });
	kit.mesh(kit.torusGeo(hr * 1.1, 0.013, 6, 22), band, rig.head, {
		position: [0, hr * 0.45, -0.01],
		rotation: [Math.PI / 2 - 0.12, 0, 0],
	});
}

/** Pendulum bell that jingles. */
export function bell(ctx: CostumeContext, parent: Object3D, position: Vec3, size = 1, phase = 0): Group {
	const { kit } = ctx;
	const gold = kit.metal(GOLD, 0.28);
	const slot = kit.color(0x3a2a10, 0.5);
	const pivot = kit.group(parent, { position, scale: size });
	kit.mesh(kit.torusGeo(0.008, 0.003, 4, 8), gold, pivot, { position: [0, -0.004, 0] });
	kit.ball(gold, pivot, [0, -0.03, 0], 0.024);
	kit.box(slot, pivot, [0, -0.038, 0.016], [0.026, 0.004, 0.012]);
	kit.bead(slot, pivot, [0, -0.034, 0.021], 0.0045);
	ctx.animate((s) => {
		const speed = 4 + s.excitement * 14;
		pivot.rotation.z = Math.sin(s.time * speed + phase) * (0.15 + s.excitement * 0.35);
		pivot.rotation.x = Math.sin(s.time * speed * 0.7 + phase) * 0.08 - s.hop * 2 - s.bodyPitch;
	});
	return pivot;
}

/** Applies a texture to a fresh material (or falls back to the plain colour). */
export function texturedMaterial(
	kit: Kit,
	key: string,
	color: number,
	texture: Texture | null,
	repeat: [number, number] = [1, 1],
	doubleSided = true,
): MeshStandardMaterial {
	if (texture) texture.repeat.set(repeat[0], repeat[1]);
	const params = texture ? { map: texture, color: 0xffffff, roughness: 0.85 } : { color, roughness: 0.85 };
	return doubleSided ? kit.doubleSided(key, params) : kit.material(key, params);
}

/** A mound of hay with loose straws. */
export function hay(ctx: CostumeContext, parent: Object3D, position: Vec3, radius: Vec3, strands: number): void {
	const { kit } = ctx;
	const mound = kit.color(HAY, 0.95);
	const straw = kit.color(0xf0d27a, 0.85);
	const dry = kit.color(0xc9a043, 0.9);
	kit.ball(mound, parent, position, radius);
	for (let i = 0; i < strands; i += 1) {
		const a = ctx.rand() * Math.PI * 2;
		const d = Math.sqrt(ctx.rand()) * 0.85;
		const x = position[0] + Math.cos(a) * radius[0] * d;
		const z = position[2] + Math.sin(a) * radius[2] * d;
		const y = position[1] + radius[1] * Math.sqrt(Math.max(0, 1 - d * d)) * 0.9;
		kit.cylinder(
			i % 3 === 0 ? dry : straw,
			parent,
			[x, y, z],
			0.0035,
			0.07 + ctx.rand() * 0.04,
			[Math.PI / 2 - 0.3 + ctx.rand() * 0.6, ctx.rand() * Math.PI, (ctx.rand() - 0.5) * 0.6],
			4,
		);
	}
}

export function snowCap(kit: Kit, parent: Object3D, position: Vec3, radius: Vec3): void {
	kit.ball(kit.color(SNOW, 0.95), parent, position, radius);
}
