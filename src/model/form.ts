/**
 * The field list and the answers behind a form node.
 *
 * A form is configured as text, one field per line, `键名 | 类型 | 标签`, for
 * the same reason the check-in takes a list of names: a table of fields as a
 * nested array of props would be unreadable to hand-edit and not worth a
 * sub-editor. The type may be left out, and the label may be left out, because
 * both have the obvious default (`text`, and the key itself).
 *
 * Pure: parsing and validation are tested here, writing the note is not.
 */
import { t } from "../i18n.ts";

export const FORM_FIELD_KINDS = ["text", "textarea", "number", "toggle", "date"] as const;
export type FormFieldKind = (typeof FORM_FIELD_KINDS)[number];

/**
 * Where a submission lands when it opens a new note.
 *
 * To the second, because the point of "write to a new note" is that each
 * submission is its own note: a name that only held the date would collide on
 * the second use.
 */
export const DEFAULT_FORM_NAME_FORMAT = "{YYYY}{MM}{DD}-{HH}{mm}{ss}";

export interface FormField {
	/** Frontmatter key the answer is written to. */
	key: string;
	kind: FormFieldKind;
	/** Shown above the control. */
	label: string;
}

/** What the controls hold: text for most kinds, a boolean for a checkbox. */
export type FormInputs = Record<string, string | boolean>;

export type FormResult =
	| { ok: true; values: Record<string, unknown> }
	| { ok: false; message: string };

/**
 * Type names accepted in the type slot.
 *
 * Chinese as well as English, because the rest of this plugin is written in
 * Chinese and a field list will be typed by the same person who reads the
 * labels. Matching only `textarea` would quietly turn every 多行 field into a
 * single line.
 */
const KIND_ALIASES: Record<string, FormFieldKind> = {
	text: "text",
	文本: "text",
	string: "text",
	single: "text",
	单行: "text",
	textarea: "textarea",
	multiline: "textarea",
	paragraph: "textarea",
	多行: "textarea",
	段落: "textarea",
	number: "number",
	numeric: "number",
	数字: "number",
	数值: "number",
	toggle: "toggle",
	checkbox: "toggle",
	bool: "toggle",
	boolean: "toggle",
	switch: "toggle",
	勾选: "toggle",
	开关: "toggle",
	date: "date",
	日期: "date",
};

/** `键名 | 类型 | 标签`, one per line. Blank lines are ignored. */
export function parseFormFields(text: string): FormField[] {
	const seen = new Set<string>();
	const fields: FormField[] = [];

	for (const line of text.split("\n")) {
		const parts = line.split(/[|｜]/).map((part) => part.trim());
		const key = parts[0];
		if (!key || seen.has(key)) continue;

		const second = parts[1] ?? "";
		const kind = KIND_ALIASES[second.toLowerCase()];
		if (kind) {
			seen.add(key);
			fields.push({ key, kind, label: parts[2] || key });
			continue;
		}

		// No type slot: the second part is the label, or there is no label at all.
		seen.add(key);
		fields.push({ key, kind: "text", label: second || key });
	}

	return fields;
}

/**
 * Turn the controls' contents into frontmatter values.
 *
 * An empty text box writes nothing at all rather than an empty string: a form
 * left half-filled should add the properties it was given, not blank out ones
 * the note already had. A checkbox is always written, because `false` is an
 * answer there, not an absence.
 *
 * Every value is checked before any of them is written. The caller writes the
 * whole object in one go, so a number field holding a stray word must fail here
 * rather than half-filling a note.
 */
export function formValues(fields: readonly FormField[], inputs: FormInputs): FormResult {
	const values: Record<string, unknown> = {};

	for (const field of fields) {
		const raw = inputs[field.key];

		if (field.kind === "toggle") {
			values[field.key] = raw === true;
			continue;
		}

		const text = typeof raw === "string" ? raw.trim() : "";
		if (!text) continue;

		if (field.kind === "number") {
			if (!/^-?\d+(\.\d+)?$/.test(text)) {
				return {
					ok: false,
					message: t(
						`「${field.label}」要填数字，现在是「${text}」`,
						`"${field.label}" must be a number, but it is "${text}"`,
					),
				};
			}
			values[field.key] = Number(text);
			continue;
		}

		if (field.kind === "date") {
			if (!isDate(text)) {
				return {
					ok: false,
					message: t(
						`「${field.label}」要填 YYYY-MM-DD 的日期`,
						`"${field.label}" must be a date in YYYY-MM-DD form`,
					),
				};
			}
			values[field.key] = text;
			continue;
		}

		values[field.key] = text;
	}

	return { ok: true, values };
}

/** A real calendar date in `YYYY-MM-DD`, so `2026-02-30` is refused. */
function isDate(text: string): boolean {
	const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
	if (!match) return false;

	const year = Number(match[1]);
	const month = Number(match[2]);
	const day = Number(match[3]);
	const date = new Date(year, month - 1, day);
	return (
		date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
	);
}
