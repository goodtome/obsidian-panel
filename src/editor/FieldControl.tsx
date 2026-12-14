import { useEffect, useState } from "react";
import type { KeyboardEvent, ReactNode } from "react";

import type { NodeProps, PanelNode } from "../format/schema.ts";
import type { FieldDescriptor } from "../model/fields.ts";
import { asString } from "../model/props.ts";
import type { RenderContextValue } from "../view/RenderContext.ts";
import { FilePicker, FolderPicker, CommandPicker } from "./Pickers.ts";
import { commandName } from "../commands.ts";
import { setPropAction } from "./actions.ts";
import { t, tr } from "../i18n.ts";

/**
 * Controls that change continuously as you use them, rather than once per
 * gesture. A run of their changes is one undo step: typing a word is not one
 * undo per letter, and dragging a slider is not one per pixel.
 *
 * A toggle or a dropdown is deliberately not on this list. Two clicks on the
 * same one are two gestures, and undo should take back the second alone.
 */
const CONTINUOUS: ReadonlySet<FieldDescriptor["type"]> = new Set([
	"text",
	"textarea",
	"number",
	"slider",
	"color",
]);

/**
 * One row of the inspector.
 *
 * Everything here is driven by the descriptor, so adding a field to a component
 * spec, or a whole new component type, needs no code in this file.
 */
export function FieldControl({
	field,
	props,
	node,
	ctx,
}: {
	field: FieldDescriptor;
	props: NodeProps;
	node: PanelNode;
	ctx: RenderContextValue;
}) {
	const value = props[field.key];
	const run = CONTINUOUS.has(field.type) ? `${node.id}:${field.key}` : undefined;
	const commit = (next: unknown) => setPropAction(ctx, node.id, field.key, next, run);

	let control: ReactNode = null;
	switch (field.type) {
		case "text":
			control = (
				<input
					type="text"
					className="panel-field__input"
					value={asString(value)}
					placeholder={field.placeholder ? tr(field.placeholder) : undefined}
					onChange={(event) => commit(event.target.value)}
				/>
			);
			break;

		case "textarea":
			control = (
				<textarea
					className="panel-field__input panel-field__textarea"
					rows={field.rows ?? 5}
					value={asString(value)}
					placeholder={field.placeholder ? tr(field.placeholder) : undefined}
					onChange={(event) => commit(event.target.value)}
				/>
			);
			break;

		case "number":
			control = (
				<NumberControl
					value={value}
					min={field.min}
					max={field.max}
					step={field.step}
					onCommit={commit}
				/>
			);
			break;

		case "toggle":
			control = <Toggle checked={value === true} onChange={commit} />;
			break;

		case "select":
			control = (
				<select
					className="dropdown panel-field__select"
					value={asString(value)}
					onChange={(event) => commit(event.target.value)}
				>
					{field.options.map((option) => (
						<option key={option.value} value={option.value}>
							{tr(option.label)}
						</option>
					))}
				</select>
			);
			break;

		case "color":
			control = (
				<input
					type="color"
					className="panel-field__color"
					value={asString(value, "#888888")}
					onChange={(event) => commit(event.target.value)}
				/>
			);
			break;

		case "slider":
			control = (
				<SliderControl
					value={value}
					min={field.min}
					max={field.max}
					step={field.step ?? 1}
					onCommit={commit}
				/>
			);
			break;

		case "file":
			control = (
				<PathControl
					value={asString(value)}
					onCommit={commit}
					onBrowse={() => new FilePicker(ctx.app, field.extensions ?? [], commit).open()}
				/>
			);
			break;

		case "folder":
			control = (
				<PathControl
					value={asString(value)}
					onCommit={commit}
					onBrowse={() => new FolderPicker(ctx.app, commit).open()}
				/>
			);
			break;

		case "command":
			control = (
				<PathControl
					value={asString(value)}
					placeholder={t("命令 ID，例如 app:open-settings", "Command id, e.g. app:open-settings")}
					onCommit={commit}
					onBrowse={() => new CommandPicker(ctx.app, commit).open()}
				/>
			);
			break;
	}

	// A command id is unreadable on its own, so the row says which command it is
	// once it resolves. An id that no longer resolves falls back to the field's
	// own hint rather than to nothing. The likely cause is a plugin that
	// renamed or uninstalled it, and a blank line hides that.
	const hint =
		field.type === "command"
			? (commandName(ctx.app, asString(value).trim()) ?? (field.hint ? tr(field.hint) : undefined))
			: field.hint
				? tr(field.hint)
				: undefined;

	return (
		<div className="panel-field">
			<div className="panel-field__label">{tr(field.label)}</div>
			<div className="panel-field__control">{control}</div>
			{hint ? <div className="panel-field__hint">{hint}</div> : null}
		</div>
	);
}

/**
 * Keeps a local draft so the field can be emptied and retyped.
 *
 * A parseable value is committed as it is typed rather than on blur, so a
 * number is never left sitting in the field, and therefore never lost,
 * because the tab was closed or the window lost focus first. Clamping to the
 * declared range waits for blur, so typing `120` into a 0–100 field is not
 * fought halfway through.
 */
function NumberControl({
	value,
	min,
	max,
	step,
	onCommit,
}: {
	value: unknown;
	min?: number;
	max?: number;
	step?: number;
	onCommit: (value: number) => void;
}) {
	const external = typeof value === "number" ? String(value) : "";
	const [draft, setDraft] = useState(external);
	const [focused, setFocused] = useState(false);

	useEffect(() => {
		if (!focused) setDraft(external);
	}, [external, focused]);

	const onType = (raw: string) => {
		setDraft(raw);
		const parsed = Number(raw);
		if (raw.trim() !== "" && Number.isFinite(parsed)) onCommit(parsed);
	};

	const onDone = () => {
		setFocused(false);
		const parsed = Number(draft);
		if (draft.trim() === "" || !Number.isFinite(parsed)) {
			setDraft(external);
			return;
		}
		const bounded = Math.min(
			Math.max(parsed, min ?? Number.NEGATIVE_INFINITY),
			max ?? Number.POSITIVE_INFINITY,
		);
		setDraft(String(bounded));
		if (bounded !== parsed) onCommit(bounded);
	};

	return (
		<input
			type="number"
			className="panel-field__input"
			value={draft}
			min={min}
			max={max}
			step={step}
			onFocus={() => setFocused(true)}
			onChange={(event) => onType(event.target.value)}
			onBlur={onDone}
			onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => {
				if (event.key === "Enter") onDone();
			}}
		/>
	);
}

function SliderControl({
	value,
	min,
	max,
	step,
	onCommit,
}: {
	value: unknown;
	min: number;
	max: number;
	step: number;
	onCommit: (value: number) => void;
}) {
	const current = typeof value === "number" ? value : min;
	return (
		<div className="panel-field__slider">
			<input
				type="range"
				min={min}
				max={max}
				step={step}
				value={current}
				onChange={(event) => onCommit(Number(event.target.value))}
			/>
			<span className="panel-field__sliderValue">{current}</span>
		</div>
	);
}

/** Obsidian's own switch markup, so it matches the rest of the settings UI. */
function Toggle({ checked, onChange }: { checked: boolean; onChange: (value: boolean) => void }) {
	return (
		<div
			className={`checkbox-container${checked ? " is-enabled" : ""}`}
			role="switch"
			aria-checked={checked}
			tabIndex={0}
			onClick={() => onChange(!checked)}
			onKeyDown={(event) => {
				if (event.key === "Enter" || event.key === " ") {
					event.preventDefault();
					onChange(!checked);
				}
			}}
		>
			<input type="checkbox" checked={checked} readOnly tabIndex={-1} />
		</div>
	);
}

/** A path you can type, with a picker for when you would rather not. */
function PathControl({
	value,
	placeholder,
	onCommit,
	onBrowse,
}: {
	value: string;
	placeholder?: string;
	onCommit: (value: string) => void;
	onBrowse: () => void;
}) {
	return (
		<div className="panel-field__path">
			<input
				type="text"
				className="panel-field__input"
				value={value}
				placeholder={placeholder}
				onChange={(event) => onCommit(event.target.value)}
			/>
			<button
				type="button"
				className="panel-field__browse"
				title={t("从库里选择", "Choose from the vault")}
				aria-label={t("从库里选择", "Choose from the vault")}
				onClick={onBrowse}
			>
				{t("选择", "Choose")}
			</button>
		</div>
	);
}
