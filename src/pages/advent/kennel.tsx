import dynamic from 'next/dynamic';
import Head from 'next/head';

const KennelGallery = dynamic(
	() => import('~/client/domains/advent/three/dachshund/kennel-gallery').then((mod) => mod.KennelGallery),
	{
		ssr: false,
		loading: () => <p className="p-6 text-center text-slate-500">Fetching the dachshunds...</p>,
	},
);

export default function AdventKennelPage() {
	return (
		<>
			<Head>
				<title>Advent Kennel</title>
				<meta name="viewport" content="initial-scale=1.0, width=device-width" />
				<meta name="robots" content="noindex" />
			</Head>
			<KennelGallery />
		</>
	);
}
