import { useEffect, useRef, useState } from 'react';
import type { AdventSfx } from '~/client/domains/advent/types';
import type { AdventAudioEngine } from './create-advent-audio';
import { createAdventAudioEngine } from './create-advent-audio';

const EFFECTS: AdventSfx[] = ['door-open', 'door-locked', 'star-burst', 'bark', 'trick', 'sheet-open', 'sheet-close'];

/** Dev-only page body: audition every sound and the carol rotation. */
export function SoundcheckPanel() {
	const engineRef = useRef<AdventAudioEngine | null>(null);
	const [enabled, setEnabled] = useState(false);
	const [paused, setPaused] = useState(false);
	const [day, setDay] = useState(1);
	const [carol, setCarol] = useState<string | null>(null);

	useEffect(() => {
		const engine = createAdventAudioEngine();
		engineRef.current = engine;
		const poll = setInterval(() => setCarol(engine.carolTitle), 500);
		return () => {
			clearInterval(poll);
			engine.dispose();
			engineRef.current = null;
		};
	}, []);

	const toggle = () => {
		const engine = engineRef.current;
		if (!engine) {
			return;
		}
		void engine.setEnabled(!engine.enabled).then(() => setEnabled(engine.enabled));
		setEnabled(!enabled);
	};

	const togglePause = () => {
		engineRef.current?.setMusicPaused(!paused);
		setPaused(!paused);
	};

	const button = 'rounded-lg border border-slate-300 px-3 py-2 text-sm hover:bg-slate-100 disabled:opacity-40';

	return (
		<main className="mx-auto max-w-xl space-y-6 p-6 font-sans text-slate-800">
			<h1 className="text-2xl font-semibold">Advent soundcheck</h1>
			<div className="flex flex-wrap items-center gap-3">
				<button type="button" className={button} onClick={toggle}>
					{enabled ? 'Sound on (turn off)' : 'Sound off (turn on)'}
				</button>
				<button type="button" className={button} onClick={togglePause} disabled={!enabled}>
					{paused ? 'Resume music' : 'Pause music'}
				</button>
				<button type="button" className={button} onClick={() => engineRef.current?.nextCarol()} disabled={!enabled}>
					Next carol
				</button>
			</div>
			<p className="text-sm text-slate-500">Now playing: {carol ?? '(nothing yet)'}</p>
			<label className="flex items-center gap-3 text-sm">
				Dog / day {day}
				<input type="range" min={1} max={25} value={day} onChange={(event) => setDay(Number(event.target.value))} />
			</label>
			<div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
				{EFFECTS.map((sfx) => (
					<button
						key={sfx}
						type="button"
						className={button}
						disabled={!enabled}
						onClick={() => engineRef.current?.play(sfx, { day })}
					>
						{sfx}
					</button>
				))}
			</div>
			<button
				type="button"
				className={button}
				disabled={!enabled}
				onClick={() => {
					engineRef.current?.play('door-open', { day });
					setTimeout(() => engineRef.current?.play('star-burst', { day }), 380);
					setTimeout(() => engineRef.current?.play('bark', { day }), 900);
				}}
			>
				Whole door sequence
			</button>
		</main>
	);
}
