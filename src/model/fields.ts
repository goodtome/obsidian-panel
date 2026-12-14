/**
 * Field descriptors.
 *
 * A `ComponentSpec` declares its editable surface as data, and `Inspector.tsx`
 * renders whatever it is handed. That is what keeps "add a component type" down
 * to one file: no form code is written per type.
 *
 * Deliberately flat, no nested object fields. Anything nested in a component's
 * props (an action, a filter) is modelled as two sibling fields instead, which
 * keeps both the inspector and hand-editing a `.panel` simple.
 */

import type { NodeProps } from "../format/schema.ts";

export interface FieldBase {
	/** Key inside the node's `props`. */
	key: string;
	label: string;
	/** Shown as a tooltip / under the control. */
	hint?: string;
	/** Hide the field unless the current props make it relevant. */
	when?: (props: NodeProps) => boolean;
}

export interface TextField extends FieldBase {
	type: "text";
	placeholder?: string;
}

export interface TextareaField extends FieldBase {
	type: "textarea";
	rows?: number;
	placeholder?: string;
}

export interface NumberField extends FieldBase {
	type: "number";
	min?: number;
	max?: number;
	step?: number;
	placeholder?: string;
}

export interface ToggleField extends FieldBase {
	type: "toggle";
}

export interface SelectField extends FieldBase {
	type: "select";
	options: ReadonlyArray<{ value: string; label: string }>;
}

export interface ColorField extends FieldBase {
	type: "color";
}

export interface SliderField extends FieldBase {
	type: "slider";
	min: number;
	max: number;
	step?: number;
}

/** A vault file picker; `value` is a vault-relative path. */
export interface FileField extends FieldBase {
	type: "file";
	extensions?: readonly string[];
}

/** A vault folder picker; `value` is a vault-relative path. */
export interface FolderField extends FieldBase {
	type: "folder";
}

/** An Obsidian command id, chosen from the app's command registry. */
export interface CommandField extends FieldBase {
	type: "command";
}

export type FieldDescriptor =
	| TextField
	| TextareaField
	| NumberField
	| ToggleField
	| SelectField
	| ColorField
	| SliderField
	| FileField
	| FolderField
	| CommandField;

/** Fields currently applicable, in declaration order. */
export function visibleFields(
	fields: readonly FieldDescriptor[],
	props: NodeProps,
): FieldDescriptor[] {
	return fields.filter((field) => field.when?.(props) ?? true);
}
