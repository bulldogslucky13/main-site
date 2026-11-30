import { CylinderGeometry, Group, Matrix4, Quaternion, Vector3 } from 'three';
import type { Material, Mesh, Object3D } from 'three';
import { createRandom } from './kit';
import type { Kit, Vec3 } from './kit';
import type { Coat, DogVariation } from './coats';
import { CURL_TORUS } from './poses';
import type { PoseSpec } from './poses';

export interface DogMaterials {
	coat: Material;
	ear: Material;
	tan: Material;
	nose: Material;
	eye: Material;
	shine: Material;
	tongue: Material;
	patch: Material | null;
	patchAlt: Material | null;
}

/** Handles to every part of a built dog that costumes and the animator need. */
export interface DogRig {
	pose: PoseSpec;
	variation: DogVariation;
	materials: DogMaterials;
	/** Design-space root. Fitting to the 1x1x1 box is applied to this group. */
	root: Group;
	/** Static props that do not hop (stumps, mangers, signposts). */
	props: Group;
	/** Celebrate hop moves this group. */
	hop: Group;
	/** Trick pivot between `hop` and `dog`; tricks rotate / lift it and always return it to identity. */
	trick: Group;
	/**
	 * Floor-level props that belong to the dog (a crook, a scroll, a gift at its paws). They follow the dog's turns
	 * during tricks but stay on the floor when it hops or rears up.
	 */
	ground: Group;
	/** The dog itself; costumes may offset it (e.g. lift it into a box). */
	dog: Group;
	/** Torso frame: origin at body centre, +Z along the spine toward the head, +Y up off the back. */
	torso: Group;
	torsoHalfLength: number;
	bodyRadius: number;
	/** Neck frame: origin partway up the neck, +Y along the neck toward the head. */
	neck: Group;
	neckRadius: number;
	/** Head rest orientation. */
	headBase: Group;
	/** Animated head (tilt / nod); attach hats here. Origin is the skull centre, +Z toward the nose. */
	head: Group;
	headRadius: number;
	/** In head space, just under the front of the snout: things held in the mouth go here. */
	mouth: Vec3;
	/** Lower-jaw hinge (rotation.x > 0 opens the mouth). Holds the chin and the panting tongue. */
	jaw: Group;
	/** Mouth interior (throat and tongue), hidden while the jaw is closed. */
	mouthParts: Object3D[];
	nose: Mesh;
	tongue: Mesh;
	eyes: Group[];
	eyeShines: Mesh[];
	earL: Group;
	earR: Group;
	earSplay: number;
	/** Wag pivot (rotation.y); base yaw stored in tailYaw. */
	tail: Group;
	tailYaw: number;
	/** Second tail joint (rotation.z lags the wag). */
	tailMid: Group;
	/** Anchor at the tail tip. */
	tailTip: Group;
	frontLegs: Object3D[];
	rearLegs: Object3D[];
	/** Hinge at the shoulders holding both front legs (rotation.x < 0 swings the paws forward). */
	frontLegRoot: Group;
	/** Hinge at the hips holding both rear legs / haunches. */
	rearLegRoot: Group;
	/** Dog-space front paw positions (+X side first). Null when the pose has no front legs. */
	frontPaws: [Vector3, Vector3] | null;
}

const UP = new Vector3(0, 1, 0);

function v(p: Vec3): Vector3 {
	return new Vector3(p[0], p[1], p[2]);
}

function mirror(p: Vec3): Vec3 {
	return [-p[0], p[1], p[2]];
}

function tuple(p: Vector3): Vec3 {
	return [p.x, p.y, p.z];
}

/** Quaternion whose +Z follows `forward` and +Y stays as close to world up as possible. */
function frameQuaternion(forward: Vector3): Quaternion {
	const z = forward.clone().normalize();
	const x = new Vector3().crossVectors(UP, z);
	if (x.lengthSq() < 1e-6) x.set(1, 0, 0);
	x.normalize();
	const y = new Vector3().crossVectors(z, x).normalize();
	return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, z));
}

export function createDogMaterials(kit: Kit, coat: Coat): DogMaterials {
	return {
		coat: kit.material('coat', { color: coat.base, roughness: 0.78 }),
		ear: kit.material('ear', { color: coat.ear, roughness: 0.8 }),
		tan: kit.material('tan', { color: coat.tan ?? coat.base, roughness: 0.78 }),
		nose: kit.material('nose', { color: coat.nose, roughness: 0.25 }),
		eye: kit.material('eye', { color: 0x1a120f, roughness: 0.08, metalness: 0.1 }),
		shine: kit.material('eye-shine', { color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.9, roughness: 0.2 }),
		tongue: kit.material('tongue', { color: 0xe8707a, roughness: 0.45 }),
		patch: coat.patch === undefined ? null : kit.material('patch', { color: coat.patch, roughness: 0.8 }),
		patchAlt: coat.patchAlt === undefined ? null : kit.material('patch-alt', { color: coat.patchAlt, roughness: 0.8 }),
	};
}

export function buildDog(kit: Kit, coat: Coat, pose: PoseSpec, variation: DogVariation, seed: number): DogRig {
	const mats = createDogMaterials(kit, coat);
	const hasTan = coat.tan !== undefined;
	const rand = createRandom(seed * 104729 + 3);

	const root = new Group();
	root.name = 'dachshund-root';
	const props = kit.group(root, {}, 'props');
	const ground = kit.group(root, {}, 'ground');
	const hop = kit.group(root, {}, 'hop');
	const trick = kit.group(hop, {}, 'trick');
	const dog = kit.group(trick, {}, 'dog');

	const bodyR = variation.bodyRadius;
	const hip = v(pose.hip);
	const shoulder = v(pose.shoulder);

	// ----- torso -----
	let torso: Group;
	let torsoHalfLength: number;
	if (pose.kind === 'curl') {
		torso = kit.group(dog, { position: CURL_TORUS.center }, 'torso');
		torsoHalfLength = CURL_TORUS.radius;
		const holder = kit.group(torso, { rotation: [0, CURL_TORUS.start, 0] });
		kit.mesh(kit.torusGeo(CURL_TORUS.radius, bodyR, 10, 28, CURL_TORUS.arc), mats.coat, holder, {
			rotation: [-Math.PI / 2, 0, 0],
		});
		const c = v(CURL_TORUS.center);
		kit.ball(mats.coat, torso, tuple(hip.clone().sub(c)), bodyR);
		kit.ball(mats.coat, torso, tuple(shoulder.clone().sub(c)), bodyR);
		if (mats.patch) {
			for (let i = 0; i < 6; i += 1) {
				const a = CURL_TORUS.start + 0.3 + (i / 6) * (CURL_TORUS.arc - 0.5);
				const r = CURL_TORUS.radius + (rand() - 0.5) * 0.08;
				const size = 0.035 + rand() * 0.025;
				kit.bead(
					i % 2 === 0 || !mats.patchAlt ? mats.patch : mats.patchAlt,
					torso,
					[r * Math.cos(a), bodyR * 0.86, -r * Math.sin(a)],
					[size, 0.016, size * 1.3],
					[0, a, 0],
				);
			}
		}
	} else {
		const axis = shoulder.clone().sub(hip);
		torsoHalfLength = axis.length() / 2;
		torso = kit.group(dog, {}, 'torso');
		torso.position.copy(hip).add(shoulder).multiplyScalar(0.5);
		torso.quaternion.copy(frameQuaternion(axis));
		kit.mesh(kit.capsuleGeo(bodyR, torsoHalfLength * 2, 16), mats.coat, torso, {
			rotation: [Math.PI / 2, 0, 0],
		});
		// deep chest and a little rump
		kit.ball(mats.coat, torso, [0, -0.02, torsoHalfLength * 0.55], [bodyR * 0.95, bodyR * 1.05, bodyR * 1.15]);
		kit.ball(mats.coat, torso, [0, 0.004, -torsoHalfLength * 0.75], [bodyR * 1.04, bodyR * 1.02, bodyR * 1.0]);
		if (hasTan) {
			kit.ball(mats.tan, torso, [0, -bodyR * 0.55, torsoHalfLength * 0.85], [bodyR * 0.6, bodyR * 0.48, bodyR * 0.5]);
		}
		if (mats.patch) addTorsoPatches(kit, torso, mats, bodyR, torsoHalfLength, rand);
	}

	// ----- neck -----
	const headPos = v(pose.head);
	const neckBase = v(pose.neckBase);
	const neckRadius = bodyR * 0.62;
	kit.limb(mats.coat, dog, pose.neckBase, pose.head, neckRadius, 12);
	const neckDir = headPos.clone().sub(neckBase).normalize();
	const neck = kit.group(dog, {}, 'neck');
	neck.position.copy(neckBase).lerp(headPos, 0.38);
	neck.quaternion.setFromUnitVectors(UP, neckDir);

	// ----- head -----
	const headBase = kit.group(dog, {}, 'head-base');
	headBase.position.copy(headPos);
	headBase.rotation.set(pose.headPitch, pose.headYaw, 0, 'YXZ');
	const head = kit.group(headBase, {}, 'head');
	const hr = variation.headRadius;
	const snoutLen = variation.snoutLength;
	const muzzleMat = hasTan ? mats.tan : mats.coat;

	kit.ball(mats.coat, head, [0, 0, 0], [hr, hr * 0.93, hr * 1.02]);
	kit.ball(mats.coat, head, [0, -0.035, 0.055], [hr * 0.68, hr * 0.58, hr * 0.7]);
	kit.limb(muzzleMat, head, [0, -0.03, 0.07], [0, -0.042, 0.07 + snoutLen], 0.047, 12);
	// lower jaw: hinged behind the muzzle so a bark can open the mouth; closed it is exactly the old chin
	const hinge: Vec3 = [0, -0.05, 0.05];
	const jaw = kit.group(head, { position: hinge }, 'jaw');
	const inJaw = (p: Vec3): Vec3 => [p[0] - hinge[0], p[1] - hinge[1], p[2] - hinge[2]];
	kit.ball(muzzleMat, jaw, inJaw([0, -0.068, 0.09 + snoutLen * 0.4]), [0.036, 0.022, snoutLen * 0.55]);
	const nose = kit.ball(mats.nose, head, [0, -0.032, 0.11 + snoutLen], [0.03, 0.024, 0.022]);
	const tongue = kit.ball(mats.tongue, jaw, inJaw([0, -0.082, 0.1 + snoutLen * 0.55]), [0.02, 0.008, 0.032]);
	tongue.visible = false;
	const mouthMat = kit.material('mouth', { color: 0x4a1418, roughness: 0.6 });
	const mouthParts: Object3D[] = [
		// dark throat under the muzzle, revealed as the jaw drops
		kit.bead(mouthMat, head, [0, -0.07, 0.085 + snoutLen * 0.3], [0.03, 0.022, snoutLen * 0.5]),
		// tongue lying on the lower jaw
		kit.bead(mats.tongue, jaw, inJaw([0, -0.05, 0.09 + snoutLen * 0.45]), [0.024, 0.009, snoutLen * 0.42]),
	];
	for (const part of mouthParts) part.visible = false;

	if (mats.patch && coat.patch !== undefined && !hasTan) {
		// piebald eye patch
		kit.ball(mats.patch, head, [0.045, 0.03, 0.06], [0.05, 0.045, 0.03], [0, 0.6, 0]);
	}

	const eyes: Group[] = [];
	const eyeShines: Mesh[] = [];
	for (const side of [1, -1]) {
		const eye = kit.group(head, { position: [side * 0.047, 0.018, hr * 0.74], rotation: [0, side * 0.32, 0] });
		kit.ball(mats.eye, eye, [0, 0, 0], [0.03, 0.032, 0.022]);
		eyeShines.push(kit.bead(mats.shine, eye, [side * 0.008, 0.013, 0.019], 0.0095));
		eyeShines.push(kit.bead(mats.shine, eye, [-side * 0.008, -0.01, 0.02], 0.0045));
		eyes.push(eye);
		if (hasTan) kit.bead(mats.tan, head, [side * 0.044, 0.064, hr * 0.68], [0.016, 0.011, 0.01]);
	}

	const earSplay = 0.16;
	const ears: Group[] = [];
	for (const side of [1, -1]) {
		const ear = kit.group(head, {
			position: [side * hr * 0.82, hr * 0.42, -0.012],
			rotation: [0.05, 0, side * earSplay],
		});
		kit.ball(
			mats.ear,
			ear,
			[side * 0.018, -variation.earLength * 0.52, 0],
			[0.026, variation.earLength * 0.62, variation.earWidth],
			[0, 0, side * 0.08],
		);
		ears.push(ear);
	}
	const [earL, earR] = ears as [Group, Group];

	// ----- legs -----
	// Each pair hangs from a hinge group (identity rotation at rest) so tricks can tuck or plant them.
	const legR = variation.legRadius;
	const pawMat = hasTan ? mats.tan : mats.coat;
	const frontLegs: Object3D[] = [];
	const rearLegs: Object3D[] = [];
	let frontPaws: [Vector3, Vector3] | null = null;
	const frontHinge = frontLegHinge(pose);
	const rearHinge = rearLegHinge(pose);
	const frontLegRoot = kit.group(dog, { position: frontHinge }, 'front-legs');
	const rearLegRoot = kit.group(dog, { position: rearHinge }, 'rear-legs');
	const inFront = (p: Vec3): Vec3 => [p[0] - frontHinge[0], p[1] - frontHinge[1], p[2] - frontHinge[2]];
	const inRear = (p: Vec3): Vec3 => [p[0] - rearHinge[0], p[1] - rearHinge[1], p[2] - rearHinge[2]];
	if (pose.frontLeg) {
		const { top, paw } = pose.frontLeg;
		for (const [t, p] of [
			[top, paw],
			[mirror(top), mirror(paw)],
		] as const) {
			frontLegs.push(kit.limb(mats.coat, frontLegRoot, inFront(t), inFront(p), legR, 8));
			frontLegs.push(
				kit.ball(pawMat, frontLegRoot, inFront([p[0], p[1], p[2] + 0.012]), [legR * 1.15, legR * 0.78, legR * 1.4]),
			);
		}
		frontPaws = [v(paw), v(mirror(paw))];
	} else if (pose.kind === 'curl' && pose.haunch) {
		const p = pose.haunch.paw;
		frontLegs.push(kit.ball(pawMat, frontLegRoot, inFront(p), [legR * 1.2, legR * 0.8, legR * 1.4]));
		frontLegs.push(
			kit.ball(pawMat, frontLegRoot, inFront([p[0] + 0.075, p[1], p[2] + 0.01]), [legR * 1.2, legR * 0.8, legR * 1.4]),
		);
	}
	if (pose.rearLeg) {
		const { top, paw } = pose.rearLeg;
		for (const [t, p] of [
			[top, paw],
			[mirror(top), mirror(paw)],
		] as const) {
			rearLegs.push(kit.ball(mats.coat, rearLegRoot, inRear([t[0], t[1] + 0.03, t[2]]), [0.05, 0.065, 0.07]));
			rearLegs.push(kit.limb(mats.coat, rearLegRoot, inRear(t), inRear(p), legR, 8));
			rearLegs.push(
				kit.ball(pawMat, rearLegRoot, inRear([p[0], p[1], p[2] + 0.012]), [legR * 1.15, legR * 0.78, legR * 1.4]),
			);
		}
	}
	if (pose.haunch) {
		const sides = pose.kind === 'curl' ? [pose.haunch.thigh] : [pose.haunch.thigh, mirror(pose.haunch.thigh)];
		sides.forEach((thigh, i) => {
			rearLegs.push(kit.ball(mats.coat, rearLegRoot, inRear(thigh), [0.05, 0.068, 0.085]));
			if (pose.kind === 'curl' || !pose.haunch) return;
			const paw = i === 0 ? pose.haunch.paw : mirror(pose.haunch.paw);
			const knee = inRear([thigh[0], thigh[1] - 0.03, thigh[2] + 0.03]);
			rearLegs.push(kit.limb(mats.coat, rearLegRoot, knee, inRear(paw), legR * 0.95, 8));
			rearLegs.push(
				kit.ball(pawMat, rearLegRoot, inRear([paw[0], paw[1], paw[2] + 0.01]), [legR * 1.1, legR * 0.72, legR * 1.6]),
			);
		});
	}

	// ----- tail -----
	const tailLen = variation.tailLength;
	const tail = kit.group(dog, { position: pose.tailBase, rotation: [0, pose.tailYaw, 0] }, 'tail');
	const tilt = kit.group(tail, { rotation: [-(Math.PI / 2 - pose.tailElevation), 0, 0] });
	kit.ball(mats.coat, tilt, [0, 0, 0], 0.03);
	const seg1 = 0.1 * tailLen;
	const seg2 = 0.09 * tailLen;
	kit.mesh(
		kit.geometry('tail-1', () => new CylinderGeometry(0.021, 0.03, 1, 10)),
		mats.coat,
		tilt,
		{
			position: [0, seg1 / 2, 0],
			scale: [1, seg1, 1],
		},
	);
	const tailMid = kit.group(tilt, { position: [0, seg1, 0], rotation: [0.15, 0, 0] }, 'tail-mid');
	kit.bead(mats.coat, tailMid, [0, 0, 0], 0.021);
	kit.mesh(
		kit.geometry('tail-2', () => new CylinderGeometry(0.007, 0.021, 1, 10)),
		mats.ear,
		tailMid,
		{
			position: [0, seg2 / 2, 0],
			scale: [1, seg2, 1],
		},
	);
	kit.bead(mats.ear, tailMid, [0, seg2, 0], 0.007);
	const tailTip = kit.group(tailMid, { position: [0, seg2, 0] }, 'tail-tip');

	return {
		pose,
		variation,
		materials: mats,
		root,
		props,
		hop,
		trick,
		ground,
		dog,
		torso,
		torsoHalfLength,
		bodyRadius: bodyR,
		neck,
		neckRadius,
		headBase,
		head,
		headRadius: hr,
		mouth: [0, -0.085, 0.07 + snoutLen * 0.75],
		jaw,
		mouthParts,
		nose,
		tongue,
		eyes,
		eyeShines,
		earL,
		earR,
		earSplay,
		tail,
		tailYaw: pose.tailYaw,
		tailMid,
		tailTip,
		frontLegs,
		rearLegs,
		frontLegRoot,
		rearLegRoot,
		frontPaws,
	};
}

/** Shoulder hinge for the front legs (midline, at the top of the legs). */
function frontLegHinge(pose: PoseSpec): Vec3 {
	if (pose.frontLeg) return [0, pose.frontLeg.top[1], pose.frontLeg.top[2]];
	return [0, 0, 0];
}

/** Hip hinge for the rear legs: top of standing legs, or the thighs when sitting / lying. */
function rearLegHinge(pose: PoseSpec): Vec3 {
	if (pose.rearLeg) return [0, pose.rearLeg.top[1], pose.rearLeg.top[2]];
	if (pose.haunch && pose.kind !== 'curl') return [0, pose.haunch.thigh[1], pose.haunch.thigh[2]];
	return [0, 0, 0];
}

function addTorsoPatches(
	kit: Kit,
	torso: Group,
	mats: DogMaterials,
	bodyR: number,
	halfLength: number,
	rand: () => number,
): void {
	if (!mats.patch) return;
	const normal = new Vector3();
	const forward = new Vector3(0, 0, 1);
	for (let i = 0; i < 9; i += 1) {
		const z = (rand() * 2 - 1) * halfLength * 0.95;
		const angle = (rand() * 2 - 1) * 1.6; // around the top of the back
		normal.set(Math.sin(angle), Math.cos(angle), 0);
		const size = 0.03 + rand() * 0.03;
		const mesh = kit.bead(
			i % 3 === 2 && mats.patchAlt ? mats.patchAlt : mats.patch,
			torso,
			[normal.x * bodyR * 0.93, normal.y * bodyR * 0.93, z],
			[size, size * (0.8 + rand() * 0.5), 0.018],
		);
		mesh.quaternion.setFromUnitVectors(forward, normal);
	}
}
