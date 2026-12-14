/**
 * English for the strings declared in the component specs, the appearance
 * fields and the width field.
 *
 * Keyed by the Chinese source text, because that is where the copy is written
 * and reviewed: a label changes in `specs.ts`, and `test/i18n.test.ts` fails
 * both when the new text has no translation and when an old one is left behind.
 *
 * Messages built at a call site (notices, empty states) do not belong here;
 * they use `t(zh, en)` so both versions stay in one place.
 */

export const EN: Record<string, string> = {

	"不带 #，例如 项目": "No #, e.g. projects",
	"不带 #，例如 项目/进行中": "No #, e.g. projects/active",
	内容: "Content",
	卡片: "Card",
	取前几名: "Top N",
	开始日期: "Start date",
	新建的在上: "Newest first",
	// Shared by several components -------------------------------------
	"标题": "Title",
	"留空则不显示": "Leave empty to hide",
	"文件夹": "Folder",
	"标签": "Tag",
	"整个库": "Whole vault",
	"留空不限": "Leave empty for no limit",
	"最多显示": "Max items",
	"模板": "Template",
	"模板（Templater）": "Template (Templater)",
	"日记文件夹": "Daily note folder",
	"日记文件名": "Daily note name",
	"统计范围": "Scope",
	"收录范围": "Included files",
	"显示农历": "Show lunar date",
	"背景图": "Background image",
	"背景": "Background",
	"图标": "Icon",
	"无": "None",
	"默认": "Default",
	"显示": "Show",
	"隐藏": "Hide",
	"显示日期": "Show date",
	"显示时间": "Show time",
	"高度": "Height",
	"宽度": "Width",
	"颜色": "Color",
	"样式": "Style",
	"排序": "Sort",
	"对齐": "Align",
	"左": "Left",
	"右": "Right",
	"中": "Center",
	"居中": "Center",
	"顶部": "Top",
	"左侧": "Left",
	"起始": "Start",
	"起始日期": "Start date",
	"结束日期": "End date",
	"结束（含当天）": "End (that day included)",
	"目标": "Target",
	"目标日期": "Target date",
	"单位": "Unit",
	"属性名": "Property name",
	"值": "Value",
	"值类型": "Value type",
	"篇笔记": "notes",
	"已记录": "recorded",
	"每周起始": "Week starts on",
	"周一": "Monday",
	"周日": "Sunday",
	"子文件夹也算；多个文件夹用逗号分隔": "Subfolders count; separate folders with commas",
	"YYYY年M月D日 dddd": "YYYY-MM-DD dddd",

	// Click actions ----------------------------------------------------
	"点击动作": "Click action",
	"打开笔记": "Open a note",
	"在库内搜索": "Search the vault",
	"打开网址": "Open a URL",
	"执行命令": "Run a command",
	"修改属性": "Set a property",
	"新建笔记": "Create a note",
	"笔记路径 / 搜索词 / https://…": "Note path / search text / https://…",
	"命令": "Command",
	"命令 ID 由各自的插件决定，插件升级后可能会变":
		"Command ids belong to each plugin and can change when it updates",
	"要改的笔记": "Note to change",
	"留空 = 你正在看的那篇；从面板里点，则是最近打开的一篇笔记":
		"Empty = the note you are viewing; clicked from a panel, the most recently opened note",
	"写进 frontmatter 的键；没有这个属性会新建":
		"The frontmatter key to write; it is created when missing",
	"文本": "Text",
	"数字": "Number",
	"勾选（设为是）": "Checkbox (set to true)",
	"切换勾选（来回翻）": "Toggle (flip it)",
	"例如 已完成 / 3": "e.g. done / 3",
	"新建到": "Create in",
	"留空 = 库根目录；文件夹名可用 {YYYY}{MM}{DD}":
		"Empty = vault root; the folder may use {YYYY}{MM}{DD}",
	"文件名": "File name",
	"可用 {YYYY} {MM} {DD} {HH} {mm} {ss}；留空按占位符里的写法":
		"May use {YYYY} {MM} {DD} {HH} {mm} {ss}; empty keeps the placeholder pattern",
	"交给 Templater 套模板；留空就建一个空文件":
		"Templater fills the template; empty creates an empty file",

	// stack ------------------------------------------------------------
	"容器": "Container",
	"把子组件排成列表、横向一排或分页": "Lays children out as a list, a row or pages",
	"排列方式": "Layout",
	"纵向堆叠": "List",
	"横向并排": "Row",
	"分页切换": "Pages",
	"间距": "Gap",
	"卡片外观": "Card style",
	"加边框、圆角与内边距": "Adds a border, rounded corners and padding",

	// markdown ---------------------------------------------------------
	"任意 Markdown，Dataview / Tasks / 嵌入都能用":
		"Any Markdown; Dataview, Tasks and embeds work",
	"从笔记读取": "Read from a note",
	"填了就把这篇笔记的正文画在这里（不显示属性），忽略下面的内容；笔记改了会自动重画":
		"When set, this note's body is drawn here (frontmatter hidden) and the content below is ignored; edits redraw it",
	"支持 wikilink、callout、```dataview``` 等":
		"Supports wikilinks, callouts, ```dataview``` blocks and more",

	// card -------------------------------------------------------------
	"封面 + 标题 + 描述，可点击跳转": "Cover, title and description, with an optional click action",
	"描述": "Description",
	"封面图": "Cover image",
	"封面填充": "Cover fit",
	"裁剪填满": "Cover",
	"完整显示": "Contain",
	"封面位置": "Cover position",
	"库内图片路径，或 https:// 链接": "Vault image path, or an https:// link",
	"库内图片路径，或 https:// 链接；文字会盖在图上":
		"Vault image path, or an https:// link; the text sits over it",

	// clock ------------------------------------------------------------
	"时钟": "Clock",
	"表盘式时钟，秒针实时走动": "A clock face with a moving second hand",
	"刻度": "Dial",
	"刻度线": "Ticks",
	"罗马数字": "Roman",
	"显示数字时间": "Show digital time",
	"尺寸": "Size",

	// time -------------------------------------------------------------
	"时间": "Time",
	"当前时间与日期，按 moment 格式自定义": "Current time and date, in a moment pattern",
	"moment 格式串，如 HH:mm / hh:mm A": "A moment pattern, such as HH:mm / hh:mm A",
	"日期格式": "Date format",
	"时间格式": "Time format",
	"在日期下面加一行，例如「农历九月廿七」":
		"Adds a second line under the date with the lunar month and day",

	// dateProgress -----------------------------------------------------
	"进度": "Progress",
	"两个日期之间的进度条，例如今年已过多少":
		"A bar between two dates, for example how much of this year is gone",
	"YYYY-MM-DD，或 today / startOfYear / endOfYear / startOfMonth / endOfMonth":
		"YYYY-MM-DD, or today / startOfYear / endOfYear / startOfMonth / endOfMonth",
	"同上；用 endOfYear 就不必每年改一次": "As above; endOfYear saves editing this every year",
	"进度条": "Bar",
	"圆环": "Ring",
	"显示百分比": "Show percentage",
	"显示剩余天数": "Show days left",

	// count ------------------------------------------------------------
	"计数": "Count",
	"统计文件夹或标签下的笔记数量": "Counts notes in a folder, under a tag, or in the vault",
	"按创建时间过滤；YYYY-MM-DD，或 today / startOfMonth / startOfYear（填 startOfMonth 就是本月新增）":
		"Filters by creation date; YYYY-MM-DD, or today / startOfMonth / startOfYear",
	"结束那一天算在内；留空就不限": "That day counts; empty means no end",

	// button -----------------------------------------------------------
	"按钮": "Button",
	"一个可点击的按钮": "A clickable button",
	"文字": "Text",
	"Lucide 图标名，如 plus、search、star；留空则不显示":
		"A Lucide icon name such as plus, search or star; empty shows none",
	"Lucide 图标名，如 star、book-open、calendar；留空则不显示":
		"A Lucide icon name such as star, book-open or calendar; empty shows none",
	"主要": "Primary",
	"危险": "Danger",
	"占满整行": "Full width",

	// hero -------------------------------------------------------------
	"横幅": "Banner",
	"背景图 + 大号时间，做首页顶栏": "A backdrop and a large clock, for a home header",
	"副标题": "Subtitle",
	"按农历显示今天的日期": "Shows today's date on the lunar calendar",
	"压暗": "Dim",
	"让白字在浅色背景上也看得清": "Keeps white text legible on a light photo",

	// profile ----------------------------------------------------------
	"个人资料": "Profile",
	"头像 + 名字 + 简介，可显示已记录天数":
		"Avatar, name and bio, with an optional day count",
	"头像": "Avatar",
	"名字": "Name",
	"简介": "Bio",
	"YYYY-MM-DD，用来算已记录天数": "YYYY-MM-DD, the day the count starts",
	"显示天数": "Show day count",
	"天数前缀": "Day count label",

	// chart ------------------------------------------------------------
	"图表": "Chart",
	"把库里的笔记按月份、文件夹、标签或属性数出来":
		"Counts notes by month, folder, tag or property",
	"按创建月份": "By creation month",
	"按子文件夹": "By subfolder",
	"按标签": "By tag",
	"按属性": "By property",
	"横向条": "Horizontal bars",
	"竖向柱": "Columns",
	"折线": "Line",
	"饼图": "Pie",
	"填 #项目 也会把 #项目/进行中 一起算进来":
		"Writing #projects also counts #projects/active",
	"填「项目」也会把「项目/进行中」一起算进来":
		"Writing \"projects\" also counts \"projects/active\"",
	"分组方式": "Group by",
	"按这个 frontmatter 键的取值分组；`个人,写作项目` 这样写多个值会各算一次，没填的归入「未填写」":
		"Groups by this frontmatter key; several values such as `personal,writing` each count once, and notes without it go to (empty)",
	"图形": "Chart type",
	"按月份分组时是整段范围，不受这里影响；饼图超出部分会并成「其他」":
		"Ignored when grouping by month, which spans the whole range; extra pie slices merge into \"Other\"",
	"YYYY-MM-DD，或 today / startOfYear / startOfMonth；按月份分组时月份序列跟着范围走":
		"YYYY-MM-DD, or today / startOfYear / startOfMonth; a month grouping follows the range",
	"同上": "As above",
	"显示数值": "Show values",
	"留空用主题强调色": "Empty uses the theme accent",

	// calendar ---------------------------------------------------------
	"日历": "Calendar",
	"月历，给有笔记的日子打标记；点开是当天笔记，点空白日期可以新建":
		"A month grid that marks days with a note; click a day to open it, or an empty day to create one",
	"子文件夹也算；多个文件夹用逗号分隔；留空则不打任何标记":
		"Subfolders count; separate folders with commas; empty marks nothing",
	"显示本月记录天数": "Show days recorded this month",
	"日期下面一行小字；初一显示月份（九月），其余显示日子（廿七）":
		"A small line under each day: the month on the first, the day number after that",
	"点空白日期时新建当天日记": "Click an empty day to create its daily note",
	"留空 = 用上面第一个日记文件夹；{YYYY} / {MM} / {DD} 会替换成那天的年月日":
		"Empty = the first daily note folder above; {YYYY} / {MM} / {DD} become that day",
	"不含 .md；{YYYY} 年、{MM} 月、{DD} 日，其余字符原样保留":
		"No .md; {YYYY}, {MM} and {DD} are the date, everything else is kept",
	"不含 .md；{YYYY} 年、{MM} 月、{DD} 日": "No .md; {YYYY}, {MM} and {DD} are the date",
	"留空则只建一个空文件，模板交给库自己的机制（比如 Templater 的文件夹触发）":
		"Empty creates an empty file and leaves the template to the vault, for example Templater folder templates",
	"新建到哪个文件夹": "Create in folder",
	"新文件名": "New file name",
	"像素；0 = 撑满这一栏。填小一点，日历会收紧并居中":
		"Pixels; 0 fills the column. A smaller value tightens and centers the grid",
	"像素；0 = 按内容。填了高度，每周会平分这块高度，格子跟着变大":
		"Pixels; 0 fits the content. A set height is shared by the weeks, so cells grow",

	// countdown --------------------------------------------------------
	"倒计时": "Countdown",
	"距离某个日期还有多久，或已经过去多久": "How long until a date, or since one",
	"YYYY-MM-DD，或 today / startOfMonth / endOfMonth；要精确到时刻就写 2026-12-31 18:00":
		"YYYY-MM-DD, or today / startOfMonth / endOfMonth; add a time as in 2026-12-31 18:00",
	"方向": "Direction",
	"倒计时（还有多久）": "Count down (time left)",
	"正计时（已经多久）": "Count up (time since)",
	"精度": "Precision",
	"天": "Days",
	"小时": "Hours",
	"分钟": "Minutes",
	"按天计时只在过午夜时变；按分钟计时每秒刷新一次":
		"Days change at midnight; minutes refresh every second",
	"显示目标日期": "Show the target date",

	// quote ------------------------------------------------------------
	"摘录": "Quote",
	"从笔记里随手取一段正文，每天换一条": "A paragraph from your notes, a new one each day",
	"从哪里取": "Take from",
	"留空 = 整个库；只看正文段落，标题、列表、表格、代码块都不算":
		"Empty = the whole vault; only plain paragraphs count, not headings, lists, tables or code",
	"换一条的时机": "Changes",
	"每天": "Every day",
	"每次打开面板": "Each time the panel opens",
	"库里有改动时面板会重画，摘录不会跟着乱跳":
		"The panel redraws when the vault changes; the quote does not jump with it",
	"显示来源笔记": "Show the source note",

	// notes ------------------------------------------------------------
	"笔记列表": "Note list",
	"把一个文件夹或标签下的笔记排成画廊或列表":
		"Notes from a folder or tag, as a gallery or a list",
	"显示方式": "Show as",
	"画廊（带封面）": "Gallery with covers",
	"列表（一行一篇）": "List, one note a row",
	"标题属性": "Title property",
	"留空 = 文件名": "Empty = file name",
	"读每篇笔记 frontmatter 里的这个键当标题":
		"Reads this frontmatter key as the title",
	"封面属性": "Cover property",
	"留空 = 不要封面": "Empty = no cover",
	"frontmatter 里的图片路径，写 [[图片.png]] 也可以":
		"An image path from the frontmatter; [[image.png]] works too",
	"描述属性": "Description property",
	"留空 = 不显示描述": "Empty shows no description",
	"名称升序": "Name A to Z",
	"名称降序": "Name Z to A",
	"最新的在上": "Newest first",
	"最早的在上": "Oldest first",
	"最近改动的在上": "Recently changed first",

	// timeline ---------------------------------------------------------
	"时间轴": "Timeline",
	"按日期竖着排一串笔记，一条线一个点":
		"Notes down a vertical line, one point each",
	"日期属性": "Date property",
	"留空 = 用修改时间": "Empty = last modified",
	"读 frontmatter 里的这个键，比如 日期 / date / created":
		"Reads this frontmatter key, such as date or created",

	// attachments ------------------------------------------------------
	"附件库": "Attachments",
	"按扩展名列出库里的图片、PDF 等文件":
		"Images, PDFs and other files, filtered by extension",
	"在哪个文件夹": "In folder",
	"子文件夹也算；留空 = 整个库": "Subfolders count; empty = the whole vault",
	"扩展名": "Extensions",
	"逗号分隔，不写点；留空 = 除笔记和面板以外的所有文件":
		"Comma separated, no dots; empty = everything except notes and panels",
	"显示总数": "Show total",

	// reference --------------------------------------------------------
	"引用面板": "Reference",
	"把一个 .panel 只读地嵌进当前面板": "Another panel, embedded read-only",
	"面板文件": "Panel file",
	"嵌进来的部分是只读的；在这里点它不会选中外层的东西":
		"The embedded panel is read-only; clicking it does not select the outer node",

	// checkin ----------------------------------------------------------
	"打卡": "Check-in",
	"每天勾几个任务，记录写进当天日记的属性里":
		"Daily check-ins, stored as properties in today's note",
	"任务": "Tasks",
	"一行一个任务名": "One task name a line",
	"任务名会原样成为当天日记里的属性名，别和已有属性（tags、aliases 等）重名":
		"Each name becomes a property in today's note, so avoid tags, aliases and other existing keys",
	"留空 = 库根目录；当天日记不存在时会在这里新建":
		"Empty = vault root; today's note is created here when missing",
	"只在新建当天日记时用；留空则建空文件，交给库自己的文件夹模板":
		"Only used when creating today's note; empty creates an empty file for the vault's folder templates",
	"只在新建当天日记时用": "Only used when creating today's note",

	// form -------------------------------------------------------------
	"表单": "Form",
	"填几个字段，提交后写进一篇笔记的属性":
		"A few fields that write into a note's properties",
	"字段": "Fields",
	"键名 | 类型 | 标签": "key | type | label",
	"一行一个；类型可写 文本 / 多行 / 数字 / 勾选 / 日期，省略就是文本":
		"One a line; type is text / textarea / number / toggle / date, and text is assumed",
	"提交到": "Submit to",
	"新建一篇笔记": "A new note",
	"写进指定的笔记": "An existing note",
	"留空 = 库根目录；{YYYY} / {MM} / {DD} / {HH} / {mm} / {ss} 会替换成提交那一刻的时间":
		"Empty = vault root; {YYYY} / {MM} / {DD} / {HH} / {mm} / {ss} become the moment of submission",
	"交给 Templater 套模板新建；留空就建一个空文件":
		"Templater fills the template; empty creates an empty file",
	"要写进哪篇": "Write to",
	"留空 = 你正在看的那篇；从面板里提交，则是最近打开的一篇笔记":
		"Empty = the note you are viewing; submitted from a panel, the most recently opened note",

	// heatmap ----------------------------------------------------------
	"热力图": "Heatmap",
	"每天多少篇笔记，一年排成一小格一天的网格":
		"Notes per day, one cell a day",
	"时间跨度": "Time span",
	"最近 90 天": "Last 90 days",
	"最近半年": "Last six months",
	"最近一年": "Last year",
	"按哪一天算": "Date from",
	"自动（整个库看修改时间，其余看文件名）":
		"Auto (modified time for the vault, file name otherwise)",
	"文件名开头的日期": "The date in the file name",
	"文件创建时间": "Created time",
	"最后修改时间": "Modified time",
	"日记一类的笔记，文件名上的日期才是那天；导入、同步过的文件创建时间会全部挤在一起":
		"For dailies the file name holds the real date; imported or synced files share one created time",
	"显示合计与连续天数": "Show total and streak",

	// todo -------------------------------------------------------------
	"待办": "To-do",
	"读笔记里的 - [ ]，点一下就在原文里勾掉":
		"Reads - [ ] from a note; click one to tick it in the note",
	"读哪里": "Read from",
	"今天的日记": "Today's daily note",
	"指定的一篇笔记": "A specific note",
	"某个文件夹": "A folder",
	"当天日记不存在时，点「新增一条」会在这里建":
		"\"Add one\" creates today's note here when it is missing",
	"笔记": "Note",
	"新增写在哪一节": "Add under heading",
	"例如 任务记录": "e.g. Tasks",
	"找标题里含这几个字的章节，写在它末尾；留空就写在最后一条待办下面":
		"Finds a heading containing this text and appends there; empty appends after the last to-do",
	"显示已完成的": "Show completed",
	"看整个文件夹时建议关掉": "Worth turning off for a whole folder",

	// appearance (not declared by any spec) -----------------------------
	"边框": "Border",
	"默认 = 组件自己决定；显示 = 在外框上画一圈；隐藏 = 卡片本来那圈也去掉":
		"Default leaves it to the component; Show draws one around the frame; Hide removes the card's own border too",
	"显示阴影": "Show shadow",
	"轻微浮起，一排卡片用得上": "A slight lift, useful for a row of cards",
	"标题对齐": "Title alignment",
	"只管标题；默认由组件自己决定。放在容器上，里面的标题也一起对齐":
		"Titles only; Default leaves it to the component. On a container it aligns the titles inside too",
	"最大高度": "Max height",
	"像素；0 = 不限。超出的内容在组件内部滚动":
		"Pixels; 0 = no limit. Overflow scrolls inside the component",

	// width field (added by the inspector) ------------------------------
	"宽度份数": "Width shares",
	"在这一排里占几份（默认 1）；父容器改成纵向堆叠就没有效果":
		"Shares of the row (1 by default); has no effect in a list",
};

/** The dictionary itself, for tests and for tooling that audits coverage. */
export function l10nStrings(): Readonly<Record<string, string>> {
	return EN;
}
