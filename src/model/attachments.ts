/**
 * Picking the files an attachment library shows.
 *
 * Kept free of `obsidian` so the parts that are easy to get subtly wrong, an
 * extension list typed with dots and capitals, a folder field with a trailing
 * slash, the fact that "no extension filter" must still not show notes, are
 * covered by tests rather than found by looking at a mostly-empty grid.
 */

/** The order choices, declared once so the spec's dropdown is built from here. */
export const ATTACHMENT_SORTS = ["name", "nameDesc", "newest", "oldest"] as const;
export type AttachmentSort = (typeof ATTACHMENT_SORTS)[number];

/**
 * Files that are not attachments.
 *
 * `.md` is a note and `.panel` is a panel; both are what the rest of the plugin
 * is for. An empty extension field means "everything else", and that has to
 * leave these out or the library fills up with the vault's prose.
 */
const NOT_ATTACHMENTS = new Set(["md", "panel"]);

/** Extensions that get a thumbnail rather than a badge. */
const IMAGE_EXTENSIONS = new Set(["png", "jpg", "jpeg", "gif", "webp", "svg", "bmp", "avif"]);

/** One file, reduced to what choosing and drawing one needs. */
export interface AttachmentFile {
	path: string;
	/** Name without the extension, what the tile labels itself with. */
	basename: string;
	/** Lowercase, no leading dot. */
	ext: string;
	ctime: number;
	mtime: number;
}

export interface AttachmentOptions {
	/** Vault-relative folder; empty means the whole vault. */
	folder: string;
	/** Comma-separated extensions, as typed. Empty means all attachments. */
	extensions: string;
	sort: AttachmentSort;
	/** How many tiles to return; the count above them is unaffected. */
	limit: number;
}

export interface AttachmentPick {
	items: AttachmentFile[];
	/** Everything that matched, before `limit` cut it. */
	total: number;
}

/**
 * Turn what someone typed into extension names: `PNG, .jpg，pdf` → `png, jpg, pdf`.
 *
 * Commas are accepted in both widths because the field is typed on a Chinese
 * keyboard as often as not.
 */
export function parseExtensions(text: string): string[] {
	const seen = new Set<string>();
	for (const part of text.split(/[,，;；\s]+/)) {
		const ext = part.trim().replace(/^\.+/, "").toLowerCase();
		if (ext) seen.add(ext);
	}
	return [...seen];
}

/** True when the widget shows thumbnails for `ext`. */
export function isImageExtension(ext: string): boolean {
	return IMAGE_EXTENSIONS.has(ext.toLowerCase().replace(/^\./, ""));
}

function inFolder(path: string, folder: string): boolean {
	const needle = folder.trim().replace(/^\/+|\/+$/g, "");
	if (!needle) return true;
	return path === needle || path.startsWith(`${needle}/`);
}

/** The files under the folder, by extension, in the chosen order. */
export function pickAttachments(
	files: readonly AttachmentFile[],
	options: AttachmentOptions,
): AttachmentPick {
	const wanted = parseExtensions(options.extensions);
	const matched = files.filter((file) => {
		if (!inFolder(file.path, options.folder)) return false;
		if (wanted.length > 0) return wanted.includes(file.ext.toLowerCase());
		return !NOT_ATTACHMENTS.has(file.ext.toLowerCase());
	});

	matched.sort(comparatorFor(options.sort));
	const limit = Math.max(1, Math.floor(options.limit));
	return { items: matched.slice(0, limit), total: matched.length };
}

/**
 * Ties break on the path.
 *
 * Two files saved in the same second, or two names differing only by case,
 * would otherwise swap places between repaints. And a dashboard that
 * reshuffles itself for no visible reason reads as broken.
 */
function comparatorFor(sort: AttachmentSort): (a: AttachmentFile, b: AttachmentFile) => number {
	const byPath = (a: AttachmentFile, b: AttachmentFile) =>
		a.path < b.path ? -1 : a.path > b.path ? 1 : 0;

	switch (sort) {
		case "nameDesc":
			return (a, b) => byPath(b, a);
		case "newest":
			return (a, b) => b.mtime - a.mtime || byPath(a, b);
		case "oldest":
			return (a, b) => a.mtime - b.mtime || byPath(a, b);
		default:
			return byPath;
	}
}
