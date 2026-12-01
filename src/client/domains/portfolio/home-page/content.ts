export const links = {
	github: 'https://github.com/bulldogslucky13',
	linkedin: 'https://linkedin.com/in/cameron-bristol-940264186',
	dogleg: 'https://playdogleg.com',
	teachings: 'https://teachings.cameronbristol.xyz',
	loaves: 'https://loaves-and-lists.cameronbristol.xyz',
	tailwind: 'https://www.tailwindapp.com',
	advent: '/advent',
};

export type Strength = {
	title: string;
	body: string;
	proof: string;
};

export const strengths: Strength[] = [
	{
		title: 'Taste',
		body: 'Building got cheap. Knowing what to build, and what to cut, did not. I start with who it is for and stop when it is good for them.',
		proof: 'Dogleg: one course a day, two minutes a round. The constraint is the product.',
	},
	{
		title: 'Frontend craft',
		body: 'Design systems, accessible components, motion that means something. I studied Human-Computer Interaction in grad school, I design in the browser, and I can tell when it is off by a pixel.',
		proof: 'Teachings runs on a design system I built on React Aria, in light and dark.',
	},
	{
		title: 'The whole stack',
		body: 'Schema, row-level security, edge functions, push notifications, then back up to the padding. Nothing gets lost in a handoff when there isn’t one.',
		proof:
			'Loaves & Lists: offline PWA with realtime sync. First version shipped in about two hours; 51 migrations since.',
	},
	{
		title: 'Working with agents',
		body: 'I brief an agent the way I prepare a lesson: plainly, with the hard rules stated as hard rules. Then I check its work against something that can’t be talked out of it.',
		proof: 'Dogleg: 280+ commits co-authored with Claude, every round replayed server-side by the real engine.',
	},
];

export type Project = {
	name: string;
	when: string;
	role: string;
	href?: string;
	body: string;
	tags: string[];
};

export const projects: Project[] = [
	{
		name: 'Tailwind',
		when: 'Now',
		role: 'Engineer',
		href: links.tailwind,
		body: 'My day job. Marketing tools for small businesses and creators.',
		tags: ['Product', 'Full-stack'],
	},
	{
		name: 'Advent Calendar',
		when: '2026',
		role: 'Design & build',
		href: links.advent,
		body: 'A 3D Advent calendar for my church’s Christmas devotional. One door a day, one Old Testament promise kept, and one dachshund dressed for the occasion.',
		tags: ['three.js', 'Web Audio', 'Next.js'],
	},
	{
		name: 'Teachings',
		when: '2025 –',
		role: 'Design & build',
		href: links.teachings,
		body: 'A calm, streaming-style home for the lessons I teach. Search by Scripture passage, pick up a video where you left off.',
		tags: ['Next.js', 'React Aria', 'Design system'],
	},
	{
		name: 'Loaves & Lists',
		when: '2026',
		role: 'Design & build',
		href: links.loaves,
		body: 'A grocery app for one marriage and two iPhones. Aisle-sorted lists, recipe import, and reminders that know a 6:00 dinner does not start at 6:00.',
		tags: ['React', 'Supabase', 'PWA'],
	},
	{
		name: 'Dogleg',
		when: '2026',
		role: 'Co-creator',
		href: links.dogleg,
		body: 'A daily golf strategy game I built with a friend. Honest odds on every shot, and a grade for your decisions that ignores your luck.',
		tags: ['React', 'TypeScript', 'Supabase'],
	},
];

export type Shot = {
	src: string;
	alt: string;
};

/** A rectangle on the wide screenshot, in percent of its width (left, width) and height (top, height). */
export type Box = {
	left: number;
	top: number;
	width: number;
	height: number;
};

/**
 * A door on the wide screenshot that swings open once the page has loaded. `wide` itself shows the door already open,
 * so that is what renders without JS and with reduced motion; both crops come from a second frame shot with the same
 * camera while the door was still shut.
 */
export type DoorReveal = {
	/** The closed door, hinged on its left edge. */
	door: { src: string; box: Box };
	/**
	 * The doorway before it opened (feathered PNG, open cubby inside): covers where `wide` draws the open door, and
	 * today's glow around it, until the swing gets there.
	 */
	doorway: { src: string; box: Box };
	/** The 3D camera's focal length (percent of the image width) and where its axis meets the image (percent). */
	camera: { focal: number; x: number; y: number };
};

export type Screen = {
	name: string;
	href?: string;
	/** Shown in the drawn browser bar. */
	url: string;
	blurb: string;
	/** 1600x1000, raw screen content with no device chrome. */
	wide: Shot;
	/** 780x1688, raw screen content with no device chrome. */
	phone: Shot;
	door?: DoorReveal;
};

export const screens: Screen[] = [
	{
		name: 'Holy Nudge',
		// No href: without a personal link the live site only shows a "you need your link" screen.
		url: 'holynudge.cameronbristol.xyz',
		blurb:
			'One gentle push each morning when a new student is waiting to hear from a volunteer leader. Built for a church college ministry, so nobody gets forgotten.',
		wide: {
			src: '/work/web/holy-nudge-wide.jpg',
			alt: 'Holy Nudge staff view on a wide screen: the Behind tab lists students waiting on follow-up, grouped by leader, with Text, Call and Open in ChMS buttons',
		},
		phone: {
			src: '/work/web/holy-nudge-phone.jpg',
			alt: 'Holy Nudge on a phone: a leader’s list greets them by name, says three students would love to hear from them, and shows a card for each student with how many days overdue',
		},
	},
	{
		name: 'Advent Calendar',
		href: links.advent,
		url: 'cameronbristol.xyz/advent',
		blurb:
			'Twenty-five doors for my church’s Advent devotional. Each one opens to the day’s reading, and to a dachshund dressed for it.',
		wide: {
			src: '/work/web/advent-wide.jpg',
			alt: 'The Advent calendar on Christmas Eve on a wide screen: a red house of 25 numbered doors under a gold star, with ten doors open on dachshunds in costume, among them a lion’s mane, a shepherd’s headcloth and, behind door 24, a wise man’s turban',
		},
		phone: {
			src: '/work/web/advent-phone.jpg',
			alt: 'The Advent calendar on a phone: the December 24 dachshund sits in its open cubby in a turban and purple cape beside a gold gift, under a star, above a reader sheet for Star and Wise Men with its passages from Matthew 2',
		},
		// Shot at 1280x800 CSS px with the scene drawn 1.3x closer: a 32° field of view, framed below the title.
		door: {
			door: { src: '/work/web/advent-door.png', box: { left: 34.25, top: 61.2, width: 5.125, height: 9.5 } },
			doorway: { src: '/work/web/advent-doorway.png', box: { left: 30.25, top: 56.2, width: 12.75, height: 20 } },
			camera: { focal: 141.67, x: 50, y: 53.67 },
		},
	},
	{
		name: 'Dogleg',
		href: links.dogleg,
		url: 'playdogleg.com',
		blurb: 'One course a day, two minutes a round, and honest odds on every shot before you take it.',
		wide: {
			src: '/work/web/dogleg-wide.jpg',
			alt: 'Dogleg hole map for a par 4: the ball sits in a fairway bunker 181 yards out, beside Safe, Normal and Aggressive approach options with an odds bar on each',
		},
		phone: {
			src: '/work/web/dogleg-phone.jpg',
			alt: 'Dogleg on a phone: a 33-foot putt on the green, with Lag, Roll It and Charge options and the make and three-putt odds for each',
		},
	},
	{
		name: 'Loaves & Lists',
		href: links.loaves,
		url: 'loaves-and-lists.cameronbristol.xyz',
		blurb: 'Our shared grocery list, sorted by aisle and in sync on both phones the moment either of us adds milk.',
		wide: {
			src: '/work/web/loaves-wide.jpg',
			alt: 'Loaves & Lists meal plan on a wide screen: a week of dinners, each dish with who is cooking, when to eat and when to start',
		},
		phone: {
			src: '/work/web/loaves-phone.jpg',
			alt: 'Loaves & Lists on a phone: a grocery list for one store, grouped by aisle in walking order, with quantities on each item',
		},
	},
];

export type Print = {
	src: string;
	alt: string;
	caption: string;
	width: number;
	height: number;
	/** Desktop desk placement: percentages of the desk, rotation in degrees, width in px. */
	desk: { left: string; top: string; rotate: number; size: number };
};

export const prints: Print[] = [
	{
		src: '/work/sola-scriptura-highlights.jpg',
		alt: 'Twelve slides from the Sola Scriptura deck laid out in a grid',
		caption: 'The deck, built from code',
		width: 1600,
		height: 1200,
		desk: { left: '54%', top: '2%', rotate: 2, size: 470 },
	},
	{
		src: '/work/romans-11.jpg',
		alt: 'Cover slide: Studying Romans 11, God’s future plan for Israel?',
		caption: 'Romans 11',
		width: 1536,
		height: 1024,
		desk: { left: '1%', top: '56%', rotate: -4, size: 300 },
	},
	{
		src: '/work/local-church.jpg',
		alt: 'Cover slide: The Importance of the Local Church, with a chapel silhouette at sunrise',
		caption: 'The Importance of the Local Church',
		width: 1500,
		height: 844,
		desk: { left: '33%', top: '58%', rotate: -2, size: 350 },
	},
	{
		src: '/work/sola-scriptura-cover.jpg',
		alt: 'Cover slide: Sola Scriptura Case Studies, parchment and red blocks beside a cathedral',
		caption: 'Sola Scriptura: Case Studies',
		width: 1600,
		height: 900,
		desk: { left: '0%', top: '0%', rotate: -1.5, size: 480 },
	},
	{
		src: '/work/truth-that-leads-to-godliness.jpg',
		alt: 'Cover slide: Truth That Leads to Godliness',
		caption: 'Truth That Leads to Godliness',
		width: 1600,
		height: 900,
		desk: { left: '68%', top: '57%', rotate: 3, size: 320 },
	},
];
