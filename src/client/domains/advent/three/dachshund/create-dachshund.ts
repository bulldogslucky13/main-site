import { Box3, Group, Vector3 } from 'three';
import { DACHSHUND_COSTUMES } from '~/client/domains/advent/types';
import type { DachshundCostume, DachshundInstance, DachshundTrick } from '~/client/domains/advent/types';
import { createAnimator } from './animation';
import type { CostumeAnimator } from './animation';
import { buildDog } from './body';
import { COATS, dogVariation } from './coats';
import { COSTUMES } from './costumes';
import { createConvert } from './costumes/types';
import { createRandom, Kit } from './kit';
import { resolvePose } from './poses';
import { resolveTrickVariant } from './tricks';

/** Preferred scale of the design-space dog; shrunk further only when a costume would not fit. */
const DESIGN_SCALE = 0.95;
/** Rest-pose limits inside the 1x1x1 box, leaving room for wagging, flapping and the celebrate hop. */
const MAX_FOOTPRINT = 0.9;
const MAX_HEIGHT = 0.88;

/**
 * Builds one costumed dachshund. The returned group sits on y = 0, faces +Z and fits inside a
 * 1 x 1 x 1 box centred on x/z (including props and animation).
 */
export function createDachshund(costume: DachshundCostume): DachshundInstance {
	const spec = COSTUMES[costume];
	const index = Math.max(0, DACHSHUND_COSTUMES.indexOf(costume));
	const kit = new Kit();
	const pose = resolvePose(spec.pose, spec.tweaks);
	const rig = buildDog(kit, COATS[spec.coat], pose, dogVariation(index), index);

	const animators: CostumeAnimator[] = [];
	spec.build({
		kit,
		rig,
		rand: createRandom(index * 31337 + 11),
		animate: (animator) => animators.push(animator),
		convert: createConvert(rig),
	});

	const animator = createAnimator(rig, animators, {
		seed: index + 1,
		sleepy: spec.sleepy ?? false,
		calm: spec.calm ?? false,
		tongue: !spec.mouthBusy,
		tricks: spec.tricks,
	});
	// settle into the first animated frame, then fit that pose (with neutral breathing, the lowest the
	// torso ever reaches) into the unit box
	animator.update(0, 0);
	animator.neutralBreath();
	animator.calibrateFloor();
	fitToUnitBox(rig.root);
	animator.update(0, 0);

	const group = new Group();
	group.name = `dachshund-${costume}`;
	group.add(rig.root);

	let disposed = false;
	return {
		group,
		update: (elapsed, delta) => {
			if (!disposed) animator.update(elapsed, delta);
		},
		celebrate: () => {
			if (!disposed) animator.celebrate();
		},
		perform: (trick) => (disposed ? 0 : animator.perform(trick)),
		dispose: () => {
			if (disposed) return;
			disposed = true;
			group.removeFromParent();
			kit.dispose();
		},
	};
}

/**
 * What a costume's dog plays for `trick`: the trick itself, or the closest cute equivalent its pose allows
 * (e.g. 'yawn' for a sleeping pup's bark). For review tools.
 */
export function dachshundTrickName(costume: DachshundCostume, trick: DachshundTrick): string {
	const spec = COSTUMES[costume];
	return resolveTrickVariant(trick, {
		pose: spec.pose,
		sleepy: spec.sleepy ?? false,
		calm: spec.calm ?? false,
		mouthBusy: spec.mouthBusy ?? false,
		style: spec.tricks ?? {},
	}).name;
}

function fitToUnitBox(root: Group): void {
	root.updateMatrixWorld(true);
	const box = new Box3().setFromObject(root, true);
	const size = box.getSize(new Vector3());
	const scale = Math.min(
		DESIGN_SCALE,
		MAX_FOOTPRINT / Math.max(size.x, 1e-3),
		MAX_FOOTPRINT / Math.max(size.z, 1e-3),
		MAX_HEIGHT / Math.max(size.y, 1e-3),
	);
	const center = box.getCenter(new Vector3());
	root.scale.setScalar(scale);
	root.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
	root.updateMatrixWorld(true);
}
