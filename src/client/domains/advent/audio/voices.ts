/**
 * Voice bookkeeping. A voice is one musical note or one sound effect: a private output gain plus every
 * source node it started. The pool caps simultaneous voices (stealing the oldest with a fast fade), stops
 * and disconnects finished voices, and can silence everything at once.
 */

export interface Voice {
	/** Connect this voice's sound into `out`; it is already wired to the pool's destination. */
	readonly out: GainNode;
	readonly start: number;
	/** Start `source` at `start` and stop it at `stop`, extending the voice's lifetime to match. */
	run(source: AudioScheduledSourceNode, start: number, stop: number): void;
	/** Like `run`, for a buffer source played from `offset` seconds into its buffer. */
	runBuffer(source: AudioBufferSourceNode, start: number, stop: number, offset: number): void;
	/** Register any non-source node so it is disconnected when the voice ends. */
	keep<T extends AudioNode>(node: T): T;
}

export interface VoicePool {
	begin(at: number, tag?: string): Voice;
	/** Fade out and stop voices (all of them, or those matching `filter`). */
	stopAll(fade?: number, filter?: (tag: string) => boolean): void;
	purge(): void;
	readonly size: number;
}

interface VoiceRecord extends Voice {
	tag: string;
	end: number;
	sources: AudioScheduledSourceNode[];
	nodes: AudioNode[];
	stopped: boolean;
}

const TAIL = 0.05;

function safely(fn: () => void): void {
	try {
		fn();
	} catch {
		// Node may already be stopped or disconnected.
	}
}

export function createVoicePool(ctx: BaseAudioContext, destination: AudioNode, cap: number): VoicePool {
	let voices: VoiceRecord[] = [];

	const release = (voice: VoiceRecord) => {
		for (const node of voice.nodes) {
			safely(() => node.disconnect());
		}
		for (const source of voice.sources) {
			safely(() => source.disconnect());
		}
		safely(() => voice.out.disconnect());
	};

	const kill = (voice: VoiceRecord, fade: number) => {
		if (voice.stopped) {
			return;
		}
		voice.stopped = true;
		const now = ctx.currentTime;
		const until = now + Math.max(fade, 0.005) * 4 + 0.01;
		safely(() => {
			voice.out.gain.cancelScheduledValues(now);
			voice.out.gain.setValueAtTime(voice.out.gain.value, now);
			voice.out.gain.setTargetAtTime(0, now, Math.max(fade, 0.005));
		});
		for (const source of voice.sources) {
			safely(() => source.stop(until));
		}
		voice.end = Math.min(voice.end, until);
	};

	const purge = () => {
		const now = ctx.currentTime;
		const alive: VoiceRecord[] = [];
		for (const voice of voices) {
			if (voice.end + TAIL < now) {
				release(voice);
			} else {
				alive.push(voice);
			}
		}
		voices = alive;
	};

	return {
		begin(at, tag = '') {
			purge();
			const live = voices.filter((voice) => !voice.stopped);
			if (live.length >= cap) {
				const oldest = live.reduce((a, b) => (b.start < a.start ? b : a));
				kill(oldest, 0.015);
			}
			const out = ctx.createGain();
			out.gain.value = 1;
			out.connect(destination);
			const voice: VoiceRecord = {
				out,
				start: at,
				tag,
				end: at,
				sources: [],
				nodes: [],
				stopped: false,
				run(source, start, stop) {
					const safeStart = Math.max(start, 0);
					const safeStop = Math.max(stop, safeStart + 0.01);
					voice.sources.push(source);
					source.start(safeStart);
					source.stop(safeStop);
					voice.end = Math.max(voice.end, safeStop);
				},
				runBuffer(source, start, stop, offset) {
					const safeStart = Math.max(start, 0);
					const safeStop = Math.max(stop, safeStart + 0.01);
					voice.sources.push(source);
					source.start(safeStart, Math.max(0, offset));
					source.stop(safeStop);
					voice.end = Math.max(voice.end, safeStop);
				},
				keep(node) {
					voice.nodes.push(node);
					return node;
				},
			};
			voices.push(voice);
			return voice;
		},
		stopAll(fade = 0.03, filter) {
			for (const voice of voices) {
				if (!filter || filter(voice.tag)) {
					kill(voice, fade);
				}
			}
		},
		purge,
		get size() {
			return voices.filter((voice) => !voice.stopped).length;
		},
	};
}
