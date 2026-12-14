/**
 * Reading and writing `.panel` files.
 *
 * Parsing is intentionally forgiving, because the format is meant to be
 * hand-editable: a missing id gets generated, a missing `props` becomes `{}`,
 * and a malformed child is dropped with a warning. Only damage that leaves the
 * panel unrenderable, bad JSON, no root, is an error.
 *
 * This module imports nothing from `obsidian` so it can be unit-tested. The
 * adapter it writes through is described structurally, and Obsidian's
 * `DataAdapter` already satisfies it.
 */

import { migrate } from "./migrate.ts";
import { t } from "../i18n.ts";
import {
	FORMAT_ID,
	FORMAT_VERSION,
	isNodeLike,
	type NodeId,
	type PanelFile,
	type PanelNode,
} from "./schema.ts";

export class PanelParseError extends Error {
	constructor(message: string) {
		super(message);
		this.name = "PanelParseError";
	}
}

export interface ParseResult {
	file: PanelFile;
	/** Non-fatal problems found while reading; surfaced to the user. */
	warnings: string[];
	/** Version the file was at on disk, if it had to be upgraded. */
	migratedFrom: number | null;
}

export function parsePanel(text: string): ParseResult {
	let raw: unknown;
	try {
		raw = JSON.parse(text);
	} catch (error) {
		throw new PanelParseError(
			`${t("不是合法的 JSON：", "Not valid JSON: ")}${(error as Error).message}`,
		);
	}
	return fromRaw(raw);
}

export type SafeParse =
	| { ok: true; result: ParseResult }
	| { ok: false; error: string };

export function parsePanelSafe(text: string): SafeParse {
	try {
		return { ok: true, result: parsePanel(text) };
	} catch (error) {
		return { ok: false, error: error instanceof Error ? error.message : String(error) };
	}
}

function fromRaw(raw: unknown): ParseResult {
	if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
		throw new PanelParseError(t("面板文件的顶层必须是一个对象", "A panel file must start with an object"));
	}

	const source = raw as Record<string, unknown>;
	const warnings: string[] = [];

	if (typeof source.format === "string" && source.format !== FORMAT_ID) {
		throw new PanelParseError(
			`${t("不是 Panel 文件（format 为", "Not a Panel file (format is")} "${source.format}")`,
		);
	}
	if (source.format === undefined) {
		warnings.push(
			t(
				'文件缺少 "format" 字段，已按 Panel 文件读取',
				'File has no "format" field, so it was read as a Panel file',
			),
		);
	}

	if (!isNodeLike(source.root)) {
		throw new PanelParseError(
			t('面板文件缺少 "root"，或 root 不是一个节点', 'Panel file has no "root", or root is not a node'),
		);
	}

	const state: IdState = { used: new Set<string>(), counter: 0 };
	const root = normalizeNode(source.root, state, warnings, "root");

	const version =
		typeof source.version === "number" && Number.isFinite(source.version)
			? source.version
			: FORMAT_VERSION;
	if (typeof source.version !== "number") {
		warnings.push(
			t(
				`文件缺少 "version" 字段，已按 v${FORMAT_VERSION} 读取`,
				`File has no "version" field, so it was read as v${FORMAT_VERSION}`,
			),
		);
	}

	const file: PanelFile = { format: FORMAT_ID, version, root };
	const { migratedFrom, applied } = migrate(file);
	for (const description of applied) {
		warnings.push(`${t("已升级文件格式：", "Upgraded file format: ")}${description}`);
	}
	if (migratedFrom !== null && applied.length === 0) {
		// Older than the chain's first entry, so there was no step to run.
		// the version was just stamped forward.
		warnings.push(
			`${t("已升级文件格式：", "Upgraded file format: ")}v${migratedFrom} → v${FORMAT_VERSION}`,
		);
	}

	return { file, warnings, migratedFrom };
}

interface IdState {
	used: Set<string>;
	counter: number;
}

function normalizeNode(
	node: PanelNode,
	state: IdState,
	warnings: string[],
	where: string,
): PanelNode {
	const id = reserveId(node.id, state, warnings, where);
	const props =
		typeof node.props === "object" && node.props !== null && !Array.isArray(node.props)
			? (node.props as Record<string, unknown>)
			: {};

	const normalized: PanelNode = { id, type: node.type, props };

	const children = node.children;
	if (children === undefined) return normalized;
	if (!Array.isArray(children)) {
		warnings.push(
			t(`${where} 的 children 不是数组，已忽略`, `${where}: children is not an array, so it was ignored`),
		);
		return normalized;
	}

	normalized.children = children
		.map((child, index) => {
			if (!isNodeLike(child)) {
				warnings.push(
					t(
						`${where} 的第 ${index + 1} 个子节点不是有效节点，已丢弃`,
						`${where}: child ${index + 1} is not a valid node and was dropped`,
					),
				);
				return null;
			}
			return normalizeNode(child, state, warnings, `${where} > ${child.type}`);
		})
		.filter((child): child is PanelNode => child !== null);

	return normalized;
}

function reserveId(
	raw: NodeId | unknown,
	state: IdState,
	warnings: string[],
	where: string,
): NodeId {
	if (typeof raw === "string" && raw.length > 0) {
		if (!state.used.has(raw)) {
			state.used.add(raw);
			return raw;
		}
		warnings.push(
			t(`${where} 的 id "${raw}" 重复，已重新分配`, `${where}: id "${raw}" is duplicated and was reassigned`),
		);
	}
	return generateId(state);
}

function generateId(state: IdState): NodeId {
	let candidate = "";
	do {
		state.counter += 1;
		candidate = `n${state.counter}`;
	} while (state.used.has(candidate));
	state.used.add(candidate);
	return candidate;
}

export function serializePanel(file: PanelFile): string {
	return `${JSON.stringify(file, null, 2)}\n`;
}
