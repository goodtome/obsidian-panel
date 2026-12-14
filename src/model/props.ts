/**
 * Prop readers.
 *
 * Props come out of JSON, so every value is `unknown` until proven otherwise.
 * a `.panel` is hand-editable, and someone will eventually type `"12"` where a
 * number belongs. These coerce instead of throwing, so one bad value degrades
 * to a default rather than blanking the node.
 */

export function asString(value: unknown, fallback = ""): string {
	return typeof value === "string" ? value : fallback;
}

export function asNumber(value: unknown, fallback: number): number {
	return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

export function asBoolean(value: unknown, fallback = false): boolean {
	return typeof value === "boolean" ? value : fallback;
}

/** One of `allowed`, or `fallback`, for props backed by a select field. */
export function asEnum<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
	return typeof value === "string" && (allowed as readonly string[]).includes(value)
		? (value as T)
		: fallback;
}

export function clamp(value: number, min: number, max: number): number {
	return Math.min(Math.max(value, min), max);
}
