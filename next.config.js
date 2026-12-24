const { version } = require('./package.json');

// The Daily Bible is a personal app (see src/server/daily-bible/README.md).
const privateHeaders = [
	{ key: 'X-Robots-Tag', value: 'noindex, nofollow' },
	{ key: 'X-Frame-Options', value: 'DENY' },
	{ key: 'X-Content-Type-Options', value: 'nosniff' },
	{ key: 'Referrer-Policy', value: 'no-referrer' },
];

/** @type {import('next').NextConfig} */
module.exports = {
	rewrites: async () => [
		{ source: '/daily-bible', destination: '/daily-bible/index.html' },
		{ source: '/daily-bible/invite', destination: '/daily-bible/invite.html' },
	],
	headers: async () => [
		{
			source: '/',
			headers: [
				{
					key: 'X-Portfolio-Version',
					value: version,
				},
			],
		},
		{ source: '/daily-bible/:path*', headers: privateHeaders },
		{ source: '/api/daily-bible/:path*', headers: privateHeaders },
	],
};
