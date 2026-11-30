import dynamic from 'next/dynamic';
import Head from 'next/head';

const SoundcheckPanel = dynamic(
	() => import('~/client/domains/advent/audio/soundcheck-panel').then((mod) => mod.SoundcheckPanel),
	{ ssr: false },
);

export default function AdventSoundcheckPage() {
	return (
		<>
			<Head>
				<title>Advent Soundcheck</title>
				<meta name="viewport" content="initial-scale=1.0, width=device-width" />
				<meta name="robots" content="noindex" />
			</Head>
			<SoundcheckPanel />
		</>
	);
}
