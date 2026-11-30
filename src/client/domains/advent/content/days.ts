import { DEVOTIONAL_BODIES } from '~/client/domains/advent/content/devotional-bodies';
import { DACHSHUND_COSTUMES, type AdventDay } from '~/client/domains/advent/types';

const PLAN_URL = 'https://www.bible.com/reading-plans/79195-old-time-christmas-old-testament-promises-kept/day';

type DayDraft = Pick<AdventDay, 'title' | 'theme' | 'references' | 'teaser'>;

// Devotional text: used with permission of Wildwood Community Church.
const DRAFTS: DayDraft[] = [
	{
		title: 'The Word Becomes Flesh',
		theme: 'The Creator comes near',
		references: ['John 1:1-5', 'John 1:12', 'John 1:14'],
		teaser:
			'The One who spoke the world into being stepped into it as a baby in Bethlehem. Come and see the Word made flesh.',
	},
	{
		title: 'Before Abraham Was',
		theme: 'The eternal I AM',
		references: ['John 8:56-59', 'Exodus 3:13-14'],
		teaser:
			'The God who met Moses at the bush is the same Jesus who walked among us. Today we marvel that the baby in the manger has no beginning.',
	},
	{
		title: 'A Gift Wrapped in Scripture',
		theme: 'All of Scripture points to Jesus',
		references: ['Luke 24:27', 'Luke 24:31', 'Luke 24:44-49'],
		teaser:
			'Like a present wrapped layer by layer, the Old Testament holds Christ inside. Let Jesus open the Scriptures for you today.',
	},
	{
		title: 'Blessing for All Nations',
		theme: 'The promise to Abraham',
		references: ['Genesis 12:1-3', 'Matthew 1:1-2', 'Galatians 3:16'],
		teaser:
			'God promised Abraham a blessing that would reach every family on earth. Follow that promise down the generations to Jesus.',
	},
	{
		title: 'The Lamb God Provides',
		theme: 'A substitute is given',
		references: ['Luke 3:34', 'Genesis 22:1-19', 'Hebrews 11:17-19', 'Romans 8:31-39'],
		teaser:
			'On the mountain, God provided a substitute for Isaac. At Bethlehem, He gave His own Son for us. Rest in a love that holds nothing back.',
	},
	{
		title: "Heaven at Jacob's Ladder",
		theme: 'Heaven meets earth',
		references: ['Luke 3:34', 'Genesis 28:1-17'],
		teaser: 'Jacob dreamed of a stairway between heaven and earth. Christmas tells us God Himself has come down to us.',
	},
	{
		title: 'The Lion of Judah',
		theme: 'The promised King',
		references: ['Matthew 1:2', 'Genesis 49:8-12', 'Revelation 5:1-14'],
		teaser:
			'A king was promised from the tribe of Judah, strong as a lion and worthy of all praise. Meet the Lion who is also the Lamb.',
	},
	{
		title: "David's Forever Throne",
		theme: 'A kingdom without end',
		references: ['2 Samuel 7:12-16', 'Isaiah 9:7', 'Luke 1:32-33', 'Acts 13:22-23'],
		teaser:
			'God told David his kingdom would never end. Today we see that promise kept in the child born to reign forever.',
	},
	{
		title: 'The Serpent Crusher',
		theme: 'The first promise of a Savior',
		references: ['Genesis 3:14-15', 'Hebrews 2:14'],
		teaser:
			'Right after the fall, God gave a first glimmer of hope: a child of the woman would defeat the enemy. Follow that thread of hope to Christmas.',
	},
	{
		title: 'A Great Light Dawns',
		theme: 'Light in the darkness',
		references: ['Isaiah 9:1-5', 'Matthew 4:12-17'],
		teaser: 'Where the shadows were deepest, a great light began to shine. Let it warm your heart this morning.',
	},
	{
		title: 'A Child Is Born',
		theme: 'Mighty God, Prince of Peace',
		references: ['Isaiah 9:6', 'Matthew 18:1-4'],
		teaser: 'A tiny child with a mighty name, given to us. Wonder today at how great God chose to become small.',
	},
	{
		title: 'A Shoot from Jesse',
		theme: 'New life from an old stump',
		references: ['Isaiah 11:1-9'],
		teaser:
			'From what looked like a dead stump, a fresh green shoot appears. See the gentle King who brings peace to the whole creation.',
	},
	{
		title: 'The Gentle Servant',
		theme: 'He will not break a bruised reed',
		references: ['Isaiah 42:1-4', 'Matthew 12:15-21'],
		teaser: 'He is strong, yet tender with the weak and weary. Come with your bruises and your tired heart.',
	},
	{
		title: 'The Suffering Servant',
		theme: 'The Lamb of God',
		references: ['Isaiah 53:1-12', 'John 1:29', 'Mark 10:45', 'Hebrews 10:11-14'],
		teaser:
			'Seven hundred years before Bethlehem, Isaiah saw why the child would come: to carry our sins. Read slowly and give thanks.',
	},
	{
		title: 'A Psalm for the Cross',
		theme: 'Forsaken for us',
		references: ['Psalm 22:1-31', 'Matthew 27:35-46', 'John 19:28-37', 'Romans 5:8'],
		teaser:
			'David wrote words that Jesus would later pray from the cross. Sit quietly with this psalm and the love behind it.',
	},
	{
		title: 'Blessed Is He Who Comes',
		theme: 'Hosanna to the King',
		references: ['Psalm 118:1-29', 'Luke 19:28-40'],
		teaser:
			'The crowds sang an ancient psalm as Jesus rode into Jerusalem. Join the song and welcome Him with gladness.',
	},
	{
		title: 'A Light for the Nations',
		theme: 'Salvation reaches the world',
		references: ['Isaiah 49:6', 'Acts 13:46-47', 'Ephesians 2:8-9', 'Romans 3:23', 'Romans 6:23', 'Matthew 28:18-20'],
		teaser:
			'God never meant this good news for one people alone. Receive the gift of grace, then share the light with others.',
	},
	{
		title: 'The Sign of a Virgin',
		theme: 'God gives a sign',
		references: ['Isaiah 7:1-17', 'Matthew 1:22-23', 'Luke 1:26-31'],
		teaser:
			'When a frightened king would not ask for a sign, God gave one anyway. See how that promise reaches all the way to Mary.',
	},
	{
		title: 'God With Us',
		theme: 'Immanuel',
		references: ['Isaiah 7:14', 'Matthew 1:21-23'],
		teaser: 'His name means "God with us," and He came to save His people. Take that nearness with you into today.',
	},
	{
		title: 'Born in Bethlehem',
		theme: 'A small town, a great King',
		references: ['Micah 5:2', 'Matthew 2:1', 'Luke 2:4-6'],
		teaser:
			'God chose a little town to welcome a great King, just as the prophet foretold. Walk the road to Bethlehem with Mary and Joseph.',
	},
	{
		title: 'The Fullness of Time',
		theme: 'Right on time',
		references: ['Galatians 4:4-5', 'Genesis 3:15'],
		teaser:
			'God is never late. In just the right moment He sent His Son to make us His children. Take heart and trust His timing.',
	},
	{
		title: 'The Sign of the Manger',
		theme: 'Truly one of us',
		references: ['Luke 2:1-12', 'Hebrews 4:15-16'],
		teaser:
			'A baby wrapped in cloths and lying in a feed trough: that was the sign. Our Savior understands us, so come to Him with confidence.',
	},
	{
		title: 'Shepherds Hear and Go',
		theme: 'Believing without seeing',
		references: ['Luke 2:8-20', '1 Peter 1:8-9'],
		teaser:
			'The shepherds heard the good news and hurried to find Him. We have not seen Him, yet we love Him and rejoice. Hurry along with them.',
	},
	{
		title: 'Star and Wise Men',
		theme: 'Nations come to worship',
		references: ['Matthew 2:1-12', 'Numbers 24:17-19', 'Micah 5:2', 'Daniel 2:48'],
		teaser:
			'A star rose, just as an old prophecy said, and wise men came from far away to kneel. Bring your own gift to the King.',
	},
	{
		title: 'Promises Still to Come',
		theme: 'He is coming again',
		references: ['Revelation 1:7', 'Revelation 21:1-27', 'Revelation 22:1-21', 'John 14:1-3'],
		teaser:
			'Every promise so far has been kept, and the greatest is still ahead. Jesus is coming again, so look up with hope this Christmas.',
	},
];

export const ADVENT_DAYS: AdventDay[] = DRAFTS.map((draft, index) => {
	const day = index + 1;
	const costume = DACHSHUND_COSTUMES[index];
	if (!costume) {
		throw new Error(`Missing dachshund costume for advent day ${day}`);
	}
	return { day, ...draft, planUrl: `${PLAN_URL}/${day}`, costume, body: DEVOTIONAL_BODIES[day] };
});

export function getAdventDay(day: number): AdventDay | undefined {
	return ADVENT_DAYS.find((entry) => entry.day === day);
}
