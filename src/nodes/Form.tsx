import { useMemo, useState } from "react";
import { Notice } from "obsidian";
import type { App, TFile } from "obsidian";

import { t } from "../i18n.ts";
import type { FormField, FormInputs } from "../model/form.ts";
import { DEFAULT_FORM_NAME_FORMAT, formValues, parseFormFields } from "../model/form.ts";
import { dailyNoteTarget, expandDayTokens } from "../model/dailyNote.ts";
import { asString } from "../model/props.ts";
import { selectProp } from "../model/registry.ts";
import { useRenderContext } from "../view/RenderContext.ts";
import { createNoteFile, uniqueTarget } from "./dailyNote.ts";
import type { NodeRenderProps } from "./manifest.ts";
import { targetFile } from "./propertyWrite.ts";
import { setProperties } from "./vaultWrite.ts";

/**
 * A small form whose answers become a note's properties.
 *
 * Two ways to land a submission: into a note the panel was opened beside, or
 * into a new note named for the moment of submission. Both are frontmatter
 * writes, which is what makes the answers usable. A `评分: 4` is a number a
 * chart can count, not a line of text in a body.
 *
 * The submission button belongs to the node. A form is a place on a dashboard,
 * not a command: the panel is the thing you open to fill it in.
 */
export function FormNode({ node }: NodeRenderProps) {
	const ctx = useRenderContext();

	const title = asString(node.props.title).trim();
	const fields = useMemo(() => parseFormFields(asString(node.props.fields)), [node.props.fields]);
	const submitTo = selectProp(node.type, "submitTo", node.props);
	const [inputs, setInputs] = useState<FormInputs>({});
	const [busy, setBusy] = useState(false);

	const set = (key: string, value: string | boolean) =>
		setInputs((current) => ({ ...current, [key]: value }));

	const submit = async () => {
		if (!ctx.interactive || busy) return;

		if (fields.length === 0) {
			new Notice(t("Panel：这个表单还没有字段，在属性里一行写一个", "Panel: this form has no fields yet. Enter one per line in the properties."));
			return;
		}

		// Validate everything before anything is written.
		const result = formValues(fields, inputs);
		if (!result.ok) {
			new Notice(`${t("Panel：", "Panel: ")}${result.message}`);
			return;
		}

		setBusy(true);
		try {
			const file =
				submitTo === "file"
					? await existingTarget(ctx.app, asString(node.props.file))
					: await newNote(ctx.app, node.props);
			if (!file) return;

			await setProperties(ctx.app, file, result.values);
			new Notice(`${t("Panel：已写入", "Panel: written to")} ${file.basename}`);
			setInputs({});
		} catch (error) {
			new Notice(`${t("Panel：写入失败，", "Panel: write failed, ")}${String(error)}`);
		} finally {
			setBusy(false);
		}
	};

	return (
		<form
			className="panel-node panel-form"
			onSubmit={(event) => {
				event.preventDefault();
				void submit();
			}}
		>
			{title ? <div className="panel-form__title">{title}</div> : null}

			{fields.length === 0 ? (
				<div className="panel-form__empty">{t("还没有字段，在属性里一行写一个", "No fields yet. Enter one per line in the properties.")}</div>
			) : (
				<>
					{fields.map((field) => (
						<label className="panel-form__field" key={field.key}>
							<span className="panel-form__label">{field.label}</span>
							<Control
								field={field}
								value={inputs[field.key]}
								disabled={!ctx.interactive}
								onChange={(value) => set(field.key, value)}
							/>
						</label>
					))}
					<button
						type="submit"
						className="panel-form__submit"
						disabled={!ctx.interactive || busy}
					>
						{busy ? t("写入中…", "Writing...") : t("提交", "Submit")}
					</button>
				</>
			)}
		</form>
	);
}

function Control({
	field,
	value,
	disabled,
	onChange,
}: {
	field: FormField;
	value: string | boolean | undefined;
	disabled: boolean;
	onChange(value: string | boolean): void;
}) {
	if (field.kind === "toggle") {
		return (
			<input
				className="panel-form__control"
				type="checkbox"
				disabled={disabled}
				checked={value === true}
				onChange={(event) => onChange(event.target.checked)}
			/>
		);
	}

	if (field.kind === "textarea") {
		return (
			<textarea
				className="panel-form__control"
				rows={3}
				disabled={disabled}
				value={typeof value === "string" ? value : ""}
				onChange={(event) => onChange(event.target.value)}
			/>
		);
	}

	const type = field.kind === "number" ? "number" : field.kind === "date" ? "date" : "text";
	return (
		<input
			className="panel-form__control"
			type={type}
			disabled={disabled}
			value={typeof value === "string" ? value : ""}
			onChange={(event) => onChange(event.target.value)}
		/>
	);
}

/** The note a submission is written into, or a notice saying why not. */
async function existingTarget(app: App, configured: string): Promise<TFile | null> {
	const file = targetFile(app, configured);
	if (!file) {
		new Notice(t("Panel：没找到要写进的笔记，先打开一篇，或在表单里指定文件", "Panel: no note to write into. Open one first, or name a file in the form."));
		return null;
	}
	if (file.extension !== "md") {
		new Notice(`${t("Panel：", "Panel: ")}${file.path} ${t("不是 markdown 笔记，没有属性可写", "is not a Markdown note, so it has no properties to write")}`);
		return null;
	}
	return file;
}

/**
 * A new note for this submission.
 *
 * The name is opened to the second, so two submissions never share one, and
 * if a name is somehow taken anyway, a suffix keeps the second answer instead
 * of overwriting the first.
 */
async function newNote(app: App, props: Record<string, unknown>): Promise<TFile | null> {
	const now = new Date();
	const folder = expandDayTokens(asString(props.folder), now);
	const format =
		asString(props.nameFormat, DEFAULT_FORM_NAME_FORMAT).trim() || DEFAULT_FORM_NAME_FORMAT;
	const target = uniqueTarget(app, dailyNoteTarget(folder, expandDayTokens(format, now)));

	try {
		// The same template route the calendar and the check-in use: Templater
		// fills the file, and the answers are written into its frontmatter
		// afterwards, so a template that sets properties keeps them.
		return await createNoteFile(app, target, asString(props.template).trim());
	} catch (error) {
		new Notice(`${t("Panel：新建", "Panel: could not create")} ${target.path}: ${String(error)}`);
		return null;
	}
}
