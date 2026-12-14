/**
 * The built-in component types.
 *
 * Adding a type means adding one `registerSpec` call here plus one renderer in
 * `src/nodes/index.tsx`, the inspector, the add-node picker and the file
 * format all derive from this metadata.
 */

import { registerSpec } from "./registry.ts";
import { asString } from "./props.ts";
import type { FieldDescriptor } from "./fields.ts";
import type { NodeProps } from "../format/schema.ts";
import {
	CHART_GROUPINGS,
	CHART_KINDS,
	CHART_SOURCES,
} from "./chart.ts";
import { WEEK_STARTS } from "./calendar.ts";
import { DEFAULT_DAY_NAME_FORMAT, DEFAULT_QUICK_NAME_FORMAT } from "./dailyNote.ts";
import { PROPERTY_KINDS } from "./clickAction.ts";
import { COUNTDOWN_MODES, COUNTDOWN_UNITS } from "./countdown.ts";
import { ATTACHMENT_SORTS } from "./attachments.ts";
import { HEATMAP_COUNTS, HEATMAP_WEEK_STARTS, HEATMAP_WINDOWS } from "./heatmap.ts";
import { NOTE_SORTS, NOTE_SOURCES, NOTE_VIEWS } from "./noteList.ts";
import { DEFAULT_FORM_NAME_FORMAT } from "./form.ts";
import { TODO_SOURCES } from "./todo.ts";

/**
 * Turn a model's value list into a select's options.
 *
 * The values live with the model that gives them meaning; only the labels are
 * the spec's business. Writing the list out again here is how a dropdown ends
 * up offering a value the renderer quietly treats as the default.
 */
function selectOptions<T extends string>(
	values: readonly T[],
	labels: Record<T, string>,
): ReadonlyArray<{ value: string; label: string }> {
	return values.map((value) => ({ value, label: labels[value] }));
}

/**
 * Shared by every clickable node. Kept as flat fields rather than a nested
 * `action` object so hand-editing a `.panel` stays a one-line change.
 *
 * The fields one action needs are siblings gated by `when`, the same way the
 * chart's `target` field differs by `source`: a command action shows its id
 * picker, a property action shows its note and value, and neither ever sees the
 * other's fields.
 */
function linkFields(): FieldDescriptor[] {
	return [
		{
			type: "select",
			key: "linkKind",
			label: "点击动作",
			options: [
				{ value: "none", label: "无" },
				{ value: "file", label: "打开笔记" },
				{ value: "search", label: "在库内搜索" },
				{ value: "url", label: "打开网址" },
				{ value: "command", label: "执行命令" },
				{ value: "property", label: "修改属性" },
				{ value: "create", label: "新建笔记" },
			],
		},
		{
			type: "text",
			key: "linkTarget",
			label: "目标",
			placeholder: "笔记路径 / 搜索词 / https://…",
			when: (props: NodeProps) =>
				props.linkKind !== undefined &&
				props.linkKind !== "none" &&
				props.linkKind !== "command" &&
				props.linkKind !== "property" &&
				props.linkKind !== "create",
		},
		{
			type: "command",
			key: "commandId",
			label: "命令",
			hint: "命令 ID 由各自的插件决定，插件升级后可能会变",
			when: (props: NodeProps) => props.linkKind === "command",
		},
		{
			type: "file",
			key: "propertyFile",
			label: "要改的笔记",
			extensions: ["md"],
			hint: "留空 = 你正在看的那篇；从面板里点，则是最近打开的一篇笔记",
			when: (props: NodeProps) => props.linkKind === "property",
		},
		{
			type: "text",
			key: "propertyName",
			label: "属性名",
			placeholder: "status",
			hint: "写进 frontmatter 的键；没有这个属性会新建",
			when: (props: NodeProps) => props.linkKind === "property",
		},
		{
			type: "select",
			key: "propertyKind",
			label: "值类型",
			options: selectOptions(PROPERTY_KINDS, {
				text: "文本",
				number: "数字",
				checkbox: "勾选（设为是）",
				toggle: "切换勾选（来回翻）",
			}),
			when: (props: NodeProps) => props.linkKind === "property",
		},
		{
			type: "text",
			key: "propertyValue",
			label: "值",
			placeholder: "例如 已完成 / 3",
			when: (props: NodeProps) =>
				props.linkKind === "property" &&
				props.propertyKind !== "checkbox" &&
				props.propertyKind !== "toggle",
		},
		{
			type: "folder",
			key: "createFolder",
			label: "新建到",
			hint: "留空 = 库根目录；文件夹名可用 {YYYY}{MM}{DD}",
			when: (props: NodeProps) => props.linkKind === "create",
		},
		{
			type: "text",
			key: "createFormat",
			label: "文件名",
			placeholder: DEFAULT_QUICK_NAME_FORMAT,
			hint: "可用 {YYYY} {MM} {DD} {HH} {mm} {ss}；留空按占位符里的写法",
			when: (props: NodeProps) => props.linkKind === "create",
		},
		{
			type: "file",
			key: "createTemplate",
			label: "模板",
			extensions: ["md"],
			hint: "交给 Templater 套模板；留空就建一个空文件",
			when: (props: NodeProps) => props.linkKind === "create",
		},
	];
}

/** Defaults for `linkFields()`, so a fresh node has every action field to edit. */
function linkDefaults(): NodeProps {
	return {
		linkKind: "none",
		linkTarget: "",
		commandId: "",
		propertyFile: "",
		propertyName: "",
		propertyKind: "text",
		propertyValue: "",
		createFolder: "",
		createFormat: "",
		createTemplate: "",
	};
}

/**
 * The folder / tag / whole-vault scope shared by the list and the timeline.
 *
 * One field object stored under `target` either way, hidden or shown by `when`,
 * the same shape the count and chart nodes use, so someone who has set one up
 * already knows how to set these up.
 */
function scopeFields(label: string): FieldDescriptor[] {
	return [
		{
			type: "select",
			key: "source",
			label,
			options: selectOptions(NOTE_SOURCES, {
				folder: "文件夹",
				tag: "标签",
				all: "整个库",
			}),
		},
		{
			type: "folder",
			key: "target",
			label: "文件夹",
			hint: "子文件夹也算；多个文件夹用逗号分隔",
			when: (props: NodeProps) => props.source === "folder",
		},
		{
			type: "text",
			key: "target",
			label: "标签",
			placeholder: "不带 #，例如 项目",
			hint: "填「项目」也会把「项目/进行中」一起算进来",
			when: (props: NodeProps) => props.source === "tag",
		},
	];
}

registerSpec({
	type: "stack",
	label: "容器",
	icon: "layout-list",
	container: true,
	description: "把子组件排成列表、横向一排或分页",
	createDefaults: () => ({ layout: "list", gap: 12, title: "", card: false }),
	fields: [
		{
			type: "select",
			key: "layout",
			label: "排列方式",
			options: [
				{ value: "list", label: "纵向堆叠" },
				{ value: "column", label: "横向并排" },
				{ value: "tab", label: "分页切换" },
			],
		},
		{ type: "number", key: "gap", label: "间距", min: 0, max: 64, step: 2 },
		{ type: "toggle", key: "card", label: "卡片外观", hint: "加边框、圆角与内边距" },
		{ type: "text", key: "title", label: "标题", placeholder: "留空则不显示" },
	],
});

registerSpec({
	type: "markdown",
	label: "Markdown",
	icon: "file-text",
	container: false,
	description: "任意 Markdown，Dataview / Tasks / 嵌入都能用",
	// `maxHeight` is not here on purpose: it is one of the appearance fields
	// every node has (model/appearance.ts), and a second control writing the
	// same key would be two things pretending to be one.
	createDefaults: () => ({ source: "", file: "", align: "left" }),
	fields: [
		{
			type: "file",
			key: "file",
			label: "从笔记读取",
			extensions: ["md"],
			hint: "填了就把这篇笔记的正文画在这里（不显示属性），忽略下面的内容；笔记改了会自动重画",
		},
		{
			type: "textarea",
			key: "source",
			label: "内容",
			rows: 8,
			placeholder: "支持 wikilink、callout、```dataview``` 等",
			when: (props: NodeProps) => !asString(props.file).trim(),
		},
		{
			type: "select",
			key: "align",
			label: "对齐",
			options: [
				{ value: "left", label: "左" },
				{ value: "center", label: "居中" },
				{ value: "right", label: "右" },
			],
		},
	],
});

registerSpec({
	type: "card",
	label: "卡片",
	icon: "id-card",
	container: false,
	description: "封面 + 标题 + 描述，可点击跳转",
	createDefaults: () => ({
		title: "",
		description: "",
		icon: "",
		cover: "",
		coverFit: "cover",
		coverPosition: "left",
		...linkDefaults(),
	}),
	fields: [
		{ type: "text", key: "title", label: "标题" },
		{
			type: "text",
			key: "icon",
			label: "图标",
			placeholder: "star",
			hint: "Lucide 图标名，如 star、book-open、calendar；留空则不显示",
		},
		{ type: "textarea", key: "description", label: "描述", rows: 3 },
		{ type: "file", key: "cover", label: "封面图", hint: "库内图片路径，或 https:// 链接" },
		{
			type: "select",
			key: "coverFit",
			label: "封面填充",
			options: [
				{ value: "cover", label: "裁剪填满" },
				{ value: "contain", label: "完整显示" },
			],
		},
		{
			type: "select",
			key: "coverPosition",
			label: "封面位置",
			options: [
				{ value: "left", label: "左侧" },
				{ value: "top", label: "顶部" },
				{ value: "background", label: "背景" },
			],
		},
		...linkFields(),
	],
});

registerSpec({
	type: "clock",
	label: "时钟",
	icon: "clock",
	container: false,
	description: "表盘式时钟，秒针实时走动",
	createDefaults: () => ({ dial: "ticks", showDigital: true, size: 160 }),
	fields: [
		{
			type: "select",
			key: "dial",
			label: "刻度",
			options: [
				{ value: "ticks", label: "刻度线" },
				{ value: "roman", label: "罗马数字" },
				{ value: "none", label: "无" },
			],
		},
		{ type: "toggle", key: "showDigital", label: "显示数字时间" },
		{ type: "slider", key: "size", label: "尺寸", min: 96, max: 320, step: 8 },
	],
});

registerSpec({
	type: "time",
	label: "时间",
	icon: "calendar-clock",
	container: false,
	description: "当前时间与日期，按 moment 格式自定义",
	createDefaults: () => ({
		format: "HH:mm:ss",
		showDate: true,
		dateFormat: "YYYY-MM-DD dddd",
		showLunar: false,
		background: "",
		dim: 40,
	}),
	fields: [
		{
			type: "text",
			key: "format",
			label: "时间格式",
			placeholder: "HH:mm:ss",
			hint: "moment 格式串，如 HH:mm / hh:mm A",
		},
		{ type: "toggle", key: "showDate", label: "显示日期" },
		{
			type: "text",
			key: "dateFormat",
			label: "日期格式",
			placeholder: "YYYY-MM-DD dddd",
			when: (props: NodeProps) => props.showDate !== false,
		},
		{
			type: "toggle",
			key: "showLunar",
			label: "显示农历",
			hint: "在日期下面加一行，例如「农历九月廿七」",
		},
		{
			type: "file",
			key: "background",
			label: "背景图",
			hint: "库内图片路径，或 https:// 链接；文字会盖在图上",
		},
		{
			type: "slider",
			key: "dim",
			label: "压暗",
			min: 0,
			max: 90,
			step: 5,
			when: (props: NodeProps) => Boolean(props.background),
		},
	],
});

registerSpec({
	type: "dateProgress",
	label: "进度",
	icon: "gauge",
	container: false,
	description: "两个日期之间的进度条，例如今年已过多少",
	createDefaults: () => ({
		title: "",
		start: "",
		end: "",
		uiType: "bar",
		showPercent: true,
		showRemaining: true,
	}),
	fields: [
		{ type: "text", key: "title", label: "标题", placeholder: "留空则不显示" },
		{
			type: "text",
			key: "start",
			label: "开始日期",
			placeholder: "2026-01-01",
			hint: "YYYY-MM-DD，或 today / startOfYear / endOfYear / startOfMonth / endOfMonth",
		},
		{
			type: "text",
			key: "end",
			label: "结束日期",
			placeholder: "2026-12-31",
			hint: "同上；用 endOfYear 就不必每年改一次",
		},
		{
			type: "select",
			key: "uiType",
			label: "样式",
			options: [
				{ value: "bar", label: "进度条" },
				{ value: "ring", label: "圆环" },
			],
		},
		{ type: "toggle", key: "showPercent", label: "显示百分比" },
		{ type: "toggle", key: "showRemaining", label: "显示剩余天数" },
	],
});

registerSpec({
	type: "count",
	label: "计数",
	icon: "hash",
	container: false,
	description: "统计文件夹或标签下的笔记数量",
	createDefaults: () => ({
		title: "",
		source: "folder",
		target: "",
		label: "篇笔记",
		since: "",
		until: "",
	}),
	fields: [
		{ type: "text", key: "title", label: "标题", placeholder: "留空则不显示" },
		{
			type: "select",
			key: "source",
			label: "统计范围",
			options: [
				{ value: "folder", label: "文件夹" },
				{ value: "tag", label: "标签" },
				{ value: "all", label: "整个库" },
			],
		},
		{
			type: "folder",
			key: "target",
			label: "文件夹",
			when: (props: NodeProps) => props.source === "folder",
		},
		{
			type: "text",
			key: "target",
			label: "标签",
			placeholder: "不带 #，例如 项目/进行中",
			when: (props: NodeProps) => props.source === "tag",
		},
		{ type: "text", key: "label", label: "单位", placeholder: "篇笔记" },
		{
			type: "text",
			key: "since",
			label: "起始",
			placeholder: "留空不限",
			hint: "按创建时间过滤；YYYY-MM-DD，或 today / startOfMonth / startOfYear（填 startOfMonth 就是本月新增）",
		},
		{
			type: "text",
			key: "until",
			label: "结束（含当天）",
			placeholder: "留空不限",
			hint: "结束那一天算在内；留空就不限",
		},
	],
});

registerSpec({
	type: "button",
	label: "按钮",
	icon: "mouse-pointer-click",
	container: false,
	description: "一个可点击的按钮",
	createDefaults: () => ({
		text: "按钮",
		icon: "",
		variant: "default",
		fullWidth: false,
		...linkDefaults(),
	}),
	fields: [
		{ type: "text", key: "text", label: "文字" },
		{
			type: "text",
			key: "icon",
			label: "图标",
			placeholder: "plus",
			hint: "Lucide 图标名，如 plus、search、star；留空则不显示",
		},
		{
			type: "select",
			key: "variant",
			label: "样式",
			options: [
				{ value: "default", label: "默认" },
				{ value: "primary", label: "主要" },
				{ value: "danger", label: "危险" },
			],
		},
		{ type: "toggle", key: "fullWidth", label: "占满整行" },
		...linkFields(),
	],
});

registerSpec({
	type: "hero",
	label: "横幅",
	icon: "image",
	container: false,
	description: "背景图 + 大号时间，做首页顶栏",
	createDefaults: () => ({
		background: "",
		title: "",
		subtitle: "",
		showTime: true,
		timeFormat: "HH:mm",
		showDate: true,
		dateFormat: "YYYY年M月D日 dddd",
		showLunar: false,
		height: 200,
		dim: 34,
	}),
	fields: [
		{ type: "file", key: "background", label: "背景图", hint: "库内图片路径，或 https:// 链接" },
		{ type: "text", key: "title", label: "标题", placeholder: "留空则不显示" },
		{ type: "text", key: "subtitle", label: "副标题", placeholder: "留空则不显示" },
		{ type: "toggle", key: "showTime", label: "显示时间" },
		{
			type: "text",
			key: "timeFormat",
			label: "时间格式",
			placeholder: "HH:mm",
			when: (props: NodeProps) => props.showTime !== false,
		},
		{ type: "toggle", key: "showDate", label: "显示日期" },
		{
			type: "text",
			key: "dateFormat",
			label: "日期格式",
			placeholder: "YYYY年M月D日 dddd",
			when: (props: NodeProps) => props.showDate !== false,
		},
		{ type: "toggle", key: "showLunar", label: "显示农历", hint: "按农历显示今天的日期" },
		{ type: "slider", key: "height", label: "高度", min: 120, max: 420, step: 10 },
		{
			type: "slider",
			key: "dim",
			label: "压暗",
			min: 0,
			max: 80,
			step: 2,
			hint: "让白字在浅色背景上也看得清",
		},
	],
});

registerSpec({
	type: "profile",
	label: "个人资料",
	icon: "user-round",
	container: false,
	description: "头像 + 名字 + 简介，可显示已记录天数",
	createDefaults: () => ({
		avatar: "",
		name: "",
		description: "",
		since: "",
		showDays: true,
		daysLabel: "已记录",
	}),
	fields: [
		{ type: "file", key: "avatar", label: "头像" },
		{ type: "text", key: "name", label: "名字" },
		{ type: "textarea", key: "description", label: "简介", rows: 2 },
		{
			type: "text",
			key: "since",
			label: "起始日期",
			placeholder: "2023-10-10",
			hint: "YYYY-MM-DD，用来算已记录天数",
		},
		{ type: "toggle", key: "showDays", label: "显示天数" },
		{
			type: "text",
			key: "daysLabel",
			label: "天数前缀",
			placeholder: "已记录",
			when: (props: NodeProps) => props.showDays !== false,
		},
	],
});

registerSpec({
	type: "chart",
	label: "图表",
	icon: "bar-chart-3",
	container: false,
	description: "把库里的笔记按月份、文件夹、标签或属性数出来",
	createDefaults: () => ({
		title: "",
		source: "folder",
		target: "",
		groupBy: "folder",
		property: "",
		chartType: "bar",
		top: 8,
		since: "",
		until: "",
		showValues: true,
		color: "",
	}),
	fields: [
		{ type: "text", key: "title", label: "标题", placeholder: "留空则不显示" },
		{
			type: "select",
			key: "source",
			label: "统计范围",
			options: selectOptions(CHART_SOURCES, {
				folder: "文件夹",
				tag: "标签",
				all: "整个库",
			}),
		},
		{
			type: "folder",
			key: "target",
			label: "文件夹",
			when: (props: NodeProps) => props.source === "folder",
		},
		{
			type: "text",
			key: "target",
			label: "标签",
			placeholder: "不带 #，例如 项目",
			hint: "填 #项目 也会把 #项目/进行中 一起算进来",
			when: (props: NodeProps) => props.source === "tag",
		},
		{
			type: "select",
			key: "groupBy",
			label: "分组方式",
			options: selectOptions(CHART_GROUPINGS, {
				month: "按创建月份",
				folder: "按子文件夹",
				tag: "按标签",
				property: "按属性",
			}),
		},
		{
			type: "text",
			key: "property",
			label: "属性名",
			placeholder: "type",
			hint: "按这个 frontmatter 键的取值分组；`个人,写作项目` 这样写多个值会各算一次，没填的归入「未填写」",
			when: (props: NodeProps) => props.groupBy === "property",
		},
		{
			type: "select",
			key: "chartType",
			label: "图形",
			options: selectOptions(CHART_KINDS, {
				bar: "横向条",
				column: "竖向柱",
				line: "折线",
				pie: "饼图",
			}),
		},
		{
			type: "number",
			key: "top",
			label: "取前几名",
			min: 1,
			max: 30,
			step: 1,
			hint: "按月份分组时是整段范围，不受这里影响；饼图超出部分会并成「其他」",
			when: (props: NodeProps) => props.groupBy !== "month",
		},
		{
			type: "text",
			key: "since",
			label: "起始",
			placeholder: "留空不限",
			hint: "YYYY-MM-DD，或 today / startOfYear / startOfMonth；按月份分组时月份序列跟着范围走",
		},
		{
			type: "text",
			key: "until",
			label: "结束（含当天）",
			placeholder: "留空不限",
			hint: "同上",
		},
		{ type: "toggle", key: "showValues", label: "显示数值" },
		{
			type: "color",
			key: "color",
			label: "颜色",
			hint: "留空用主题强调色",
			// A pie needs a colour per slice to be readable at all, so it takes
			// the palette in `styles.css` and this field has nothing to do.
			when: (props: NodeProps) => props.chartType !== "pie",
		},
	],
});

registerSpec({
	type: "calendar",
	label: "日历",
	icon: "calendar-days",
	container: false,
	description: "月历，给有笔记的日子打标记；点开是当天笔记，点空白日期可以新建",
	createDefaults: () => ({
		title: "",
		folder: "",
		weekStart: "monday",
		showCount: true,
		showLunar: false,
		createOnClick: false,
		createFolder: "",
		nameFormat: DEFAULT_DAY_NAME_FORMAT,
		template: "",
		maxWidth: 0,
		height: 0,
	}),
	fields: [
		{ type: "text", key: "title", label: "标题", placeholder: "留空则不显示" },
		{
			type: "folder",
			key: "folder",
			label: "日记文件夹",
			hint: "子文件夹也算；多个文件夹用逗号分隔；留空则不打任何标记",
		},
		{
			type: "select",
			key: "weekStart",
			label: "每周起始",
			options: selectOptions(WEEK_STARTS, { monday: "周一", sunday: "周日" }),
		},
		{ type: "toggle", key: "showCount", label: "显示本月记录天数" },
		{
			type: "toggle",
			key: "showLunar",
			label: "显示农历",
			hint: "日期下面一行小字；初一显示月份（九月），其余显示日子（廿七）",
		},
		{ type: "toggle", key: "createOnClick", label: "点空白日期时新建当天日记" },
		{
			type: "folder",
			key: "createFolder",
			label: "新建到哪个文件夹",
			hint: "留空 = 用上面第一个日记文件夹；{YYYY} / {MM} / {DD} 会替换成那天的年月日",
			when: (props: NodeProps) => props.createOnClick === true,
		},
		{
			type: "text",
			key: "nameFormat",
			label: "新文件名",
			placeholder: DEFAULT_DAY_NAME_FORMAT,
			hint: "不含 .md；{YYYY} 年、{MM} 月、{DD} 日，其余字符原样保留",
			when: (props: NodeProps) => props.createOnClick === true,
		},
		{
			type: "file",
			key: "template",
			label: "模板（Templater）",
			extensions: ["md"],
			hint: "留空则只建一个空文件，模板交给库自己的机制（比如 Templater 的文件夹触发）",
			when: (props: NodeProps) => props.createOnClick === true,
		},
		{
			type: "number",
			key: "maxWidth",
			label: "宽度",
			min: 0,
			max: 1200,
			step: 20,
			hint: "像素；0 = 撑满这一栏。填小一点，日历会收紧并居中",
		},
		{
			type: "number",
			key: "height",
			label: "高度",
			min: 0,
			max: 800,
			step: 20,
			hint: "像素；0 = 按内容。填了高度，每周会平分这块高度，格子跟着变大",
		},
	],
});

registerSpec({
	type: "countdown",
	label: "倒计时",
	icon: "timer",
	container: false,
	description: "距离某个日期还有多久，或已经过去多久",
	createDefaults: () => ({
		title: "",
		target: "",
		mode: "down",
		unit: "day",
		showTarget: true,
	}),
	fields: [
		{ type: "text", key: "title", label: "标题", placeholder: "留空则不显示" },
		{
			type: "text",
			key: "target",
			label: "目标日期",
			placeholder: "2026-12-31",
			hint: "YYYY-MM-DD，或 today / startOfMonth / endOfMonth；要精确到时刻就写 2026-12-31 18:00",
		},
		{
			type: "select",
			key: "mode",
			label: "方向",
			options: selectOptions(COUNTDOWN_MODES, {
				down: "倒计时（还有多久）",
				up: "正计时（已经多久）",
			}),
		},
		{
			type: "select",
			key: "unit",
			label: "精度",
			options: selectOptions(COUNTDOWN_UNITS, {
				day: "天",
				hour: "小时",
				minute: "分钟",
			}),
			hint: "按天计时只在过午夜时变；按分钟计时每秒刷新一次",
		},
		{ type: "toggle", key: "showTarget", label: "显示目标日期" },
	],
});

registerSpec({
	type: "quote",
	label: "摘录",
	icon: "quote",
	container: false,
	description: "从笔记里随手取一段正文，每天换一条",
	createDefaults: () => ({ title: "", folder: "", rotate: "day", showSource: true }),
	fields: [
		{ type: "text", key: "title", label: "标题", placeholder: "留空则不显示" },
		{
			type: "folder",
			key: "folder",
			label: "从哪里取",
			hint: "留空 = 整个库；只看正文段落，标题、列表、表格、代码块都不算",
		},
		{
			type: "select",
			key: "rotate",
			label: "换一条的时机",
			options: [
				{ value: "day", label: "每天" },
				{ value: "open", label: "每次打开面板" },
			],
			hint: "库里有改动时面板会重画，摘录不会跟着乱跳",
		},
		{ type: "toggle", key: "showSource", label: "显示来源笔记" },
	],
});

registerSpec({
	type: "notes",
	label: "笔记列表",
	icon: "layout-grid",
	container: false,
	description: "把一个文件夹或标签下的笔记排成画廊或列表",
	createDefaults: () => ({
		title: "",
		source: "folder",
		target: "",
		view: "gallery",
		titleProp: "",
		coverProp: "",
		descProp: "",
		sort: "modified",
		limit: 12,
	}),
	fields: [
		{ type: "text", key: "title", label: "标题", placeholder: "留空则不显示" },
		...scopeFields("收录范围"),
		{
			type: "select",
			key: "view",
			label: "显示方式",
			options: selectOptions(NOTE_VIEWS, { gallery: "画廊（带封面）", list: "列表（一行一篇）" }),
		},
		{
			type: "text",
			key: "titleProp",
			label: "标题属性",
			placeholder: "留空 = 文件名",
			hint: "读每篇笔记 frontmatter 里的这个键当标题",
		},
		{
			type: "text",
			key: "coverProp",
			label: "封面属性",
			placeholder: "留空 = 不要封面",
			hint: "frontmatter 里的图片路径，写 [[图片.png]] 也可以",
			when: (props: NodeProps) => props.view !== "list",
		},
		{
			type: "text",
			key: "descProp",
			label: "描述属性",
			placeholder: "留空 = 不显示描述",
			when: (props: NodeProps) => props.view !== "list",
		},
		{
			type: "select",
			key: "sort",
			label: "排序",
			options: selectOptions(NOTE_SORTS, {
				name: "名称升序",
				nameDesc: "名称降序",
				created: "新建的在上",
				modified: "最近改动的在上",
			}),
		},
		{
			type: "number",
			key: "limit",
			label: "最多显示",
			min: 1,
			max: 100,
			step: 1,
		},
	],
});

registerSpec({
	type: "timeline",
	label: "时间轴",
	icon: "git-commit-vertical",
	container: false,
	description: "按日期竖着排一串笔记，一条线一个点",
	createDefaults: () => ({
		title: "",
		source: "folder",
		target: "",
		dateProp: "",
		limit: 20,
	}),
	fields: [
		{ type: "text", key: "title", label: "标题", placeholder: "留空则不显示" },
		...scopeFields("收录范围"),
		{
			type: "text",
			key: "dateProp",
			label: "日期属性",
			placeholder: "留空 = 用修改时间",
			hint: "读 frontmatter 里的这个键，比如 日期 / date / created",
		},
		{
			type: "number",
			key: "limit",
			label: "最多显示",
			min: 1,
			max: 100,
			step: 1,
		},
	],
});

registerSpec({
	type: "attachments",
	label: "附件库",
	icon: "paperclip",
	container: false,
	description: "按扩展名列出库里的图片、PDF 等文件",
	createDefaults: () => ({
		title: "",
		folder: "",
		extensions: "",
		sort: "name",
		limit: 40,
		showCount: true,
	}),
	fields: [
		{ type: "text", key: "title", label: "标题", placeholder: "留空则不显示" },
		{
			type: "folder",
			key: "folder",
			label: "在哪个文件夹",
			hint: "子文件夹也算；留空 = 整个库",
		},
		{
			type: "text",
			key: "extensions",
			label: "扩展名",
			placeholder: "png, jpg",
			hint: "逗号分隔，不写点；留空 = 除笔记和面板以外的所有文件",
		},
		{
			type: "select",
			key: "sort",
			label: "排序",
			options: selectOptions(ATTACHMENT_SORTS, {
				name: "名称升序",
				nameDesc: "名称降序",
				newest: "最新的在上",
				oldest: "最早的在上",
			}),
		},
		{ type: "number", key: "limit", label: "最多显示", min: 1, max: 200, step: 1 },
		{ type: "toggle", key: "showCount", label: "显示总数" },
	],
});

registerSpec({
	type: "reference",
	label: "引用面板",
	icon: "layers",
	container: false,
	description: "把一个 .panel 只读地嵌进当前面板",
	createDefaults: () => ({ title: "", file: "" }),
	fields: [
		{ type: "text", key: "title", label: "标题", placeholder: "留空则不显示" },
		{
			type: "file",
			key: "file",
			label: "面板文件",
			extensions: ["panel"],
			hint: "嵌进来的部分是只读的；在这里点它不会选中外层的东西",
		},
	],
});

registerSpec({
	type: "checkin",
	label: "打卡",
	icon: "circle-check-big",
	container: false,
	description: "每天勾几个任务，记录写进当天日记的属性里",
	createDefaults: () => ({
		title: "",
		tasks: "早起\n阅读\n运动",
		folder: "",
		nameFormat: DEFAULT_DAY_NAME_FORMAT,
		template: "",
	}),
	fields: [
		{ type: "text", key: "title", label: "标题", placeholder: "留空则不显示" },
		{
			type: "textarea",
			key: "tasks",
			label: "任务",
			rows: 6,
			placeholder: "一行一个任务名",
			hint: "任务名会原样成为当天日记里的属性名，别和已有属性（tags、aliases 等）重名",
		},
		{
			type: "folder",
			key: "folder",
			label: "日记文件夹",
			hint: "留空 = 库根目录；当天日记不存在时会在这里新建",
		},
		{
			type: "text",
			key: "nameFormat",
			label: "日记文件名",
			placeholder: DEFAULT_DAY_NAME_FORMAT,
			hint: "不含 .md；{YYYY} 年、{MM} 月、{DD} 日",
		},
		{
			type: "file",
			key: "template",
			label: "模板（Templater）",
			extensions: ["md"],
			hint: "只在新建当天日记时用；留空则建空文件，交给库自己的文件夹模板",
		},
	],
});

registerSpec({
	type: "form",
	label: "表单",
	icon: "clipboard-list",
	container: false,
	description: "填几个字段，提交后写进一篇笔记的属性",
	createDefaults: () => ({
		title: "",
		fields: "标题 | 文本\n备注 | 多行\n评分 | 数字",
		submitTo: "new",
		folder: "",
		nameFormat: DEFAULT_FORM_NAME_FORMAT,
		template: "",
		file: "",
	}),
	fields: [
		{ type: "text", key: "title", label: "标题", placeholder: "留空则不显示" },
		{
			type: "textarea",
			key: "fields",
			label: "字段",
			rows: 6,
			placeholder: "键名 | 类型 | 标签",
			hint: "一行一个；类型可写 文本 / 多行 / 数字 / 勾选 / 日期，省略就是文本",
		},
		{
			type: "select",
			key: "submitTo",
			label: "提交到",
			options: [
				{ value: "new", label: "新建一篇笔记" },
				{ value: "file", label: "写进指定的笔记" },
			],
		},
		{
			type: "folder",
			key: "folder",
			label: "新建到哪个文件夹",
			hint: "留空 = 库根目录；{YYYY} / {MM} / {DD} / {HH} / {mm} / {ss} 会替换成提交那一刻的时间",
			when: (props: NodeProps) => props.submitTo !== "file",
		},
		{
			type: "text",
			key: "nameFormat",
			label: "新文件名",
			placeholder: DEFAULT_FORM_NAME_FORMAT,
			when: (props: NodeProps) => props.submitTo !== "file",
		},
		{
			type: "file",
			key: "template",
			label: "模板",
			extensions: ["md"],
			hint: "交给 Templater 套模板新建；留空就建一个空文件",
			when: (props: NodeProps) => props.submitTo !== "file",
		},
		{
			type: "file",
			key: "file",
			label: "要写进哪篇",
			extensions: ["md"],
			hint: "留空 = 你正在看的那篇；从面板里提交，则是最近打开的一篇笔记",
			when: (props: NodeProps) => props.submitTo === "file",
		},
	],
});

registerSpec({
	type: "heatmap",
	label: "热力图",
	icon: "layout-grid",
	container: false,
	description: "每天多少篇笔记，一年排成一小格一天的网格",
	createDefaults: () => ({
		title: "",
		source: "folder",
		target: "",
		days: "182",
		count: "auto",
		weekStart: "monday",
		showSummary: true,
	}),
	fields: [
		{ type: "text", key: "title", label: "标题", placeholder: "留空则不显示" },
		...scopeFields("统计范围"),
		{
			type: "select",
			key: "days",
			label: "时间跨度",
			options: selectOptions(HEATMAP_WINDOWS, {
				"90": "最近 90 天",
				"182": "最近半年",
				"365": "最近一年",
			}),
		},
		{
			type: "select",
			key: "count",
			label: "按哪一天算",
			options: selectOptions(HEATMAP_COUNTS, {
				auto: "自动（整个库看修改时间，其余看文件名）",
				filename: "文件名开头的日期",
				created: "文件创建时间",
				modified: "最后修改时间",
			}),
			hint: "日记一类的笔记，文件名上的日期才是那天；导入、同步过的文件创建时间会全部挤在一起",
		},
		{
			type: "select",
			key: "weekStart",
			label: "每周起始",
			options: selectOptions(HEATMAP_WEEK_STARTS, { monday: "周一", sunday: "周日" }),
		},
		{ type: "toggle", key: "showSummary", label: "显示合计与连续天数" },
	],
});

registerSpec({
	type: "todo",
	label: "待办",
	icon: "list-todo",
	container: false,
	description: "读笔记里的 - [ ]，点一下就在原文里勾掉",
	createDefaults: () => ({
		title: "",
		source: "today",
		folder: "",
		nameFormat: DEFAULT_DAY_NAME_FORMAT,
		template: "",
		file: "",
		target: "",
		heading: "",
		showDone: true,
		limit: 20,
	}),
	fields: [
		{ type: "text", key: "title", label: "标题", placeholder: "留空则不显示" },
		{
			type: "select",
			key: "source",
			label: "读哪里",
			options: selectOptions(TODO_SOURCES, {
				today: "今天的日记",
				file: "指定的一篇笔记",
				folder: "某个文件夹",
			}),
		},
		{
			type: "folder",
			key: "folder",
			label: "日记文件夹",
			hint: "当天日记不存在时，点「新增一条」会在这里建",
			when: (props: NodeProps) => props.source === "today",
		},
		{
			type: "text",
			key: "nameFormat",
			label: "日记文件名",
			placeholder: DEFAULT_DAY_NAME_FORMAT,
			hint: "不含 .md；{YYYY} 年、{MM} 月、{DD} 日",
			when: (props: NodeProps) => props.source === "today",
		},
		{
			type: "file",
			key: "template",
			label: "模板（Templater）",
			extensions: ["md"],
			hint: "只在新建当天日记时用",
			when: (props: NodeProps) => props.source === "today",
		},
		{
			type: "file",
			key: "file",
			label: "笔记",
			extensions: ["md"],
			when: (props: NodeProps) => props.source === "file",
		},
		{
			type: "folder",
			key: "target",
			label: "文件夹",
			hint: "子文件夹也算；多个文件夹用逗号分隔",
			when: (props: NodeProps) => props.source === "folder",
		},
		{
			type: "text",
			key: "heading",
			label: "新增写在哪一节",
			placeholder: "例如 任务记录",
			hint: "找标题里含这几个字的章节，写在它末尾；留空就写在最后一条待办下面",
		},
		{ type: "toggle", key: "showDone", label: "显示已完成的", hint: "看整个文件夹时建议关掉" },
		{ type: "number", key: "limit", label: "最多显示", min: 1, max: 200, step: 5 },
	],
});
