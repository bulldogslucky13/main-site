import {
	BoxGeometry,
	CapsuleGeometry,
	ConeGeometry,
	CylinderGeometry,
	DoubleSide,
	Group,
	IcosahedronGeometry,
	Mesh,
	MeshStandardMaterial,
	Quaternion,
	SphereGeometry,
	TorusGeometry,
	Vector3,
} from 'three';
import type { BufferGeometry, Material, MeshStandardMaterialParameters, Object3D, Texture } from 'three';

export type Vec3 = readonly [number, number, number];

export interface Placement {
	position?: Vec3;
	rotation?: Vec3;
	/** Uniform number or per-axis scale. */
	scale?: Vec3 | number;
}

const UP = new Vector3(0, 1, 0);

/**
 * Owns every geometry, material and texture created for one dachshund instance so that `dispose()`
 * can free them all. Unit primitives are shared and scaled per mesh to keep allocations low.
 */
export class Kit {
	private readonly geometries = new Map<string, BufferGeometry>();
	private readonly materials = new Map<string, Material>();
	private readonly textures = new Set<Texture>();
	private readonly extraGeometries = new Set<BufferGeometry>();

	geometry<T extends BufferGeometry>(key: string, factory: () => T): T {
		const existing = this.geometries.get(key);
		if (existing) return existing as T;
		const created = factory();
		this.geometries.set(key, created);
		return created;
	}

	/** Track a one-off geometry (e.g. a tube along a custom curve). */
	own<T extends BufferGeometry>(geometry: T): T {
		this.extraGeometries.add(geometry);
		return geometry;
	}

	material(key: string, params: MeshStandardMaterialParameters): MeshStandardMaterial {
		const existing = this.materials.get(key);
		if (existing) return existing as MeshStandardMaterial;
		const created = new MeshStandardMaterial({ roughness: 0.7, metalness: 0, ...params });
		this.materials.set(key, created);
		return created;
	}

	/** Shorthand for a plain coloured material keyed by colour + finish. */
	color(hex: number, roughness = 0.7, metalness = 0): MeshStandardMaterial {
		return this.material(`c-${hex.toString(16)}-${roughness}-${metalness}`, { color: hex, roughness, metalness });
	}

	/** Gold-ish metal. */
	metal(hex: number, roughness = 0.35): MeshStandardMaterial {
		return this.material(`m-${hex.toString(16)}-${roughness}`, { color: hex, roughness, metalness: 0.65 });
	}

	/** Self-lit material (bulbs, flames, glowing noses). Caller may animate emissiveIntensity. */
	glow(key: string, hex: number, intensity = 1): MeshStandardMaterial {
		return this.material(`g-${key}`, {
			color: hex,
			emissive: hex,
			emissiveIntensity: intensity,
			roughness: 0.4,
		});
	}

	doubleSided(key: string, params: MeshStandardMaterialParameters): MeshStandardMaterial {
		return this.material(`d-${key}`, { ...params, side: DoubleSide });
	}

	texture<T extends Texture>(texture: T): T {
		this.textures.add(texture);
		return texture;
	}

	// ----- shared unit primitives -----

	sphereGeo(): BufferGeometry {
		return this.geometry('sphere', () => new SphereGeometry(1, 14, 10));
	}

	sphereLoGeo(): BufferGeometry {
		return this.geometry('sphere-lo', () => new SphereGeometry(1, 8, 6));
	}

	puffGeo(): BufferGeometry {
		return this.geometry('puff', () => new IcosahedronGeometry(1, 1));
	}

	boxGeo(): BufferGeometry {
		return this.geometry('box', () => new BoxGeometry(1, 1, 1));
	}

	/** Unit cylinder: radius 1, height 1, centred. */
	cylinderGeo(radial = 12, open = false): BufferGeometry {
		return this.geometry(`cyl-${radial}-${open}`, () => new CylinderGeometry(1, 1, 1, radial, 1, open));
	}

	/** Unit cone: radius 1, height 1, centred, tip at +Y. */
	coneGeo(radial = 10): BufferGeometry {
		return this.geometry(`cone-${radial}`, () => new ConeGeometry(1, 1, radial, 1));
	}

	capsuleGeo(radius: number, length: number, radial = 12): BufferGeometry {
		const r = Math.round(radius * 1000) / 1000;
		const l = Math.round(length * 1000) / 1000;
		return this.geometry(`cap-${r}-${l}-${radial}`, () => new CapsuleGeometry(r, l, 4, radial));
	}

	torusGeo(radius: number, tube: number, radial = 6, tubular = 20, arc = Math.PI * 2): BufferGeometry {
		const key = `tor-${radius.toFixed(3)}-${tube.toFixed(3)}-${radial}-${tubular}-${arc.toFixed(3)}`;
		return this.geometry(key, () => new TorusGeometry(radius, tube, radial, tubular, arc));
	}

	// ----- mesh helpers -----

	mesh(geometry: BufferGeometry, material: Material, parent: Object3D, placement: Placement = {}): Mesh {
		const mesh = new Mesh(geometry, material);
		mesh.castShadow = true;
		applyPlacement(mesh, placement);
		parent.add(mesh);
		return mesh;
	}

	/** Ellipsoid built from the shared unit sphere. */
	ball(material: Material, parent: Object3D, position: Vec3, radius: Vec3 | number, rotation?: Vec3): Mesh {
		return this.mesh(this.sphereGeo(), material, parent, { position, scale: radius, rotation });
	}

	/** Low-poly ellipsoid for small details. */
	bead(material: Material, parent: Object3D, position: Vec3, radius: Vec3 | number, rotation?: Vec3): Mesh {
		return this.mesh(this.sphereLoGeo(), material, parent, { position, scale: radius, rotation });
	}

	/** Fluffy faceted puff (fleece, clouds, snow). */
	puffAt(material: Material, parent: Object3D, position: Vec3, radius: Vec3 | number): Mesh {
		return this.mesh(this.puffGeo(), material, parent, { position, scale: radius });
	}

	box(material: Material, parent: Object3D, position: Vec3, size: Vec3, rotation?: Vec3): Mesh {
		return this.mesh(this.boxGeo(), material, parent, { position, scale: size, rotation });
	}

	cylinder(
		material: Material,
		parent: Object3D,
		position: Vec3,
		radius: number,
		height: number,
		rotation?: Vec3,
		radial = 12,
	): Mesh {
		return this.mesh(this.cylinderGeo(radial), material, parent, {
			position,
			scale: [radius, height, radius],
			rotation,
		});
	}

	cone(
		material: Material,
		parent: Object3D,
		position: Vec3,
		radius: number,
		height: number,
		rotation?: Vec3,
		radial = 10,
	): Mesh {
		return this.mesh(this.coneGeo(radial), material, parent, {
			position,
			scale: [radius, height, radius],
			rotation,
		});
	}

	/** Capsule spanning two points in `parent` space. */
	limb(material: Material, parent: Object3D, from: Vec3, to: Vec3, radius: number, radial = 10): Mesh {
		const a = new Vector3(...from);
		const b = new Vector3(...to);
		const dir = b.clone().sub(a);
		const length = Math.max(0.001, dir.length());
		const mesh = this.mesh(this.capsuleGeo(radius, length, radial), material, parent);
		mesh.position.copy(a).add(b).multiplyScalar(0.5);
		mesh.quaternion.setFromUnitVectors(UP, dir.normalize());
		return mesh;
	}

	group(parent: Object3D, placement: Placement = {}, name?: string): Group {
		const group = new Group();
		if (name) group.name = name;
		applyPlacement(group, placement);
		parent.add(group);
		return group;
	}

	/**
	 * A group attached to `parent` at `position` whose rest orientation matches `space` (usually the dog root),
	 * so props hang "down" even when the parent is pitched (heads, necks).
	 */
	upright(parent: Object3D, position: Vec3, space: Object3D): Group {
		const group = this.group(parent, { position });
		space.updateWorldMatrix(true, true);
		const parentQ = parent.getWorldQuaternion(new Quaternion());
		const spaceQ = space.getWorldQuaternion(new Quaternion());
		group.quaternion.copy(parentQ.invert().multiply(spaceQ));
		return group;
	}

	dispose(): void {
		this.geometries.forEach((g) => g.dispose());
		this.extraGeometries.forEach((g) => g.dispose());
		this.materials.forEach((m) => m.dispose());
		this.textures.forEach((t) => t.dispose());
		this.geometries.clear();
		this.extraGeometries.clear();
		this.materials.clear();
		this.textures.clear();
	}
}

export function applyPlacement(object: Object3D, placement: Placement): void {
	const { position, rotation, scale } = placement;
	if (position) object.position.set(position[0], position[1], position[2]);
	if (rotation) object.rotation.set(rotation[0], rotation[1], rotation[2]);
	if (typeof scale === 'number') object.scale.setScalar(scale);
	else if (scale) object.scale.set(scale[0], scale[1], scale[2]);
}

/** Small deterministic PRNG (mulberry32). */
export function createRandom(seed: number): () => number {
	let state = seed >>> 0;
	return () => {
		state = (state + 0x6d2b79f5) >>> 0;
		let t = state;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

export function lerp(a: number, b: number, t: number): number {
	return a + (b - a) * t;
}
