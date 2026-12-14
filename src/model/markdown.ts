/**
 * The small amount of Markdown handling a panel needs before handing the rest
 * to Obsidian's own renderer.
 *
 * One job so far: a note read from disk arrives with its frontmatter still on
 * top, and the renderer would draw that block as a paragraph of `---` and
 * `key: value` lines. Obsidian strips it before rendering a note's own body; a
 * node showing a note has to do the same.
 *
 * Pure, and kept out of the node, so the awkward cases, a `---` that is just a
 * horizontal rule, an unclosed block, CRLF line endings, are tests rather than
 * something noticed in a dashboard.
 */

/**
 * A frontmatter block at the very start of the text: an opening `---` line, a
 * closing `---` line, and a line break after it.
 *
 * The opening delimiter must be on the first line, which is what makes a
 * horizontal rule later in the body safe. A block with no closing delimiter is
 * not frontmatter. Obsidian reads it the same way, so the lazy body needs a
 * real closing line to match at all.
 */
const FRONTMATTER = /^\uFEFF?---[ \t]*\r?\n(?:[\s\S]*?\r?\n)?---[ \t]*(?:\r?\n|$)/;

/** The body of a note's text, with any frontmatter block removed. */
export function stripFrontmatter(text: string): string {
	const match = FRONTMATTER.exec(text);
	if (!match) return text;
	return text.slice(match[0].length).replace(/^\r?\n/, "");
}
