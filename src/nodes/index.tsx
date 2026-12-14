import type { ImplementedType, NodeRenderer } from "./manifest.ts";
import { AttachmentsNode } from "./Attachments.tsx";
import { ButtonNode } from "./Button.tsx";
import { CalendarNode } from "./Calendar.tsx";
import { CardNode } from "./Card.tsx";
import { ChartNode } from "./Chart.tsx";
import { CheckinNode } from "./Checkin.tsx";
import { ClockNode } from "./Clock.tsx";
import { CountdownNode } from "./Countdown.tsx";
import { CountNode } from "./Count.tsx";
import { DateProgressNode } from "./DateProgress.tsx";
import { FormNode } from "./Form.tsx";
import { HeatmapNode } from "./Heatmap.tsx";
import { HeroNode } from "./Hero.tsx";
import { MarkdownNode } from "./Markdown.tsx";
import { NotesNode } from "./NoteList.tsx";
import { ProfileNode } from "./Profile.tsx";
import { QuoteNode } from "./Quote.tsx";
import { ReferenceNode } from "./Reference.tsx";
import { StackNode } from "./Stack.tsx";
import { TimeNode } from "./Time.tsx";
import { TimelineNode } from "./Timeline.tsx";
import { TodoNode } from "./Todo.tsx";

/**
 * Type name to renderer.
 *
 * `satisfies` is doing real work here: adding a type to `IMPLEMENTED_TYPES`
 * without writing its renderer, or writing a renderer for a type that was
 * never declared, is a compile error rather than a blank space at runtime.
 */
const renderers = {
	stack: StackNode,
	markdown: MarkdownNode,
	card: CardNode,
	clock: ClockNode,
	time: TimeNode,
	dateProgress: DateProgressNode,
	count: CountNode,
	button: ButtonNode,
	hero: HeroNode,
	profile: ProfileNode,
	chart: ChartNode,
	calendar: CalendarNode,
	countdown: CountdownNode,
	quote: QuoteNode,
	notes: NotesNode,
	timeline: TimelineNode,
	attachments: AttachmentsNode,
	reference: ReferenceNode,
	checkin: CheckinNode,
	form: FormNode,
	heatmap: HeatmapNode,
	todo: TodoNode,
} satisfies Record<ImplementedType, NodeRenderer>;

export function rendererFor(type: string): NodeRenderer | undefined {
	return (renderers as Record<string, NodeRenderer>)[type];
}
