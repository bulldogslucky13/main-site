import type { AdventAudio, AdventSfx } from '~/client/domains/advent/types';
import type { Arrangement } from './arrangement';
import { arrangeCarol } from './arrangement';
import { CAROLS } from './carols';
import type { MusicSequencer } from './music';
import { TICK_MS, createMusicSequencer } from './music';
import { SFX, SFX_MIN_INTERVAL } from './sfx';
import { createImpulseResponse, createNoiseBuffer } from './synth';
import type { VoicePool } from './voices';
import { createVoicePool } from './voices';

/** Dev/soundcheck extras on top of the public contract. */
export interface AdventAudioEngine extends AdventAudio {
	/** Fade out the current carol and start the next one. */
	nextCarol(): void;
	/** Title of the carol the music is on, or null before audio has been enabled. */
	readonly carolTitle: string | null;
}

const MASTER_LEVEL = 0.8;
/** Music sits quietly under everything; instrument peaks are around 0.2 before this. */
const MUSIC_LEVEL = 0.4;
const SFX_LEVEL = 1;
const MUSIC_REVERB = 0.5;
const SFX_REVERB = 0.16;
const REVERB_RETURN = 0.35;
const MAX_MUSIC_VOICES = 36;
const MAX_SFX_VOICES = 10;
const STORAGE_KEY = 'advent-audio-last-carol';
/** Default key for chimes before any music has been chosen: D major. */
const DEFAULT_TONIC = 2;

interface Graph {
	ctx: AudioContext;
	master: GainNode;
	musicFade: GainNode;
	musicPool: VoicePool;
	sfxPool: VoicePool;
	noise: AudioBuffer;
	sequencer: MusicSequencer;
	nodes: AudioNode[];
}

type ContextCtor = new (options?: AudioContextOptions) => AudioContext;

function noop(): void {
	// Intentionally empty.
}

function getContextCtor(): ContextCtor | null {
	if (typeof window === 'undefined') {
		return null;
	}
	const w = window as unknown as { AudioContext?: ContextCtor; webkitAudioContext?: ContextCtor };
	return w.AudioContext ?? w.webkitAudioContext ?? null;
}

function createContext(): AudioContext | null {
	const Ctor = getContextCtor();
	if (!Ctor) {
		return null;
	}
	try {
		return new Ctor({ latencyHint: 'interactive' });
	} catch {
		try {
			return new Ctor();
		} catch {
			return null;
		}
	}
}

function resumeQuietly(ctx: AudioContext): Promise<void> {
	try {
		const result = ctx.resume() as Promise<void> | undefined;
		return result ? result.catch(noop) : Promise.resolve();
	} catch {
		return Promise.resolve();
	}
}

/** iOS Safari only unlocks output once something has actually played inside a user gesture. */
function playSilentBuffer(ctx: AudioContext): void {
	try {
		const source = ctx.createBufferSource();
		source.buffer = ctx.createBuffer(1, 1, 22050);
		source.connect(ctx.destination);
		source.start(0);
		source.stop(ctx.currentTime + 0.01);
		source.onended = () => {
			try {
				source.disconnect();
			} catch {
				// Already disconnected.
			}
		};
	} catch {
		// Not fatal: resume() alone works everywhere except old iOS.
	}
}

function chooseFirstCarol(count: number): number {
	let first = Math.floor(Math.random() * count);
	try {
		const stored = window.localStorage.getItem(STORAGE_KEY);
		const last = stored === null ? NaN : Number(stored);
		if (Number.isInteger(last) && last >= 0) {
			first = (last + 1) % count;
		}
		window.localStorage.setItem(STORAGE_KEY, String(first));
	} catch {
		// Private mode or storage blocked: random start is fine.
	}
	return first;
}

function buildArrangements(): Arrangement[] {
	const arrangements: Arrangement[] = [];
	for (const score of CAROLS) {
		try {
			arrangements.push(arrangeCarol(score));
		} catch {
			// A malformed tune is skipped rather than breaking the page.
		}
	}
	return arrangements;
}

function buildGraph(ctx: AudioContext): Graph {
	const nodes: AudioNode[] = [];
	const keep = <T extends AudioNode>(node: T): T => {
		nodes.push(node);
		return node;
	};

	// Gentle limiter on the master so stacked sounds never clip.
	const limiter = keep(ctx.createDynamicsCompressor());
	limiter.threshold.value = -14;
	limiter.knee.value = 10;
	limiter.ratio.value = 8;
	limiter.attack.value = 0.003;
	limiter.release.value = 0.2;
	const output = keep(ctx.createGain());
	output.gain.value = 0.9;
	limiter.connect(output);
	output.connect(ctx.destination);

	const master = keep(ctx.createGain());
	master.gain.value = 0;
	master.connect(limiter);

	const reverb = keep(ctx.createConvolver());
	reverb.buffer = createImpulseResponse(ctx);
	const reverbReturn = keep(ctx.createGain());
	reverbReturn.gain.value = REVERB_RETURN;
	reverb.connect(reverbReturn);
	reverbReturn.connect(master);

	const musicIn = keep(ctx.createGain());
	musicIn.gain.value = MUSIC_LEVEL;
	const musicTone = keep(ctx.createBiquadFilter());
	musicTone.type = 'lowpass';
	musicTone.frequency.value = 5200;
	musicTone.Q.value = 0.5;
	const musicFade = keep(ctx.createGain());
	musicFade.gain.value = 0;
	const musicSend = keep(ctx.createGain());
	musicSend.gain.value = MUSIC_REVERB;
	musicIn.connect(musicTone);
	musicTone.connect(musicFade);
	musicFade.connect(master);
	musicFade.connect(musicSend);
	musicSend.connect(reverb);

	const sfxIn = keep(ctx.createGain());
	sfxIn.gain.value = SFX_LEVEL;
	const sfxSend = keep(ctx.createGain());
	sfxSend.gain.value = SFX_REVERB;
	sfxIn.connect(master);
	sfxIn.connect(sfxSend);
	sfxSend.connect(reverb);

	const musicPool = createVoicePool(ctx, musicIn, MAX_MUSIC_VOICES);
	const sfxPool = createVoicePool(ctx, sfxIn, MAX_SFX_VOICES);
	const arrangements = buildArrangements();
	const sequencer = createMusicSequencer(
		ctx,
		musicPool,
		arrangements,
		arrangements.length > 0 ? chooseFirstCarol(arrangements.length) : 0,
		Math.random,
	);

	return { ctx, master, musicFade, musicPool, sfxPool, noise: createNoiseBuffer(ctx), sequencer, nodes };
}

function rampTo(param: AudioParam, ctx: AudioContext, value: number, timeConstant: number, at?: number): void {
	const now = ctx.currentTime;
	param.cancelScheduledValues(now);
	param.setValueAtTime(param.value, now);
	param.setTargetAtTime(value, Math.max(now, at ?? now), timeConstant);
}

export function createAdventAudioEngine(): AdventAudioEngine {
	let enabled = false;
	let disposed = false;
	let musicPaused = false;
	let musicActive = false;
	let graph: Graph | null = null;
	let ticker: ReturnType<typeof setInterval> | null = null;
	let suspendTimer: ReturnType<typeof setTimeout> | null = null;
	let silenceMusicTimer: ReturnType<typeof setTimeout> | null = null;
	let resumePhrase = 0;
	let enableToken = 0;
	let removeUnlockListeners: (() => void) | null = null;
	const lastPlayed: Partial<Record<AdventSfx, number>> = {};

	const clearTimer = (timer: ReturnType<typeof setTimeout> | null) => {
		if (timer !== null) {
			clearTimeout(timer);
		}
		return null;
	};

	const disarmUnlock = () => {
		removeUnlockListeners?.();
		removeUnlockListeners = null;
	};

	/** If the context is still locked (or iOS interrupted it), retry on the visitor's next tap or key. */
	const armUnlock = (ctx: AudioContext) => {
		if (removeUnlockListeners || typeof window === 'undefined' || typeof window.addEventListener !== 'function') {
			return;
		}
		const events = ['pointerdown', 'touchend', 'keydown', 'click'];
		const handler = () => {
			if (!enabled || disposed) {
				disarmUnlock();
				return;
			}
			playSilentBuffer(ctx);
			void resumeQuietly(ctx).then(() => {
				if (ctx.state === 'running') {
					disarmUnlock();
				}
			});
		};
		for (const name of events) {
			window.addEventListener(name, handler, { capture: true, passive: true });
		}
		removeUnlockListeners = () => {
			for (const name of events) {
				window.removeEventListener(name, handler, { capture: true });
			}
		};
	};

	const tick = () => {
		try {
			if (graph && musicActive) {
				graph.sequencer.tick();
				graph.sfxPool.purge();
			}
		} catch {
			// Never let a scheduling hiccup escape a timer.
		}
	};

	const startMusic = (g: Graph, delay: number) => {
		if (musicActive || !enabled || musicPaused || disposed) {
			return;
		}
		silenceMusicTimer = clearTimer(silenceMusicTimer);
		g.musicPool.stopAll(0.02);
		const now = g.ctx.currentTime;
		const start = now + delay;
		const fade = g.musicFade.gain;
		fade.cancelScheduledValues(now);
		fade.setValueAtTime(fade.value, now);
		fade.linearRampToValueAtTime(0, now + 0.08);
		fade.linearRampToValueAtTime(1, start + 0.6);
		g.sequencer.startAt(start, resumePhrase);
		musicActive = true;
		if (ticker === null) {
			ticker = setInterval(tick, TICK_MS);
		}
		tick();
	};

	const stopMusic = (g: Graph, fadeSeconds: number) => {
		if (!musicActive) {
			return;
		}
		resumePhrase = g.sequencer.currentPhrase();
		musicActive = false;
		if (ticker !== null) {
			clearInterval(ticker);
			ticker = null;
		}
		rampTo(g.musicFade.gain, g.ctx, 0, fadeSeconds / 4);
		silenceMusicTimer = clearTimer(silenceMusicTimer);
		silenceMusicTimer = setTimeout(() => {
			silenceMusicTimer = null;
			if (!musicActive && graph === g) {
				g.musicPool.stopAll(0.02);
			}
		}, fadeSeconds * 1000 + 120);
	};

	const ensureGraph = (): Graph | null => {
		if (graph) {
			return graph;
		}
		const ctx = createContext();
		if (!ctx) {
			return null;
		}
		try {
			graph = buildGraph(ctx);
		} catch {
			try {
				void ctx.close().catch(noop);
			} catch {
				// Ignore.
			}
			return null;
		}
		try {
			ctx.onstatechange = () => {
				if (enabled && !disposed && ctx.state !== 'running' && ctx.state !== 'closed') {
					armUnlock(ctx);
				}
			};
		} catch {
			// Older implementations without statechange.
		}
		return graph;
	};

	const disable = () => {
		enabled = false;
		disarmUnlock();
		const g = graph;
		if (!g) {
			return;
		}
		stopMusic(g, 0.15);
		rampTo(g.master.gain, g.ctx, 0, 0.04);
		suspendTimer = clearTimer(suspendTimer);
		suspendTimer = setTimeout(() => {
			suspendTimer = null;
			if (!enabled && graph === g) {
				g.musicPool.stopAll(0.01);
				g.sfxPool.stopAll(0.01);
				try {
					void g.ctx.suspend().catch(noop);
				} catch {
					// Very old implementations lack suspend(); the master is already silent.
				}
			}
		}, 260);
	};

	const engine: AdventAudioEngine = {
		get enabled() {
			return enabled;
		},
		get carolTitle() {
			return graph?.sequencer.current?.score.title ?? null;
		},
		async setEnabled(on) {
			try {
				if (disposed) {
					return;
				}
				enableToken += 1;
				const token = enableToken;
				if (!on) {
					disable();
					return;
				}
				// Everything up to the first await runs inside the user's gesture, which unlocks audio.
				const g = ensureGraph();
				if (!g) {
					enabled = false;
					return;
				}
				enabled = true;
				suspendTimer = clearTimer(suspendTimer);
				playSilentBuffer(g.ctx);
				const resumed = resumeQuietly(g.ctx);
				await Promise.race([resumed, new Promise<void>((resolve) => setTimeout(resolve, 1500))]);
				if (token !== enableToken || disposed || !enabled) {
					return;
				}
				if (g.ctx.state !== 'running') {
					armUnlock(g.ctx);
				}
				rampTo(g.master.gain, g.ctx, MASTER_LEVEL, 0.08);
				startMusic(g, 0.6);
			} catch {
				// Audio is a nicety; never break the caller.
			}
		},
		play(sfx, options) {
			try {
				const g = graph;
				if (!enabled || disposed || !g) {
					return;
				}
				const fn = SFX[sfx];
				if (!fn) {
					return;
				}
				if (g.ctx.state !== 'running') {
					void resumeQuietly(g.ctx);
				}
				const now = g.ctx.currentTime;
				const last = lastPlayed[sfx];
				if (last !== undefined && now >= last && now - last < SFX_MIN_INTERVAL[sfx]) {
					return;
				}
				lastPlayed[sfx] = now;
				const voice = g.sfxPool.begin(now, sfx);
				fn(
					{
						ctx: g.ctx,
						voice,
						noise: g.noise,
						tonicPc: g.sequencer.current?.brightTonicPc ?? DEFAULT_TONIC,
						random: Math.random,
					},
					now + 0.005,
					options?.day,
				);
			} catch {
				// Swallow: a missing node type or a closed context must not reach the scene.
			}
		},
		setMusicPaused(paused) {
			try {
				if (disposed) {
					return;
				}
				musicPaused = paused;
				const g = graph;
				if (!g || !enabled) {
					return;
				}
				if (paused) {
					stopMusic(g, 0.6);
				} else {
					startMusic(g, 0.35);
				}
			} catch {
				// Ignore.
			}
		},
		nextCarol() {
			try {
				const g = graph;
				if (disposed || !g) {
					return;
				}
				stopMusic(g, 0.2);
				g.sequencer.nextCarol(g.ctx.currentTime);
				resumePhrase = 0;
				startMusic(g, 0.5);
			} catch {
				// Ignore.
			}
		},
		dispose() {
			if (disposed) {
				return;
			}
			disposed = true;
			enabled = false;
			musicActive = false;
			enableToken += 1;
			disarmUnlock();
			if (ticker !== null) {
				clearInterval(ticker);
				ticker = null;
			}
			suspendTimer = clearTimer(suspendTimer);
			silenceMusicTimer = clearTimer(silenceMusicTimer);
			const g = graph;
			graph = null;
			if (!g) {
				return;
			}
			try {
				g.musicPool.stopAll(0.005);
				g.sfxPool.stopAll(0.005);
				g.ctx.onstatechange = null;
				for (const node of g.nodes) {
					node.disconnect();
				}
			} catch {
				// Best effort.
			}
			try {
				void g.ctx.close().catch(noop);
			} catch {
				// Already closed.
			}
		},
	};
	return engine;
}

/** Create the advent calendar's sound engine. Import-safe on the server; nothing touches Web Audio until enabled. */
export function createAdventAudio(): AdventAudio {
	return createAdventAudioEngine();
}
