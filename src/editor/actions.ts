/**
 * Editor actions.
 *
 * Each one is a thin adapter from a user gesture to a pure `tree.ts` operation:
 * compute the next tree, hand it to `apply`. Keeping them here means the frame
 * and the inspector contain no tree logic at all.
 */

import { newNode } from "../format/schema.ts";
import { defaultProps, getSpec } from "../model/registry.ts";
import {
	duplicateNode,
	findParent,
	insertChild,
	moveNode,
	moveWithinParent,
	nextNodeId,
	removeNode,
	updateProps,
} from "../model/tree.ts";
import type { RenderContextValue } from "../view/RenderContext.ts";

export function addChild(ctx: RenderContextValue, parentId: string, type: string): void {
	if (!getSpec(type)) return;

	const id = nextNodeId(ctx.file.root);
	const child = newNode(id, type, defaultProps(type));
	ctx.apply({ ...ctx.file, root: insertChild(ctx.file.root, parentId, child) });
	ctx.select(id);
}

export function removeNodeAction(ctx: RenderContextValue, id: string): void {
	// No parent means this is the root, and a panel always has one.
	if (!findParent(ctx.file.root, id)) return;

	ctx.apply({ ...ctx.file, root: removeNode(ctx.file.root, id) });
	if (ctx.selectedId === id) ctx.select(null);
}

export function duplicateNodeAction(ctx: RenderContextValue, id: string): void {
	const result = duplicateNode(ctx.file.root, id);
	if (!result) return;

	ctx.apply({ ...ctx.file, root: result.root });
	ctx.select(result.newId);
}

export function moveSiblingAction(ctx: RenderContextValue, id: string, delta: number): void {
	ctx.apply({ ...ctx.file, root: moveWithinParent(ctx.file.root, id, delta) });
}

export function moveToAction(
	ctx: RenderContextValue,
	id: string,
	parentId: string,
	index: number,
): void {
	const next = moveNode(ctx.file.root, id, parentId, index);
	if (next === ctx.file.root) return;
	ctx.apply({ ...ctx.file, root: next });
}

export function setPropAction(
	ctx: RenderContextValue,
	id: string,
	key: string,
	value: unknown,
	run?: string,
): void {
	ctx.apply({ ...ctx.file, root: updateProps(ctx.file.root, id, { [key]: value }) }, run);
}
