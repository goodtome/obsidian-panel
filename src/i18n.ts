/**
 * Interface language.
 *
 * The source strings in this project are Chinese, so they double as the keys
 * of the English dictionary in `i18n.en.ts`. Two ways to reach it:
 *
 * - `t(zh, en)` for a message written out at the call site. Both versions sit
 *   next to each other, so a wording change cannot leave one behind.
 * - `tr(zh)` for text that comes out of data, such as a component's declared
 *   label or a field hint, where editing every declaration would be noise.
 *
 * Detection reads Obsidian's own language setting and falls back to Chinese,
 * which is also what a plain `node --test` run gets. Nothing here imports
 * `obsidian`, so the model stays testable.
 */

import { EN } from "./i18n.en.ts";

let cached: boolean | null = null;

/** English for a Chinese source string, or `undefined` when none is known. */
export function english(text: string): string | undefined {
	return EN[text];
}

/**
 * The app's language, lowercased, or `"zh"` when it cannot be read.
 *
 * Obsidian keeps its language in `localStorage` ("en", "zh", "zh-TW", ...), and
 * `moment` carries the display locale. Either is enough; neither exists under
 * `node --test`, and touching `localStorage` in a private window can throw.
 */
function detect(): string {
	const host = globalThis as {
		window?: { localStorage?: { getItem(key: string): string | null } };
		moment?: { locale?: () => string };
	};

	try {
		const stored = host.window?.localStorage?.getItem("language");
		if (stored) return stored.toLowerCase();
	} catch {
		// Storage can be blocked; fall through to the next signal.
	}

	try {
		const locale = host.moment?.locale?.();
		if (locale) return locale.toLowerCase();
	} catch {
		// Same: a missing or broken moment is not an error worth surfacing.
	}

	return "zh";
}

/**
 * Whether the interface is drawn in English.
 *
 * Anything that does not start with "zh" counts as English, so a French or
 * Japanese app gets English rather than Chinese. That is the usual deal for a
 * two-language plugin: the wrong language is better than an unreadable one.
 */
export function isEnglish(): boolean {
	if (cached === null) cached = !detect().startsWith("zh");
	return cached;
}

/** Drop the cached language, so the next read detects it again. */
export function resetLanguageCache(): void {
	cached = null;
}

/** Chinese when the interface is Chinese, English otherwise. */
export function t(zh: string, en: string): string {
	return isEnglish() ? en : zh;
}

/**
 * English for a Chinese source string, or the source itself when there is no
 * translation or the interface is Chinese.
 */
export function tr(zh: string): string {
	if (!isEnglish()) return zh;
	return EN[zh] ?? zh;
}
