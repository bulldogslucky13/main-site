import { useCallback, useEffect, useRef, useState } from 'react';
import { DACHSHUND_COSTUMES } from '~/client/domains/advent/types';
import { createKennelStage } from './kennel-stage';
import type { KennelStage, KennelStats } from './kennel-stage';

const COUNT = DACHSHUND_COSTUMES.length;

function label(costume: string): string {
	return costume
		.split('-')
		.map((word) => word.charAt(0).toUpperCase() + word.slice(1))
		.join(' ');
}

/** Dev gallery for reviewing the 25 dachshund costumes. Client-only (creates a WebGL renderer). */
export function KennelGallery() {
	const containerRef = useRef<HTMLDivElement>(null);
	const stageRef = useRef<KennelStage | null>(null);
	const [index, setIndex] = useState(0);
	const [lineup, setLineup] = useState(false);
	const [showBounds, setShowBounds] = useState(false);
	const [autoRotate, setAutoRotate] = useState(true);
	const [stats, setStats] = useState<KennelStats | null>(null);

	useEffect(() => {
		const container = containerRef.current;
		if (!container) return undefined;
		const stage = createKennelStage(container);
		stageRef.current = stage;
		return () => {
			stage.dispose();
			stageRef.current = null;
		};
	}, []);

	useEffect(() => {
		const stage = stageRef.current;
		if (!stage) return;
		const costume = DACHSHUND_COSTUMES[index];
		if (lineup || !costume) setStats(stage.showLineup());
		else setStats(stage.show(costume));
	}, [index, lineup]);

	useEffect(() => {
		stageRef.current?.setShowBounds(showBounds);
	}, [showBounds]);

	useEffect(() => {
		stageRef.current?.setAutoRotate(autoRotate);
	}, [autoRotate]);

	const step = useCallback((by: number) => {
		setLineup(false);
		setIndex((current) => (current + by + COUNT) % COUNT);
	}, []);

	useEffect(() => {
		const onKey = (event: KeyboardEvent) => {
			if (event.key === 'ArrowRight') step(1);
			else if (event.key === 'ArrowLeft') step(-1);
			else if (event.key === ' ') {
				event.preventDefault();
				stageRef.current?.celebrate();
			}
		};
		window.addEventListener('keydown', onKey);
		return () => window.removeEventListener('keydown', onKey);
	}, [step]);

	const costume = DACHSHUND_COSTUMES[index] ?? DACHSHUND_COSTUMES[0];
	const button =
		'rounded-full bg-white/10 px-4 py-2 text-sm font-semibold text-white hover:bg-white/20 active:bg-white/30';

	return (
		<div className="flex min-h-screen flex-col bg-slate-900 text-white">
			<header className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
				<div>
					<h1 className="text-lg font-bold">Kennel</h1>
					<p className="text-xs text-white/60">
						Dachshund review. Drag to spin, tap or press space to celebrate, arrow keys to browse.
					</p>
				</div>
				<div className="flex flex-wrap gap-3 text-sm">
					<label className="flex items-center gap-1">
						<input type="checkbox" checked={lineup} onChange={(e) => setLineup(e.target.checked)} /> All 25
					</label>
					<label className="flex items-center gap-1">
						<input type="checkbox" checked={showBounds} onChange={(e) => setShowBounds(e.target.checked)} /> 1x1x1 box
					</label>
					<label className="flex items-center gap-1">
						<input type="checkbox" checked={autoRotate} onChange={(e) => setAutoRotate(e.target.checked)} /> Turntable
					</label>
				</div>
			</header>

			<div ref={containerRef} className="relative h-[60vh] min-h-[320px] w-full flex-1" />

			<div className="flex flex-col items-center gap-3 px-4 py-4">
				<div className="flex items-center gap-3">
					<button type="button" className={button} onClick={() => step(-1)} aria-label="Previous dachshund">
						&larr; Prev
					</button>
					<div className="min-w-[12rem] text-center">
						<div className="text-xs uppercase tracking-wide text-amber-300">
							{lineup ? 'All days' : `December ${index + 1}`}
						</div>
						<div className="text-xl font-bold">{lineup ? 'The whole kennel' : label(costume)}</div>
						<div className="font-mono text-xs text-white/50">
							{lineup ? '' : costume}
							{stats ? ` · ${stats.triangles.toLocaleString()} tris · ${stats.meshes} meshes` : ''}
						</div>
					</div>
					<button type="button" className={button} onClick={() => step(1)} aria-label="Next dachshund">
						Next &rarr;
					</button>
				</div>
				<button
					type="button"
					className="rounded-full bg-red-600 px-5 py-2 text-sm font-bold hover:bg-red-500"
					onClick={() => stageRef.current?.celebrate()}
				>
					Celebrate!
				</button>
				<div className="flex max-w-3xl flex-wrap justify-center gap-1">
					{DACHSHUND_COSTUMES.map((id, i) => (
						<button
							key={id}
							type="button"
							title={id}
							onClick={() => {
								setLineup(false);
								setIndex(i);
							}}
							className={`h-8 w-8 rounded-full text-xs font-semibold ${
								!lineup && i === index ? 'bg-amber-400 text-slate-900' : 'bg-white/10 hover:bg-white/20'
							}`}
						>
							{i + 1}
						</button>
					))}
				</div>
			</div>
		</div>
	);
}
