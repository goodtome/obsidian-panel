/**
 * The look a node can be given on top of whatever its own component draws.
 *
 * A border, a shadow, a title alignment and a height cap are not any one
 * component's business: a chart, a calendar and a card all want to be able to
 * say "no border" or "a shadow", and none of them should declare the same four
 * fields. So, like `WIDTH_FIELD` in layout.ts, the inspector adds them to
 * every node, and `NodeFrame` applies them to the frame around the node rather
 * than to the node itself. That is what makes one set of controls work for
 * every type, including the ones added later.
 *
 * Every value has a "leave it alone" default, so a panel written before this
 * existed keeps drawing exactly as it did.
 */

import type { NodeProps } from "../format/schema.ts";
import type { FieldDescriptor } from "./fields.ts";
import { asNumber, asString } from "./props.ts";

export const BORDER_MODES = ["auto", "on", "off"] as const;
export const TITLE_ALIGNS = ["auto", "left", "center", "right"] as const;

export type BorderMode = (typeof BORDER_MODES)[number];
export type TitleAlign = (typeof TITLE_ALIGNS)[number];

/** What the inspector shows before anything has been written into the file. */
export const APPEARANCE_DEFAULTS = {
	border: "auto",
	showShadow: false,
	titleAlign: "auto",
	maxHeight: 0,
} as const;

/** Longest side a component may be capped to, in pixels. */
export const MAX_HEIGHT_LIMIT = 2000;

export const APPEARANCE_FIELDS: FieldDescriptor[] = [
	{
		type: "select",
		key: "border",
		label: "边框",
		options: [
			{ value: "auto", label: "默认" },
			{ value: "on", label: "显示" },
			{ value: "off", label: "隐藏" },
		],
		hint: "默认 = 组件自己决定；显示 = 在外框上画一圈；隐藏 = 卡片本来那圈也去掉",
	},
	{
		type: "toggle",
		key: "showShadow",
		label: "显示阴影",
		hint: "轻微浮起，一排卡片用得上",
	},
	{
		type: "select",
		key: "titleAlign",
		label: "标题对齐",
		options: [
			{ value: "auto", label: "默认" },
			{ value: "left", label: "左" },
			{ value: "center", label: "中" },
			{ value: "right", label: "右" },
		],
		hint: "只管标题；默认由组件自己决定。放在容器上，里面的标题也一起对齐",
	},
	{
		type: "number",
		key: "maxHeight",
		label: "最大高度",
		min: 0,
		max: MAX_HEIGHT_LIMIT,
		step: 20,
		hint: "像素；0 = 不限。超出的内容在组件内部滚动",
	},
];

export type Appearance = {
	border: BorderMode;
	shadow: boolean;
	titleAlign: TitleAlign;
	maxHeight: number;
};

/** Read the four props the way the frame draws them, hand-edited files included. */
export function appearanceOf(props: NodeProps): Appearance {
	return {
		border: pick(props.border, BORDER_MODES),
		shadow: props.showShadow === true,
		titleAlign: pick(props.titleAlign, TITLE_ALIGNS),
		maxHeight: Math.min(
			MAX_HEIGHT_LIMIT,
			Math.max(0, Math.round(asNumber(props.maxHeight, 0))),
		),
	};
}

function pick<T extends string>(value: unknown, allowed: readonly T[]): T {
	const text = asString(value).trim();
	return (allowed as readonly string[]).includes(text) ? (text as T) : allowed[0];
}
