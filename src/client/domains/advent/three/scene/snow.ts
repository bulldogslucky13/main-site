import { BufferAttribute, BufferGeometry, NormalBlending, Points, ShaderMaterial } from 'three';
import { seeded } from '~/client/domains/advent/three/scene/textures';

const vertexShader = /* glsl */ `
	uniform float uTime;
	uniform float uScale;
	uniform float uSize;
	uniform vec3 uBoxMin;
	uniform vec3 uBoxSize;
	uniform float uSpeed;
	attribute vec4 aSeed;
	varying float vAlpha;
	void main() {
		vec3 p = position;
		float fall = uTime * uSpeed * (0.35 + aSeed.x * 0.45);
		p.y = uBoxMin.y + mod(p.y - uBoxMin.y - fall, uBoxSize.y);
		float sway = uTime * (0.35 + aSeed.y * 0.5) + aSeed.z * 6.2831;
		p.x += sin(sway) * (0.25 + aSeed.w * 0.35);
		p.z += cos(sway * 0.8) * 0.2;
		vec4 mv = modelViewMatrix * vec4(p, 1.0);
		// Fade near the top and bottom of the box so wrap-around is invisible.
		float h = (p.y - uBoxMin.y) / uBoxSize.y;
		vAlpha = smoothstep(0.0, 0.06, h) * smoothstep(1.0, 0.85, h) * (0.55 + aSeed.w * 0.45);
		gl_PointSize = uSize * (0.45 + aSeed.x * 0.75) * uScale / -mv.z;
		gl_Position = projectionMatrix * mv;
	}
`;

const fragmentShader = /* glsl */ `
	varying float vAlpha;
	void main() {
		float d = length(gl_PointCoord - 0.5) * 2.0;
		float alpha = smoothstep(1.0, 0.25, d) * vAlpha;
		if (alpha < 0.01) discard;
		gl_FragColor = vec4(0.96, 0.98, 1.0, alpha);
	}
`;

export interface SnowFall {
	points: Points;
	update(elapsed: number): void;
	setScale(scale: number): void;
	setMotion(enabled: boolean): void;
}

/** Falling snow, fully animated in the vertex shader. */
export function createSnowFall(count: number): SnowFall {
	const min = { x: -14, y: -0.5, z: -10 };
	const size = { x: 28, y: 18, z: 22 };
	const rand = seeded(42);
	const positions = new Float32Array(count * 3);
	const seeds = new Float32Array(count * 4);
	for (let i = 0; i < count; i += 1) {
		positions[i * 3] = min.x + rand() * size.x;
		positions[i * 3 + 1] = min.y + rand() * size.y;
		positions[i * 3 + 2] = min.z + rand() * size.z;
		seeds[i * 4] = rand();
		seeds[i * 4 + 1] = rand();
		seeds[i * 4 + 2] = rand();
		seeds[i * 4 + 3] = rand();
	}
	const geometry = new BufferGeometry();
	geometry.setAttribute('position', new BufferAttribute(positions, 3));
	geometry.setAttribute('aSeed', new BufferAttribute(seeds, 4));
	const material = new ShaderMaterial({
		uniforms: {
			uTime: { value: 0 },
			uScale: { value: 1 },
			uSize: { value: 0.1 },
			uBoxMin: { value: [min.x, min.y, min.z] },
			uBoxSize: { value: [size.x, size.y, size.z] },
			uSpeed: { value: 1 },
		},
		vertexShader,
		fragmentShader,
		transparent: true,
		depthWrite: false,
		blending: NormalBlending,
	});
	const points = new Points(geometry, material);
	points.frustumCulled = false;
	const uniforms = material.uniforms as {
		uTime: { value: number };
		uScale: { value: number };
		uSpeed: { value: number };
	};
	let motion = 1;
	let time = 0;
	let last = 0;
	return {
		points,
		update(elapsed) {
			// Integrate so changing speed never makes flakes jump.
			time += (elapsed - last) * motion;
			last = elapsed;
			uniforms.uTime.value = time;
		},
		setScale(scale) {
			uniforms.uScale.value = scale;
		},
		setMotion(enabled) {
			motion = enabled ? 1 : 0.3;
		},
	};
}
