import dynamic from 'next/dynamic';
import Head from 'next/head';

// Source for public/advent/og-image.png (the /advent link preview). three.js needs the browser, so client-only.
const ShareCard = dynamic(() => import('~/client/domains/advent/share/share-card').then((mod) => mod.ShareCard), {
	ssr: false,
});

export default function AdventShareCardPage() {
	return (
		<>
			<Head>
				<title>Advent Share Card</title>
				<meta name="viewport" content="initial-scale=1.0, width=device-width" />
				<meta name="robots" content="noindex" />
			</Head>
			<ShareCard />
		</>
	);
}
