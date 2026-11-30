import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, Points, ShaderMaterial, Vector3 } from 'three';
import { seeded } from '~/client/domains/advent/three/scene/textures';

const DURATION = 1.8;

const vertexShader = /* glsl */ `
	uniform float uAge;
	uniform float uScale;
	uniform float uSize;
	uniform vec3 uOrigin;
	attribute vec3 aVelocity;
	attribute vec3 aColor;
	attribute float aSeed;
	varying vec3 vColor;
	varying float vAlpha;
	varying float vSpin;
	void main() {
		float t = uAge * (0.75 + aSeed * 0.5);
		float drag = 1.0 - exp(-t * 2.6);
		vec3 p = uOrigin + aVelocity * drag / 2.6;
		p.y -= 0.35 * t * t;
		p.x += sin(t * 6.0 + aSeed * 30.0) * 0.04 * t;
		vec4 mv = modelViewMatrix * vec4(p, 1.0);
		vAlpha = (1.0 - smoothstep(0.75, 1.6, t)) * smoothstep(0.0, 0.05, t);
		vColor = aColor;
		vSpin = aSeed * 6.2831 + t * 4.0;
		gl_PointSize = (0.07 + aSeed * 0.11) * uSize * uScale * (1.1 - 0.4 * t) / -mv.z;
		gl_Position = projectionMatrix * mv;
	}
`;

const fragmentShader = /* glsl */ `
	varying vec3 vColor;
	varying float vAlpha;
	varying float vSpin;
	void main() {
		vec2 p = gl_PointCoord - 0.5;
		float c = cos(vSpin);
		float s = sin(vSpin);
		p = mat2(c, -s, s, c) * p;
		float d = length(p) * 2.0;
		// Four-point sparkle: a bright core plus two thin crossed rays.
		float rays = max(smoothstep(0.08, 0.0, abs(p.x)) * smoothstep(1.0, 0.1, d),
			smoothstep(0.08, 0.0, abs(p.y)) * smoothstep(1.0, 0.1, d));
		float core = smoothstep(0.45, 0.0, d);
		float alpha = max(rays, core) * vAlpha;
		if (alpha < 0.01) discard;
		gl_FragColor = vec4(mix(vColor, vec3(1.0), core * 0.5), alpha);
		#include <colorspace_fragment>
	}
`;

export interface SparkleBurst {
	points: Points;
	fire(origin: Vector3): void;
	update(delta: number): void;
	setScale(scale: number): void;
}

export interface SparkleBurstOptions {
	count?: number;
	/** Multiplies how far the sparkles fly (1 = the full door-opening burst). */
	spread?: number;
	/** Multiplies the sparkle size. */
	size?: number;
	seed?: number;
}

/** A one-shot burst of gold, red, green and white sparkles. Reused for every door. */
export function createSparkleBurst({
	count = 140,
	spread = 1,
	size = 1,
	seed = 77,
}: SparkleBurstOptions = {}): SparkleBurst {
	const rand = seeded(seed);
	const palette = ['#ffd45c', '#ffe9a8', '#ff4d4d', '#5fe08a', '#ffffff', '#ffc23d'].map((hex) => new Color(hex));
	const positions = new Float32Array(count * 3);
	const velocity = new Float32Array(count * 3);
	const colors = new Float32Array(count * 3);
	const seeds = new Float32Array(count);
	for (let i = 0; i < count; i += 1) {
		// Mostly forward (toward the camera) and upward, like a little fountain from the cubby.
		const theta = rand() * Math.PI * 2;
		const up = rand() * 0.9 + 0.1;
		const speed = (1.2 + rand() * 2.6) * spread;
		velocity[i * 3] = Math.cos(theta) * speed * 0.9;
		velocity[i * 3 + 1] = (up * 1.3 + 0.2) * speed * 0.75;
		velocity[i * 3 + 2] = (0.6 + rand() * 0.8) * speed * 0.55;
		const color = palette[i % palette.length] ?? new Color('#ffffff');
		colors[i * 3] = color.r;
		colors[i * 3 + 1] = color.g;
		colors[i * 3 + 2] = color.b;
		seeds[i] = rand();
	}
	const geometry = new BufferGeometry();
	geometry.setAttribute('position', new BufferAttribute(positions, 3));
	geometry.setAttribute('aVelocity', new BufferAttribute(velocity, 3));
	geometry.setAttribute('aColor', new BufferAttribute(colors, 3));
	geometry.setAttribute('aSeed', new BufferAttribute(seeds, 1));
	const material = new ShaderMaterial({
		uniforms: {
			uAge: { value: 0 },
			uScale: { value: 1 },
			uSize: { value: size },
			uOrigin: { value: new Vector3() },
		},
		vertexShader,
		fragmentShader,
		transparent: true,
		depthWrite: false,
		blending: AdditiveBlending,
	});
	const points = new Points(geometry, material);
	points.frustumCulled = false;
	points.visible = false;
	points.renderOrder = 10;
	const uniforms = material.uniforms as {
		uAge: { value: number };
		uScale: { value: number };
		uOrigin: { value: Vector3 };
	};
	let age = DURATION;

	return {
		points,
		fire(origin) {
			uniforms.uOrigin.value.copy(origin);
			age = 0;
			uniforms.uAge.value = 0;
			points.visible = true;
		},
		update(delta) {
			if (age >= DURATION) {
				return;
			}
			age += delta;
			uniforms.uAge.value = age;
			if (age >= DURATION) {
				points.visible = false;
			}
		},
		setScale(scale) {
			uniforms.uScale.value = scale;
		},
	};
}
