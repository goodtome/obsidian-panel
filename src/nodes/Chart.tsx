import type { NodeRenderProps } from "./manifest.ts";
import { t } from "../i18n.ts";
import { buildChart, pieSlices } from "../model/chart.ts";
import type {
	ChartBucket,
	ChartGroupBy,
	ChartKind,
	ChartOptions,
	ChartSource,
	PieSlice,
} from "../model/chart.ts";
import { endOfDay, parseBoundary } from "../model/dates.ts";
import { asBoolean, asNumber, asString, clamp } from "../model/props.ts";
import { selectProp } from "../model/registry.ts";
import { useRenderContext } from "../view/RenderContext.ts";
import { collectNotes } from "./noteSource.ts";

/** Radius of the donut, in the 100×100 viewBox it is drawn in. */
const DONUT_RADIUS = 40;

/** Where a dot sits for the largest value, and for zero: % from the top. */
const DOT_TOP = 10;
const DOT_BOTTOM = 96;

/** Past this many points, per-point numbers collide with each other. */
const MAX_VALUE_LABELS = 16;

/** How many colours the slice palette holds; it cycles past that. */
const SLICE_COUNT = 8;

interface SeriesProps {
	buckets: readonly ChartBucket[];
	max: number;
	fill: string;
	showValues: boolean;
}

/**
 * A bar chart of the vault, drawn with plain elements.
 *
 * Deliberately not ECharts: a few bars of notes-by-month is not worth a
 * megabyte of bundle, and plain elements inherit the theme's colours and font
 * without anything having to be configured twice.
 *
 * The counts are recomputed on every render rather than cached, because there
 * is no cheap "the vault changed" signal to key a cache on, and reading a
 * thousand cached metadata entries costs less than being subtly out of date.
 */
export function ChartNode({ node }: NodeRenderProps) {
	const ctx = useRenderContext();

	// Read against the spec, so these are the same values the inspector offers.
	// including their defaults. Grouping by month is *not* the fallback here:
	// `createDefaults()` says "folder", and a node whose props predate that
	// field must draw the grouping the inspector is showing for it.
	const source = selectProp(node.type, "source", node.props) as ChartSource;
	const target = asString(node.props.target).trim();
	const groupBy = selectProp(node.type, "groupBy", node.props) as ChartGroupBy;
	const property = asString(node.props.property).trim();
	const kind = selectProp(node.type, "chartType", node.props) as ChartKind;
	const top = clamp(asNumber(node.props.top, 8), 1, 30);
	const showValues = asBoolean(node.props.showValues, true);
	const color = asString(node.props.color).trim();
	const title = asString(node.props.title).trim();

	// A date field means the whole of that day, so the end is pushed to the last
	// instant of it. A range ending "today" that stopped at midnight would show
	// everything except today.
	const since = parseBoundary(asString(node.props.since));
	const endOf = parseBoundary(asString(node.props.until));
	const until = endOf ? endOfDay(endOf) : null;

	// Tags and frontmatter are only read when the chart is actually about them:
	// they are the parts of collecting notes that are not free.
	const withTags = source === "tag" || groupBy === "tag";
	const props = groupBy === "property" ? [property] : [];
	const notes = collectNotes(ctx.app, withTags, props);

	const options: ChartOptions = {
		source,
		target,
		groupBy,
		property,
		top,
		now: new Date(),
		since,
		until,
	};
	const buckets = buildChart(notes, options);
	// Only the pie needs the buckets it did not draw, and asking for them is the
	// same pass over the notes again.
	const pie = kind === "pie" ? pieSlices(notes, options) : null;

	const total = pie ? pie.total : buckets.reduce((sum, bucket) => sum + bucket.value, 0);
	const max = buckets.reduce((peak, bucket) => Math.max(peak, bucket.value), 0);
	const fill = color || "var(--interactive-accent)";
	const series = { buckets, max, fill, showValues };

	return (
		<div className="panel-node panel-chart">
			{title ? <div className="panel-chart__title">{title}</div> : null}

			{total === 0 ? (
				<div className="panel-chart__empty">
					{emptyMessage(target, since !== null || until !== null)}
				</div>
			) : pie ? (
				<Pie slices={pie.slices} total={pie.total} showValues={showValues} />
			) : kind === "line" ? (
				<Line {...series} />
			) : kind === "column" ? (
				<Columns {...series} />
			) : (
				<Bars {...series} />
			)}
		</div>
	);
}

function emptyMessage(target: string, ranged: boolean): string {
	if (ranged) return t("这个时间范围里还没有笔记", "No notes in this date range yet");
	return target
		? t(`「${target}」里还没有笔记`, `No notes in "${target}" yet`)
		: t("还没有可以统计的笔记", "No notes to count yet");
}

function Bars({ buckets, max, fill, showValues }: SeriesProps) {
	return (
		<div className="panel-chart__bars">
			{buckets.map((bucket) => (
				<div className="panel-chart__row" key={bucket.label}>
					<span className="panel-chart__label" title={bucket.label}>
						{bucket.label}
					</span>
					<span className="panel-chart__track">
						<span
							className="panel-chart__fill"
							style={{ width: `${percent(bucket.value, max)}%`, background: fill }}
						/>
					</span>
					{showValues ? <span className="panel-chart__value">{bucket.value}</span> : null}
				</div>
			))}
		</div>
	);
}

function Columns({ buckets, max, fill, showValues }: SeriesProps) {
	return (
		<div className="panel-chart__columns">
			{buckets.map((bucket) => (
				<div className="panel-chart__column" key={bucket.label}>
					{showValues ? (
						<span className="panel-chart__columnValue">{bucket.value}</span>
					) : null}
					<span className="panel-chart__columnTrack">
						<span
							className="panel-chart__fill"
							style={{ height: `${percent(bucket.value, max)}%`, background: fill }}
						/>
					</span>
					<span className="panel-chart__columnLabel" title={bucket.label}>
						{bucket.label}
					</span>
				</div>
			))}
		</div>
	);
}

/**
 * The same buckets as a line.
 *
 * The line itself is one stretched SVG polyline (`preserveAspectRatio="none"`
 * with a non-scaling stroke, so it follows the box without fattening), and the
 * dots are plain elements laid over it: an SVG dot would be squashed into an
 * ellipse by the same stretch, and a plain one can carry a tooltip.
 */
function Line({ buckets, max, fill, showValues }: SeriesProps) {
	const count = buckets.length;
	const at = (index: number) => ((index + 0.5) / count) * 100;
	const points = buckets
		.map((bucket, index) => `${at(index)},${dotTop(bucket.value, max)}`)
		.join(" ");
	const labelled = showValues && count <= MAX_VALUE_LABELS;

	return (
		<div className="panel-chart__line">
			<div className="panel-chart__plot">
				<svg
					className="panel-chart__lineSvg"
					viewBox="0 0 100 100"
					preserveAspectRatio="none"
					aria-hidden="true"
				>
					<line
						className="panel-chart__baseline"
						x1={0}
						y1={DOT_BOTTOM}
						x2={100}
						y2={DOT_BOTTOM}
						vectorEffect="non-scaling-stroke"
					/>
					<polyline
						className="panel-chart__polyline"
						points={points}
						style={{ stroke: fill }}
						vectorEffect="non-scaling-stroke"
					/>
				</svg>
				{buckets.map((bucket, index) => (
					<span
						className="panel-chart__dot"
						key={bucket.label}
						style={{
							left: `${at(index)}%`,
							top: `${dotTop(bucket.value, max)}%`,
							borderColor: fill,
						}}
						title={t(`${bucket.label}：${bucket.value}`, `${bucket.label}: ${bucket.value}`)}
					>
						{labelled ? (
							<span className="panel-chart__dotValue">{bucket.value}</span>
						) : null}
					</span>
				))}
			</div>
			<div className="panel-chart__lineLabels">
				{buckets.map((bucket) => (
					<span className="panel-chart__lineLabel" key={bucket.label} title={bucket.label}>
						{bucket.label}
					</span>
				))}
			</div>
		</div>
	);
}

interface PieProps {
	slices: readonly PieSlice[];
	total: number;
	showValues: boolean;
}

/**
 * The buckets as a donut, with a legend.
 *
 * A pie has no axis to read values off, so the numbers live in the legend
 * instead. And the legend is also what names each colour, which a ring of
 * eight shades cannot do by itself.
 */
function Pie({ slices, total, showValues }: PieProps) {
	const circumference = 2 * Math.PI * DONUT_RADIUS;

	return (
		<div className="panel-chart__pie">
			<div className="panel-chart__donut">
				<svg viewBox="0 0 100 100" aria-hidden="true">
					{slices.map((slice, index) => (
						<circle
							className="panel-chart__slice"
							key={slice.label}
							cx={50}
							cy={50}
							r={DONUT_RADIUS}
							style={{ stroke: sliceColor(index) }}
							// The last slice is drawn to the end of the circle rather than
							// by its own share, so the ring closes without a hairline gap
							// where the fractions do not add up to exactly one.
							strokeDasharray={`${
								(index === slices.length - 1 ? 1 - slice.start : slice.fraction) *
								circumference
							} ${circumference}`}
							strokeDashoffset={-slice.start * circumference}
							transform="rotate(-90 50 50)"
						/>
					))}
				</svg>
				<span className="panel-chart__donutTotal">{total}</span>
			</div>

			<ul className="panel-chart__legend">
				{slices.map((slice, index) => (
					<li
						className="panel-chart__legendItem"
						key={slice.label}
						title={t(`${slice.label}：${slice.value}`, `${slice.label}: ${slice.value}`)}
					>
						<span className="panel-chart__swatch" style={{ background: sliceColor(index) }} />
						<span className="panel-chart__legendLabel">{slice.label}</span>
						{showValues ? (
							<span className="panel-chart__legendValue">{slice.value}</span>
						) : null}
					</li>
				))}
			</ul>
		</div>
	);
}

/**
 * A slice's colour, from the palette in `styles.css`.
 *
 * The palette is built out of the theme's own colours, so a slice stays legible
 * in light and dark without the chart having to know which one it is in. It
 * cycles, because `top` can ask for more slices than there are colours.
 */
function sliceColor(index: number): string {
	return `var(--panel-slice-${(index % SLICE_COUNT) + 1})`;
}

/** Where a dot sits vertically: 0 at the baseline, `max` up near the top. */
function dotTop(value: number, max: number): number {
	if (max <= 0) return DOT_BOTTOM;
	return DOT_BOTTOM - (value / max) * (DOT_BOTTOM - DOT_TOP);
}

function percent(value: number, max: number): number {
	if (max <= 0) return 0;
	return (value / max) * 100;
}
