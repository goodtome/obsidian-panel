/**
 * Picking an excerpt out of the vault.
 *
 * A quote widget is only pleasant if it is *stable*: a dashboard repaints
 * whenever the vault changes, and a new random line on every repaint is noise,
 * not serendipity. So the choice is seeded, by the date for a daily quote, by
 * a token minted once per mount for a per-open one, and the seed also picks
 * which file to read, so showing one line does not mean reading every note.
 *
 * Pure: extraction and selection are covered by tests. Reading files is the
 * caller's job.
 */

/** Paragraphs shorter than this are usually a label, not a thought. */
const MIN_LENGTH = 6;

/** Longer than this and it stops reading as a quote and starts reading as a page. */
const MAX_LENGTH = 280;

/** How many candidate files to try before giving up on a seed. */
export const QUOTE_ATTEMPTS = 12;

/** Everything that makes a line plumbing rather than prose. */
const SKIP_PREFIX =
	/^(#{1,6}\s|[-*+•·]\s|\d{1,2}[.、)）]\s*|>|\||```|~~~|!\[|\[\[|---|%%|<\/?[a-z])/;

/** Template syntax that never resolved: a printed `<% tp... %>` is not a quote. */
const LEFTOVER = /<%|\{\{|\[\^/;

/**
 * A URL in the paragraph, bare or as a link target.
 *
 * Notes in this vault hold sync share links, which carry an access key. A card
 * that picks one at random puts a credential on the dashboard, so a paragraph
 * with a URL in it is not a candidate at all. That also drops the "here is the
 * thing, see this address" kind of line, which reads badly out of context.
 */
const URL = /(?:https?:\/\/|obsidian:\/\/|ftp:\/\/)/i;

/**
 * The paragraphs of a note that are worth quoting.
 *
 * Frontmatter, headings, list items, tables, code and embeds are dropped: they
 * are structure, and a random table row makes the widget look broken rather
 * than surprising. What survives is the prose, which in this vault is most of
 * the note.
 */
export function quoteParagraphs(markdown: string): string[] {
	const body = stripFrontMatter(markdown);
	const blocks: string[] = [];
	let current: string[] = [];
	let inFence = false;

	const flush = () => {
		if (current.length > 0) blocks.push(current.join("\n"));
		current = [];
	};

	for (const line of body.split("\n")) {
		if (/^\s*(```|~~~)/.test(line)) {
			inFence = !inFence;
			flush();
			continue;
		}
		if (inFence) continue;
		if (line.trim() === "") {
			flush();
			continue;
		}
		current.push(line);
	}
	flush();

	const seen = new Set<string>();
	const quotes: string[] = [];
	for (const block of blocks) {
		const raw = block.replace(/\s+/g, " ").trim();
		// A line that is nothing but links is an index entry, not a sentence.
		// checked before the markup is stripped, because afterwards it is
		// indistinguishable from prose.
		if (onlyLinks(raw) || onlyTags(raw)) continue;

		const text = plainText(raw);
		if (text.length < MIN_LENGTH || text.length > MAX_LENGTH) continue;
		// Checked after stripping, so a markdown link keeps its readable text (its
		// target is gone by now) while a bare address still disqualifies the line.
		if (SKIP_PREFIX.test(text) || LEFTOVER.test(text) || URL.test(text)) continue;
		if (seen.has(text)) continue;
		seen.add(text);
		quotes.push(text);
	}
	return quotes;
}

/** True when every tag is stripped and nothing is left. */
function onlyTags(text: string): boolean {
	if (!/(^|\s)#[^\s#]/.test(text)) return false;
	return text.replace(/#[^\s#]+/g, "").replace(/[\s，,。、；;：:·\u2014-]/g, "").length === 0;
}

/** True when removing every link leaves nothing worth reading. */
function onlyLinks(text: string): boolean {
	const rest = text
		.replace(/!?\[\[[^\]]+\]\]/g, "")
		.replace(/!?\[[^\]]*\]\([^)]*\)/g, "")
		.replace(/[\s，,。、；;：:！!？?·\u2014-]/g, "");
	return rest.length === 0;
}

/**
 * The paragraph as it should read on a card.
 *
 * The widget shows plain text, not a markdown render, so a wikilink left as-is
 * would appear with its brackets. Visibly a link only to the source, noise to
 * the reader. Emphasis marks go too; underscores do not, because they are part
 * of the filenames this vault is full of.
 */
export function plainText(text: string): string {
	return text
		.replace(/!\[\[[^\]]+\]\]/g, "")
		.replace(/!\[[^\]]*\]\([^)]*\)/g, "")
		.replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, "$2")
		.replace(/\[\[([^\]]+)\]\]/g, "$1")
		.replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
		.replace(/[*`~]{1,3}/g, "")
		.replace(/==/g, "")
		.trim();
}

function stripFrontMatter(markdown: string): string {
	const match = /^---\r?\n[\s\S]*?\r?\n---\r?\n?/.exec(markdown);
	return match ? markdown.slice(match[0].length) : markdown;
}

/**
 * FNV-1a, so a seed maps to the same offset every time and on every machine.
 *
 * `Math.random` would be shorter and worse: the same seed has to give the same
 * quote across the repaints that follow, and across a reload of the app.
 */
export function seedHash(seed: string): number {
	let hash = 0x811c9dc5;
	for (let index = 0; index < seed.length; index += 1) {
		hash ^= seed.charCodeAt(index);
		hash = Math.imul(hash, 0x01000193);
	}
	return hash >>> 0;
}

/** An index into `length` items, chosen by `seed`. */
export function seedIndex(seed: string, length: number): number {
	if (length <= 0) return 0;
	return seedHash(seed) % length;
}

/** The day `YYYY-MM-DD`, which is what makes a daily quote change at midnight. */
export function daySeed(date: Date): string {
	const pad = (value: number) => String(value).padStart(2, "0");
	return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
