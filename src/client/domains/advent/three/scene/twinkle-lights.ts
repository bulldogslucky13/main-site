import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, Points, ShaderMaterial, Vector3 } from 'three';

/** Festive bulb colors: warm white, red, gold, green, blue. */
export const BULB_COLORS = ['#ffe9b0', '#ff3b3b', '#ffc23d', '#3ddc6b', '#4d8dff', '#ff7ad1'] as const;

const vertexShader = /* glsl */ `
	uniform float uTime;
	uniform float uScale;
	uniform float uSize;
	uniform float uMotion;
	attribute vec3 aColor;
	attribute float aPhase;
	attribute float aScale;
	varying vec3 vColor;
	varying float vBright;
	void main() {
		vec4 mv = modelViewMatrix * vec4(position, 1.0);
		float speed = 0.8 + fract(aPhase * 7.13) * 1.6;
		float wave = sin(uTime * speed + aPhase * 6.2831);
		// Mostly-on bulbs that dip and sparkle at different rates.
		float twinkle = mix(1.0, 0.45 + 0.55 * smoothstep(-0.6, 0.9, wave), uMotion);
		vBright = twinkle;
		vColor = aColor;
		gl_PointSize = uSize * aScale * uScale * (0.75 + 0.35 * twinkle) / -mv.z;
		gl_Position = projectionMatrix * mv;
	}
`;

const fragmentShader = /* glsl */ `
	varying vec3 vColor;
	varying float vBright;
	void main() {
		vec2 p = gl_PointCoord - 0.5;
		float d = length(p) * 2.0;
		float core = smoothstep(0.42, 0.1, d);
		float halo = exp(-d * d * 3.2) * 0.8;
		float alpha = (core + halo) * vBright;
		if (alpha < 0.01) discard;
		vec3 color = mix(vColor, vec3(1.0), core * 0.65);
		gl_FragColor = vec4(color, min(alpha, 1.0));
		#include <colorspace_fragment>
	}
`;

export interface TwinkleLights {
	points: Points;
	update(elapsed: number): void;
	setScale(scale: number): void;
	setMotion(enabled: boolean): void;
}

/**
 * GPU-animated glowing bulbs (one draw call). Each bulb twinkles on its own phase in the vertex shader,
 * so nothing is touched on the CPU per frame except one time uniform.
 */
export function createTwinkleLights(
	positions: readonly Vector3[],
	options: { size?: number; colors?: readonly string[]; seed?: number; scaleJitter?: number } = {},
): TwinkleLights {
	const count = positions.length;
	const position = new Float32Array(count * 3);
	const color = new Float32Array(count * 3);
	const phase = new Float32Array(count);
	const scale = new Float32Array(count);
	const palette = (options.colors ?? BULB_COLORS).map((hex) => new Color(hex));
	const jitter = options.scaleJitter ?? 0.25;
	let seed = options.seed ?? 1;
	const rand = () => {
		seed = (seed * 16807) % 2147483647;
		return seed / 2147483647;
	};
	positions.forEach((point, index) => {
		position[index * 3] = point.x;
		position[index * 3 + 1] = point.y;
		position[index * 3 + 2] = point.z;
		const bulb = palette[index % palette.length] ?? palette[0] ?? new Color('#ffffff');
		color[index * 3] = bulb.r;
		color[index * 3 + 1] = bulb.g;
		color[index * 3 + 2] = bulb.b;
		phase[index] = rand();
		scale[index] = 1 - jitter / 2 + rand() * jitter;
	});
	const geometry = new BufferGeometry();
	geometry.setAttribute('position', new BufferAttribute(position, 3));
	geometry.setAttribute('aColor', new BufferAttribute(color, 3));
	geometry.setAttribute('aPhase', new BufferAttribute(phase, 1));
	geometry.setAttribute('aScale', new BufferAttribute(scale, 1));

	const material = new ShaderMaterial({
		uniforms: {
			uTime: { value: 0 },
			uScale: { value: 1 },
			uSize: { value: options.size ?? 0.2 },
			uMotion: { value: 1 },
		},
		vertexShader,
		fragmentShader,
		transparent: true,
		depthWrite: false,
		blending: AdditiveBlending,
	});
	const points = new Points(geometry, material);
	points.frustumCulled = false;
	const uniforms = material.uniforms as {
		uTime: { value: number };
		uScale: { value: number };
		uMotion: { value: number };
	};

	return {
		points,
		update(elapsed) {
			uniforms.uTime.value = elapsed;
		},
		setScale(scale) {
			uniforms.uScale.value = scale;
		},
		setMotion(enabled) {
			uniforms.uMotion.value = enabled ? 1 : 0.15;
		},
	};
}
