import type { DachshundCostume } from '~/client/domains/advent/types';
import {
	bethlehemTraveler,
	globeLights,
	hourglass,
	immanuelSweater,
	lilyAndBlue,
	manger,
	shepherd,
	trumpetHerald,
	wiseMan,
} from './nativity';
import {
	crossSash,
	gentleReed,
	jesseSprout,
	lambFleece,
	lantern,
	palmBranch,
	serpentStomper,
	swaddledPup,
} from './prophecies';
import { candleLight, crown, giftBox, ladderAngel, lionMane, ramHorns, scrollAndBow, starryScarf } from './promises';
import type { CostumeSpec } from './types';

/** Exhaustive: adding an id to DACHSHUND_COSTUMES without a spec here is a type error. */
export const COSTUMES: Record<DachshundCostume, CostumeSpec> = {
	'candle-light': candleLight,
	'gift-box': giftBox,
	'scroll-and-bow': scrollAndBow,
	'starry-scarf': starryScarf,
	'ram-horns': ramHorns,
	'ladder-angel': ladderAngel,
	'lion-mane': lionMane,
	crown,
	'serpent-stomper': serpentStomper,
	lantern,
	'swaddled-pup': swaddledPup,
	'jesse-sprout': jesseSprout,
	'gentle-reed': gentleReed,
	'lamb-fleece': lambFleece,
	'cross-sash': crossSash,
	'palm-branch': palmBranch,
	'globe-lights': globeLights,
	'lily-and-blue': lilyAndBlue,
	'immanuel-sweater': immanuelSweater,
	'bethlehem-traveler': bethlehemTraveler,
	hourglass,
	manger,
	shepherd,
	'wise-man': wiseMan,
	'trumpet-herald': trumpetHerald,
};
