/**
 * The Chinese calendar date, in the words a lunar date is read in.
 *
 * The conversion itself is not done here: Electron ships full ICU, so
 * `zh-CN-u-ca-chinese` is the same calendar the system uses, no table of leap
 * months to keep up to date, and no date arithmetic of our own to get wrong.
 * What ICU hands back is `九月27`; a lunar date is written `九月廿七`, so the
 * day is spelled out below.
 *
 * Kept pure and free of `obsidian` so it can be tested against known dates.
 */

/** 1–30, as a lunar date writes the day. */
const DAY_NAMES = [
	"初一",
	"初二",
	"初三",
	"初四",
	"初五",
	"初六",
	"初七",
	"初八",
	"初九",
	"初十",
	"十一",
	"十二",
	"十三",
	"十四",
	"十五",
	"十六",
	"十七",
	"十八",
	"十九",
	"二十",
	"廿一",
	"廿二",
	"廿三",
	"廿四",
	"廿五",
	"廿六",
	"廿七",
	"廿八",
	"廿九",
	"三十",
];

/** `27` → `廿七`. Anything outside a lunar month gets an empty string. */
export function lunarDayName(day: number): string {
	return DAY_NAMES[day - 1] ?? "";
}

/** The lunar month name and day number, or empties when the platform cannot say. */
function lunarParts(date: Date): { month: string; day: number } {
	try {
		const parts = new Intl.DateTimeFormat("zh-CN-u-ca-chinese", {
			month: "long",
			day: "numeric",
		}).formatToParts(date);
		return {
			month: parts.find((part) => part.type === "month")?.value ?? "",
			day: Number(parts.find((part) => part.type === "day")?.value),
		};
	} catch {
		return { month: "", day: Number.NaN };
	}
}

/**
 * `九月廿七`, or `闰六月廿七` in a leap month, or `""` when the platform cannot
 * answer. A component showing nothing is better than one showing `NaN`.
 */
export function lunarDate(date: Date): string {
	const { month, day } = lunarParts(date);
	const name = Number.isFinite(day) ? lunarDayName(day) : "";
	return month && name ? `${month}${name}` : "";
}

/**
 * What a calendar cell shows: the month on the first day of a lunar month, the
 * day otherwise.
 *
 * That is the convention every Chinese calendar follows. The first day is
 * where the month changes, so it is where the month is named, and it is also
 * what makes a cell wide enough to hold: `九月` and `廿七` are both two
 * characters, while `九月初一` would not fit beside the day number.
 */
export function lunarCellLabel(date: Date): string {
	const { month, day } = lunarParts(date);
	if (!month || !Number.isFinite(day)) return "";
	return day === 1 ? month : lunarDayName(day);
}
