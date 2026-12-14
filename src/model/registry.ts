/**
 * The component registry.
 *
 * One `ComponentSpec` describes a node type completely, its defaults and its
 * editable fields. Rendering is wired up separately in `src/nodes/index.tsx`,
 * which keeps this module free of React and `obsidian` imports and therefore
 * runnable under `node --test`.
 */

import type { NodeProps } from "../format/schema.ts";
import type { FieldDescriptor } from "./fields.ts";
import { asEnum } from "./props.ts";
import { tr } from "../i18n.ts";

export interface ComponentSpec {
	/** Value stored in `PanelNode.type`. Stable, never rename. */
	type: string;
	/** Name shown in the add-node picker. */
	label: string;
	/** Lucide icon name. */
	icon: string;
	/** Container types may hold children. */
	container: boolean;
	/** One line under the label in the add-node picker. */
	description?: string;
	createDefaults(): NodeProps;
	fields: readonly FieldDescriptor[];
}

const specs = new Map<string, ComponentSpec>();

/**
 * What reading one `select` prop needs, worked out once per (type, key).
 *
 * Every node render reads a handful of select props, and each read used to
 * rebuild the spec's defaults and scan its fields, work that cannot differ
 * between two reads of the same key. Cleared on registration rather than
 * invalidated per entry: specs are declared at load, so the map is only ever
 * wrong between a `registerSpec` and the next read, and there is no cheaper way
 * to be sure than to drop it.
 */
const selectReads = new Map<string, SelectRead>();

interface SelectRead {
	/** The spec's declared default, or `""` when that default is not a string. */
	fallback: string;
	/** The accepted values, or `null` when this key is not declared as a select. */
	values: readonly string[] | null;
}

export function registerSpec(spec: ComponentSpec): ComponentSpec {
	if (specs.has(spec.type)) {
		throw new Error(`Panel: duplicate component spec for type "${spec.type}"`);
	}
	specs.set(spec.type, spec);
	selectReads.clear();
	return spec;
}

export function getSpec(type: string): ComponentSpec | undefined {
	return specs.get(type);
}

export function allSpecs(): ComponentSpec[] {
	return [...specs.values()];
}

/**
 * The specs matching what someone typed into the add-node picker.
 *
 * Matches label, type and description, because all three are things a person
 * half-remembers: 「引用」 is the label, `reference` the type, 「嵌另一个面板」 the
 * description. An empty query returns everything in registration order; the
 * order is not re-sorted by relevance, since the list a user learns is the
 * stable one.
 *
 * `from` is for tests and for a caller holding its own list; normally the
 * registry itself.
 */
export function searchSpecs(
	query: string,
	from: readonly ComponentSpec[] = allSpecs(),
): ComponentSpec[] {
	const needle = query.trim().toLowerCase();
	if (!needle) return [...from];
	return from.filter((spec) =>
		[
			spec.label,
			spec.type,
			spec.description ?? "",
			tr(spec.label),
			spec.description ? tr(spec.description) : "",
		]
			.join(" ")
			.toLowerCase()
			.includes(needle),
	);
}

/** Defaults for a fresh node of this type, or `{}` for an unknown type. */
export function defaultProps(type: string): NodeProps {
	return specs.get(type)?.createDefaults() ?? {};
}

/**
 * Fill in any props the type declares but the node does not carry.
 *
 * Only *adds*: unknown keys are preserved, so a file written by a newer build
 * survives a round-trip through an older one instead of losing settings.
 */
export function withDefaults(type: string, props: NodeProps): NodeProps {
	const spec = specs.get(type);
	if (!spec) return { ...props };
	const merged = spec.createDefaults();
	for (const [key, value] of Object.entries(props)) merged[key] = value;
	return merged;
}

/**
 * A `select`-backed prop, read against its own declaration.
 *
 * Both the accepted values and the fallback come from the spec the inspector
 * reads, so a node cannot hold a private copy of the list that a spec change
 * forgot to update. A copy is worse than it sounds: the inspector would offer a
 * value the node quietly renders as its default, which looks like the setting
 * not working rather than like a bug.
 *
 * Anything off the list, a typo in a hand-edited `.panel`, an option from a
 * newer build, becomes the declared default rather than an unstyled class
 * name. That matters because renderers get the raw props: `withDefaults` runs
 * in the inspector, not on the way to the screen, so a node's own fallback is
 * the only thing standing behind a missing key.
 *
 * The declaration is read once per (type, key) and kept; see `selectReads`.
 */
export function selectProp(type: string, key: string, props: NodeProps): string {
	const read = selectRead(type, key);

	if (read.values === null) {
		// Only reachable when a spec key was renamed and a node was not. Say so
		// once per render instead of falling back in silence forever.
		console.warn(`Panel: ${type}.${key} is not a select field`);
		return read.fallback;
	}

	return asEnum(props[key], read.values, read.fallback);
}

function selectRead(type: string, key: string): SelectRead {
	const cacheKey = `${type}\u0000${key}`;
	const cached = selectReads.get(cacheKey);
	if (cached) return cached;

	const spec = specs.get(type);
	const declared = spec?.createDefaults()[key];
	const field = spec?.fields.find((candidate) => candidate.key === key);
	const read: SelectRead = {
		fallback: typeof declared === "string" ? declared : "",
		values: field?.type === "select" ? field.options.map((option) => option.value) : null,
	};

	selectReads.set(cacheKey, read);
	return read;
}
