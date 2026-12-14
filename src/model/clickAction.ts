/**
 * What a click does, and what it writes.
 *
 * The `linkKind` prop started out as "where does this go", a note, a search, a
 * URL. It now also covers "do something": run an Obsidian command, set a
 * frontmatter property on a note, or make a note from a template. The parts worth testing are which fields an
 * action needs before it can run at all, and what value a given property kind
 * actually writes. Both are pure, so they live here rather than behind a
 * `Notice` nobody can assert on.
 */

import type { NodeProps } from "../format/schema.ts";
import { asString } from "./props.ts";
import { t } from "../i18n.ts";

/** Every click action, in the order the inspector offers them. */
export const ACTION_KINDS = ["none", "file", "search", "url", "command", "property", "create"] as const;

export type ActionKind = (typeof ACTION_KINDS)[number];

/** The value kinds a `property` action can write. */
export const PROPERTY_KINDS = ["text", "number", "checkbox", "toggle"] as const;

export type PropertyKind = (typeof PROPERTY_KINDS)[number];

/**
 * Whether the props give this action enough to run.
 *
 * Deliberately per-kind: a `command` action with an empty `commandId` is as
 * dead as a `url` action with no URL, and both should render inert rather than
 * as a button that does nothing when pressed.
 */
export function actionIsUsable(props: NodeProps): boolean {
	const kind = asString(props.linkKind, "none");
	switch (kind) {
		case "file":
		case "search":
		case "url":
			return asString(props.linkTarget).trim().length > 0;
		case "command":
			return asString(props.commandId).trim().length > 0;
		case "property":
			// The file may be left empty, "the note I am looking at" is the
			// common case, but a property with no name has nothing to set.
			return asString(props.propertyName).trim().length > 0;
		case "create":
			// Every field has a working default, the vault root, a name to the
			// second, no template, so choosing this action is enough to mean it.
			return true;
		default:
			return false;
	}
}

/**
 * What to write, once the text has been read in the light of its kind.
 *
 * `toggle` carries no value at all: it is read from the note at write time, so
 * the same button flips back and forth instead of pinning one state.
 */
export type PropertyWrite =
	| { kind: "value"; value: string | number | boolean }
	| { kind: "toggle" };

export type PropertyPlan =
	| { ok: true; write: PropertyWrite }
	| { ok: false; message: string };

/**
 * Turn the field text into a write, or into the sentence explaining why not.
 *
 * A number that will not parse is refused rather than written as the string it
 * was typed as: `Number("")` is `0` and `Number("abc")` is `NaN`, and either
 * one silently landing in the frontmatter is worse than a message saying the
 * field is wrong.
 */
export function planPropertyWrite(kind: string, text: string): PropertyPlan {
	switch (kind) {
		case "number": {
			const raw = text.trim();
			if (raw === "") return { ok: false, message: t("这个属性的值还没填", "This property has no value yet") };
			const parsed = Number(raw);
			if (!Number.isFinite(parsed)) {
				return { ok: false, message: t(`「${raw}」不是数字`, `"${raw}" is not a number`) };
			}
			return { ok: true, write: { kind: "value", value: parsed } };
		}
		case "checkbox":
			return { ok: true, write: { kind: "value", value: true } };
		case "toggle":
			return { ok: true, write: { kind: "toggle" } };
		case "text":
		default:
			return { ok: true, write: { kind: "value", value: text } };
	}
}

/** The value to store, given what the property holds now. */
export function applyPropertyWrite(write: PropertyWrite, current: unknown): unknown {
	if (write.kind === "toggle") return current !== true;
	return write.value;
}

/**
 * How the write reads back to a person, for the confirmation.
 *
 * `null` for a toggle, whose result is only known after the write. The caller
 * reports the value that landed rather than a description of the intent.
 */
export function describePropertyWrite(write: PropertyWrite): string | null {
	if (write.kind === "toggle") return null;
	if (typeof write.value === "boolean") return write.value ? t("是", "true") : t("否", "false");
	return String(write.value);
}
