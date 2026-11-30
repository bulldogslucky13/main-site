import {
	AdditiveBlending,
	BoxGeometry,
	BufferAttribute,
	BufferGeometry,
	Color,
	CylinderGeometry,
	DoubleSide,
	ExtrudeGeometry,
	Group,
	IcosahedronGeometry,
	InstancedMesh,
	Matrix4,
	Mesh,
	MeshBasicMaterial,
	MeshStandardMaterial,
	Object3D,
	Path,
	Shape,
	SphereGeometry,
	Sprite,
	SpriteMaterial,
	TorusGeometry,
	Vector3,
} from 'three';
import {
	CELLS,
	COL_PITCH,
	CUBBY_DEPTH,
	FRAME_BOTTOM_Y,
	FRAME_DEPTH,
	FRAME_H,
	FRAME_TOP_Y,
	GRID_W,
	HOUSE_W,
	PLINTH_H,
	ROOF_APEX_Y,
	ROOF_FRONT_Z,
	ROOF_H,
	ROOF_W,
	STAR_Y,
} from '~/client/domains/advent/three/scene/layout';
import {
	createCandyStripeTexture,
	createGlowTexture,
	createGrainTexture,
	seeded,
} from '~/client/domains/advent/three/scene/textures';

export interface House {
	group: Group;
	/** Positions for the string lights draped on the house. */
	lightPositions: Vector3[];
	update(elapsed: number, motion: boolean): void;
}

const ROOF_BACK_Z = -CUBBY_DEPTH - 0.28;

function rect(path: Path | Shape, left: number, bottom: number, right: number, top: number) {
	path.moveTo(left, bottom);
	path.lineTo(right, bottom);
	path.lineTo(right, top);
	path.lineTo(left, top);
	path.lineTo(left, bottom);
}

/** The red lacquered door frame with 25 openings. Caps are the painted face, sides are gold trim. */
function createFrame(): Mesh {
	const shape = new Shape();
	rect(shape, -HOUSE_W / 2, FRAME_BOTTOM_Y, HOUSE_W / 2, FRAME_TOP_Y);
	for (const cell of CELLS) {
		const hole = new Path();
		rect(hole, cell.left, cell.bottom, cell.right, cell.top);
		shape.holes.push(hole);
	}
	const bevel = 0.025;
	const geometry = new ExtrudeGeometry(shape, {
		depth: FRAME_DEPTH,
		bevelEnabled: true,
		bevelThickness: bevel,
		bevelSize: bevel,
		bevelOffset: -bevel,
		bevelSegments: 2,
		curveSegments: 1,
	});
	geometry.translate(0, 0, -FRAME_DEPTH);
	const face = new MeshStandardMaterial({ color: '#9b1e26', roughness: 0.45, map: createGrainTexture() });
	const trim = new MeshStandardMaterial({
		color: '#d6a24a',
		roughness: 0.35,
		metalness: 0.35,
		emissive: '#4a2a06',
		emissiveIntensity: 0.6,
	});
	return new Mesh(geometry, [face, trim]);
}

/** All 25 cubby interiors merged into one unlit, vertex-colored mesh that reads as warm lantern light. */
function createCubbies(): Mesh {
	const positions: number[] = [];
	const colors: number[] = [];
	const color = new Color();
	const front = -FRAME_DEPTH + 0.005;
	const back = -CUBBY_DEPTH;
	const deep = new Color('#5c2a10');
	const mid = new Color('#c27a32');
	const bright = new Color('#ffd889');
	const glow = new Color('#ffeeb8');

	const pushVertex = (x: number, y: number, z: number, c: Color) => {
		positions.push(x, y, z);
		colors.push(c.r, c.g, c.b);
	};
	const quad = (a: number[], b: number[], c: number[], d: number[], ca: Color, cb: Color, cc: Color, cd: Color) => {
		const [ax = 0, ay = 0, az = 0] = a;
		const [bx = 0, by = 0, bz = 0] = b;
		const [cx = 0, cy = 0, cz = 0] = c;
		const [dx = 0, dy = 0, dz = 0] = d;
		pushVertex(ax, ay, az, ca);
		pushVertex(bx, by, bz, cb);
		pushVertex(cx, cy, cz, cc);
		pushVertex(ax, ay, az, ca);
		pushVertex(cx, cy, cz, cc);
		pushVertex(dx, dy, dz, cd);
	};

	for (const cell of CELLS) {
		const { left: l, right: r, bottom: b, top: t, cx, cy } = cell;
		const isChristmas = cell.day === 25;
		const center = isChristmas ? glow : bright;
		const edge = color.copy(mid).lerp(center, 0.25).clone();
		// Back wall as four quads around a bright center vertex.
		quad([l, b, back], [cx, b, back], [cx, cy, back], [l, cy, back], mid, edge, center, edge);
		quad([cx, b, back], [r, b, back], [r, cy, back], [cx, cy, back], edge, mid, edge, center);
		quad([cx, cy, back], [r, cy, back], [r, t, back], [cx, t, back], center, edge, mid, edge);
		quad([l, cy, back], [cx, cy, back], [cx, t, back], [l, t, back], edge, center, edge, mid);
		// Floor, ceiling and sides fade from warm at the back to dark at the opening.
		quad([l, b, front], [r, b, front], [r, b, back], [l, b, back], deep, deep, mid, mid);
		quad([l, t, back], [r, t, back], [r, t, front], [l, t, front], mid, mid, deep, deep);
		quad([l, b, back], [l, t, back], [l, t, front], [l, b, front], mid, mid, deep, deep);
		quad([r, b, front], [r, t, front], [r, t, back], [r, b, back], deep, deep, mid, mid);
	}
	const geometry = new BufferGeometry();
	geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
	geometry.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3));
	return new Mesh(geometry, new MeshBasicMaterial({ vertexColors: true, side: DoubleSide }));
}

function createBody(): Group {
	const group = new Group();
	const wood = new MeshStandardMaterial({ color: '#7d1820', roughness: 0.6 });
	const hidden = new MeshBasicMaterial({ visible: false });
	const depth = CUBBY_DEPTH + 0.1;
	const body = new Mesh(new BoxGeometry(HOUSE_W - 0.04, FRAME_H - 0.02, depth), [
		wood,
		wood,
		wood,
		wood,
		hidden,
		wood,
	]);
	body.position.set(0, FRAME_BOTTOM_Y + FRAME_H / 2, -depth / 2);
	group.add(body);

	const plinth = new Mesh(
		new BoxGeometry(HOUSE_W + 0.24, PLINTH_H, depth + 0.3),
		new MeshStandardMaterial({ color: '#3f2216', roughness: 0.8 }),
	);
	plinth.position.set(0, PLINTH_H / 2, -depth / 2 + 0.15);
	group.add(plinth);

	// Gold band where the frame meets the plinth.
	const band = new Mesh(
		new BoxGeometry(HOUSE_W + 0.12, 0.06, 0.12),
		new MeshStandardMaterial({ color: '#d9a548', metalness: 0.4, roughness: 0.35, emissive: '#4a2a06' }),
	);
	band.position.set(0, PLINTH_H + 0.01, 0.02);
	group.add(band);
	return group;
}

/** Candy-cane striped pillars on the outer corners of the frame, with gold finials. */
function createPillars(): Group {
	const group = new Group();
	const stripe = createCandyStripeTexture();
	const height = FRAME_H + 0.05;
	stripe.repeat.set(1, height / 0.55);
	const material = new MeshStandardMaterial({ map: stripe, roughness: 0.35 });
	const geometry = new CylinderGeometry(0.085, 0.085, height, 20, 1);
	const finialGeometry = new SphereGeometry(0.12, 16, 12);
	const finialMaterial = new MeshStandardMaterial({
		color: '#f0c25a',
		metalness: 0.5,
		roughness: 0.3,
		emissive: '#5a3a08',
	});
	for (const side of [-1, 1]) {
		const pillar = new Mesh(geometry, material);
		pillar.position.set(side * (HOUSE_W / 2 - 0.1), FRAME_BOTTOM_Y + height / 2 - 0.02, 0.06);
		group.add(pillar);
		const finial = new Mesh(finialGeometry, finialMaterial);
		finial.position.set(side * (HOUSE_W / 2 - 0.1), PLINTH_H + 0.02, 0.08);
		finial.scale.set(1, 0.7, 1);
		group.add(finial);
	}
	return group;
}

function createRoof(): Group {
	const group = new Group();
	const shape = new Shape();
	shape.moveTo(-ROOF_W / 2, 0);
	shape.lineTo(ROOF_W / 2, 0);
	shape.lineTo(0, ROOF_H);
	shape.lineTo(-ROOF_W / 2, 0);
	const depth = ROOF_FRONT_Z - ROOF_BACK_Z;
	const geometry = new ExtrudeGeometry(shape, { depth, bevelEnabled: false });
	const gable = new MeshStandardMaterial({ color: '#1d5a3b', roughness: 0.7 });
	const slopes = new MeshStandardMaterial({ color: '#5a1a1e', roughness: 0.8 });
	const roof = new Mesh(geometry, [gable, slopes]);
	roof.position.set(0, FRAME_TOP_Y, ROOF_BACK_Z);
	group.add(roof);

	// Gold trim inset on the gable: an outer triangle with the same triangle offset inward as a hole.
	const slope = ROOF_H / (ROOF_W / 2);
	const trimBase = 0.2;
	const outerHalf = ROOF_W / 2 - 0.5;
	const outerApex = trimBase + outerHalf * slope;
	const trimWidth = 0.05;
	const innerBase = trimBase + trimWidth;
	const innerApex = outerApex - trimWidth * Math.sqrt(1 + slope * slope);
	const innerHalf = (innerApex - innerBase) / slope;
	const trimShape = new Shape();
	trimShape.moveTo(-outerHalf, trimBase);
	trimShape.lineTo(outerHalf, trimBase);
	trimShape.lineTo(0, outerApex);
	trimShape.lineTo(-outerHalf, trimBase);
	const hole = new Path();
	hole.moveTo(-innerHalf, innerBase);
	hole.lineTo(0, innerApex);
	hole.lineTo(innerHalf, innerBase);
	hole.lineTo(-innerHalf, innerBase);
	trimShape.holes.push(hole);
	const trim = new Mesh(
		new ExtrudeGeometry(trimShape, { depth: 0.02, bevelEnabled: false }),
		new MeshStandardMaterial({ color: '#e0ad50', metalness: 0.4, roughness: 0.35, emissive: '#4a2a06' }),
	);
	trim.position.set(0, FRAME_TOP_Y, ROOF_FRONT_Z);
	group.add(trim);

	// Snow blanket over the roof with soft icicle-like drips over the gable.
	const snowShape = new Shape();
	const over = 0.14;
	const eaveY = -0.1;
	const apexY = ROOF_H + 0.17;
	const thickness = 0.24;
	const leftX = -ROOF_W / 2 - over;
	snowShape.moveTo(leftX, eaveY);
	snowShape.quadraticCurveTo(-ROOF_W / 4 - 0.05, ROOF_H / 2 + 0.2, 0, apexY);
	snowShape.quadraticCurveTo(ROOF_W / 4 + 0.05, ROOF_H / 2 + 0.2, -leftX, eaveY);
	const rand = seeded(8);
	const samples = 44;
	for (let i = 0; i <= samples; i += 1) {
		// Walk back along the underside from right eave to left eave.
		const u = i / samples;
		const x = -leftX + (leftX * 2 * u);
		const along = 1 - Math.abs(x) / -leftX;
		const topY = eaveY + along * (apexY - eaveY);
		const drip = Math.pow(Math.max(0, Math.sin(u * Math.PI * 13 + rand() * 0.6)), 3) * (0.07 + rand() * 0.09);
		snowShape.lineTo(x, topY - thickness - drip);
	}
	snowShape.lineTo(leftX, eaveY);
	const snowGeometry = new ExtrudeGeometry(snowShape, {
		depth: depth + 0.1,
		bevelEnabled: true,
		bevelThickness: 0.05,
		bevelSize: 0.04,
		bevelSegments: 3,
		curveSegments: 16,
	});
	const snow = new Mesh(
		snowGeometry,
		new MeshStandardMaterial({ color: '#f5f8ff', roughness: 0.9, emissive: '#2a3768', emissiveIntensity: 0.35 }),
	);
	snow.position.set(0, FRAME_TOP_Y, ROOF_BACK_Z - 0.05);
	group.add(snow);
	return group;
}

function createStar(): { group: Group; star: Mesh; glow: Sprite; rays: Sprite } {
	const group = new Group();
	const shape = new Shape();
	const outer = 0.5;
	const inner = 0.22;
	for (let i = 0; i < 10; i += 1) {
		const radius = i % 2 === 0 ? outer : inner;
		const angle = Math.PI / 2 + (i * Math.PI) / 5;
		const x = Math.cos(angle) * radius;
		const y = Math.sin(angle) * radius;
		if (i === 0) {
			shape.moveTo(x, y);
		} else {
			shape.lineTo(x, y);
		}
	}
	const geometry = new ExtrudeGeometry(shape, {
		depth: 0.08,
		bevelEnabled: true,
		bevelThickness: 0.06,
		bevelSize: 0.04,
		bevelSegments: 2,
	});
	geometry.center();
	const star = new Mesh(
		geometry,
		new MeshStandardMaterial({
			color: '#ffd76a',
			emissive: '#ffb21e',
			emissiveIntensity: 1.1,
			metalness: 0.3,
			roughness: 0.3,
		}),
	);
	group.add(star);

	const glowTexture = createGlowTexture();
	const glow = new Sprite(
		new SpriteMaterial({
			map: glowTexture,
			color: '#ffcf6b',
			transparent: true,
			depthWrite: false,
			blending: AdditiveBlending,
			opacity: 0.85,
		}),
	);
	glow.scale.set(2.6, 2.6, 1);
	glow.position.z = -0.1;
	group.add(glow);

	const rays = new Sprite(
		new SpriteMaterial({
			map: glowTexture,
			color: '#fff1c0',
			transparent: true,
			depthWrite: false,
			blending: AdditiveBlending,
			opacity: 0.4,
		}),
	);
	rays.scale.set(5.5, 0.35, 1);
	rays.position.z = -0.12;
	group.add(rays);

	// Small gold post connecting the star to the roof ridge.
	const post = new Mesh(
		new CylinderGeometry(0.03, 0.04, STAR_Y - ROOF_APEX_Y, 8),
		new MeshStandardMaterial({ color: '#d9a548', metalness: 0.5, roughness: 0.4 }),
	);
	post.position.set(0, -(STAR_Y - ROOF_APEX_Y) / 2 - 0.1, -0.1);
	group.add(post);

	group.position.set(0, STAR_Y, ROOF_FRONT_Z - 0.35);
	return { group, star, glow, rays };
}

interface Decorations {
	group: Group;
	lightPositions: Vector3[];
}

/** Evergreen garland swags along the eave, a wreath on the gable, bows, berries and baubles. */
function createDecorations(): Decorations {
	const group = new Group();
	const rand = seeded(19);
	const leafTransforms: Matrix4[] = [];
	const baubleTransforms: { matrix: Matrix4; color: string }[] = [];
	const lightPositions: Vector3[] = [];
	const dummy = new Object3D();

	const addLeaf = (x: number, y: number, z: number, size: number) => {
		dummy.position.set(x, y, z);
		dummy.rotation.set(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI);
		dummy.scale.setScalar(size * (0.75 + rand() * 0.5));
		dummy.updateMatrix();
		leafTransforms.push(dummy.matrix.clone());
	};
	const addBauble = (x: number, y: number, z: number, sx: number, sy: number, sz: number, color: string) => {
		dummy.position.set(x, y, z);
		dummy.rotation.set(0, 0, 0);
		dummy.scale.set(sx, sy, sz);
		dummy.updateMatrix();
		baubleTransforms.push({ matrix: dummy.matrix.clone(), color });
	};
	const addBow = (x: number, y: number, z: number, scale: number) => {
		addBauble(x - 0.085 * scale, y + 0.01 * scale, z, 0.09 * scale, 0.06 * scale, 0.04 * scale, '#c3152a');
		addBauble(x + 0.085 * scale, y + 0.01 * scale, z, 0.09 * scale, 0.06 * scale, 0.04 * scale, '#c3152a');
		addBauble(x - 0.04 * scale, y - 0.09 * scale, z, 0.03 * scale, 0.09 * scale, 0.025 * scale, '#a80f22');
		addBauble(x + 0.04 * scale, y - 0.09 * scale, z, 0.03 * scale, 0.09 * scale, 0.025 * scale, '#a80f22');
		addBauble(x, y, z + 0.02 * scale, 0.045 * scale, 0.045 * scale, 0.045 * scale, '#e0293d');
	};

	// Garland swags hanging from the eave, one per column.
	const eaveY = FRAME_TOP_Y - 0.03;
	const z = ROOF_FRONT_Z + 0.03;
	const anchors: number[] = [-HOUSE_W / 2 + 0.06];
	let x = -GRID_W / 2;
	COL_PITCH.forEach((width, index) => {
		x += width;
		if (index < COL_PITCH.length - 1) {
			anchors.push(x);
		}
	});
	anchors.push(HOUSE_W / 2 - 0.06);
	const sag = 0.17;
	const ornamentColors = ['#f2c14e', '#c3152a', '#f2c14e', '#e8eef9'];
	for (let swag = 0; swag < anchors.length - 1; swag += 1) {
		const x0 = anchors[swag] ?? 0;
		const x1 = anchors[swag + 1] ?? 0;
		const leaves = 30;
		for (let i = 0; i <= leaves; i += 1) {
			const u = i / leaves;
			const lx = x0 + (x1 - x0) * u;
			const ly = eaveY - Math.sin(u * Math.PI) * sag;
			addLeaf(lx + (rand() - 0.5) * 0.05, ly + (rand() - 0.5) * 0.06, z + (rand() - 0.5) * 0.06, 0.075);
		}
		for (let i = 1; i <= 3; i += 1) {
			const u = i / 4;
			addBauble(
				x0 + (x1 - x0) * u,
				eaveY - Math.sin(u * Math.PI) * sag - 0.06,
				z + 0.05,
				0.042,
				0.042,
				0.042,
				ornamentColors[(swag + i) % ornamentColors.length] ?? '#f2c14e',
			);
		}
		const bulbs = 6;
		for (let i = 0; i < bulbs; i += 1) {
			const u = (i + 0.5) / bulbs;
			lightPositions.push(new Vector3(x0 + (x1 - x0) * u, eaveY - Math.sin(u * Math.PI) * sag * 0.85 + 0.01, z + 0.08));
		}
	}
	anchors.forEach((anchorX) => addBow(anchorX, eaveY + 0.02, z + 0.06, 1));

	// Lights along both slopes of the roof, just under the snow line.
	const slopeLights = 15;
	for (let i = 0; i <= slopeLights; i += 1) {
		const u = i / slopeLights;
		const sx = (ROOF_W / 2 + 0.02) * (1 - u);
		// Follow the underside of the snow blanket (see createRoof).
		const along = 1 - sx / (ROOF_W / 2 + 0.14);
		const sy = FRAME_TOP_Y - 0.34 + along * (ROOF_H + 0.27) - 0.07;
		lightPositions.push(new Vector3(-sx, sy, ROOF_FRONT_Z + 0.15));
		if (i !== slopeLights) {
			lightPositions.push(new Vector3(sx, sy, ROOF_FRONT_Z + 0.15));
		}
	}

	// Wreath on the gable.
	const wreathY = FRAME_TOP_Y + ROOF_H * 0.36;
	const wreathZ = ROOF_FRONT_Z + 0.09;
	const wreathRadius = 0.36;
	const ring = new Mesh(
		new TorusGeometry(wreathRadius, 0.09, 8, 28),
		new MeshStandardMaterial({ color: '#174a2e', roughness: 0.9, flatShading: true }),
	);
	ring.position.set(0, wreathY, wreathZ - 0.02);
	group.add(ring);
	const wreathLeaves = 46;
	for (let i = 0; i < wreathLeaves; i += 1) {
		const angle = (i / wreathLeaves) * Math.PI * 2;
		const radius = wreathRadius + (rand() - 0.5) * 0.12;
		addLeaf(Math.cos(angle) * radius, wreathY + Math.sin(angle) * radius, wreathZ + rand() * 0.04, 0.085);
	}
	for (let i = 0; i < 12; i += 1) {
		const angle = (i / 12) * Math.PI * 2 + 0.2;
		const radius = wreathRadius + (rand() - 0.5) * 0.1;
		addBauble(
			Math.cos(angle) * radius,
			wreathY + Math.sin(angle) * radius,
			wreathZ + 0.07,
			0.035,
			0.035,
			0.035,
			i % 3 === 0 ? '#f2c14e' : '#d0182c',
		);
	}
	addBow(0, wreathY - wreathRadius - 0.02, wreathZ + 0.09, 1.7);

	const leafGeometry = new IcosahedronGeometry(1, 0);
	const leafMesh = new InstancedMesh(
		leafGeometry,
		new MeshStandardMaterial({ color: '#ffffff', roughness: 0.85, flatShading: true }),
		leafTransforms.length,
	);
	const greens = ['#1f6a3f', '#185a34', '#2b7c49', '#134a2a'].map((hex) => new Color(hex));
	leafTransforms.forEach((matrix, index) => {
		leafMesh.setMatrixAt(index, matrix);
		leafMesh.setColorAt(index, greens[index % greens.length] ?? new Color('#1f6a3f'));
	});
	leafMesh.instanceMatrix.needsUpdate = true;
	group.add(leafMesh);

	const baubleMesh = new InstancedMesh(
		new SphereGeometry(1, 14, 10),
		new MeshStandardMaterial({ color: '#ffffff', roughness: 0.3, metalness: 0.25, emissive: '#2a0a04' }),
		baubleTransforms.length,
	);
	const baubleColor = new Color();
	baubleTransforms.forEach(({ matrix, color }, index) => {
		baubleMesh.setMatrixAt(index, matrix);
		baubleMesh.setColorAt(index, baubleColor.set(color));
	});
	baubleMesh.instanceMatrix.needsUpdate = true;
	group.add(baubleMesh);

	return { group, lightPositions };
}

export function createHouse(): House {
	const group = new Group();
	group.name = 'advent-house';
	group.add(createBody());
	group.add(createFrame());
	group.add(createCubbies());
	group.add(createPillars());
	group.add(createRoof());
	const { group: decorations, lightPositions } = createDecorations();
	group.add(decorations);
	const { group: starGroup, star, glow, rays } = createStar();
	group.add(starGroup);
	const glowMaterial = glow.material;
	const raysMaterial = rays.material;
	const starMaterial = star.material as MeshStandardMaterial;

	return {
		group,
		lightPositions,
		update(elapsed, motion) {
			if (!motion) {
				starGroup.rotation.y = 0;
				return;
			}
			const pulse = 0.5 + 0.5 * Math.sin(elapsed * 1.8);
			starGroup.rotation.y = Math.sin(elapsed * 0.7) * 0.35;
			starMaterial.emissiveIntensity = 0.9 + pulse * 0.6;
			const glowScale = 2.4 + pulse * 0.6;
			glow.scale.set(glowScale, glowScale, 1);
			glowMaterial.opacity = 0.65 + pulse * 0.3;
			raysMaterial.rotation = Math.sin(elapsed * 0.4) * 0.08;
			raysMaterial.opacity = 0.25 + pulse * 0.25;
		},
	};
}
