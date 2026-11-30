import { Vector3 } from 'three';
import type { Object3D } from 'three';
import type { CostumeAnimator } from '~/client/domains/advent/three/dachshund/animation';
import type { DogRig } from '~/client/domains/advent/three/dachshund/body';
import type { CoatId } from '~/client/domains/advent/three/dachshund/coats';
import type { Kit, Vec3 } from '~/client/domains/advent/three/dachshund/kit';
import type { PoseKind, PoseTweaks } from '~/client/domains/advent/three/dachshund/poses';
import type { TrickStyle } from '~/client/domains/advent/three/dachshund/tricks';

export interface CostumeContext {
	kit: Kit;
	rig: DogRig;
	/** Deterministic random for this costume. */
	rand: () => number;
	/** Register a per-frame animator. It must not allocate. */
	animate(animator: CostumeAnimator): void;
	/** Convert a point from `from`'s local space into `to`'s local space (rest pose). */
	convert(from: Object3D, point: Vec3, to: Object3D): Vec3;
}

export interface CostumeSpec {
	pose: PoseKind;
	coat: CoatId;
	tweaks?: PoseTweaks;
	/** Eyes closed, slow breathing. */
	sleepy?: boolean;
	/** Quieter idle animation. */
	calm?: boolean;
	/** Something is held in the mouth, so the tongue stays in (and barks become muffled boofs). */
	mouthBusy?: boolean;
	/** How tricks adapt to this costume's props (see TrickStyle). */
	tricks?: TrickStyle;
	build(ctx: CostumeContext): void;
}

export function createConvert(rig: DogRig): CostumeContext['convert'] {
	return (from, point, to) => {
		rig.root.updateWorldMatrix(true, true);
		const p = from.localToWorld(new Vector3(point[0], point[1], point[2]));
		to.worldToLocal(p);
		return [p.x, p.y, p.z];
	};
}
