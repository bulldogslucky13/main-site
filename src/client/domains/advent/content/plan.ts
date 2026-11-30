/** The devotional plan on the Bible App (kept apart from the day content so the loading screen can link to it cheaply). */
const PLAN_URL = 'https://www.bible.com/reading-plans/79195-old-time-christmas-old-testament-promises-kept/day';

export function planDayUrl(day: number): string {
	return `${PLAN_URL}/${day}`;
}
