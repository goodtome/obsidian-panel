import { useEffect, useState } from "react";

import type { NodeRenderProps } from "./manifest.ts";
import { t } from "../i18n.ts";
import { asBoolean, asString } from "../model/props.ts";
import { daySeed } from "../model/quote.ts";
import { selectProp } from "../model/registry.ts";
import { loadQuote } from "./quote.ts";
import type { QuoteReading } from "./quote.ts";
import { useToday } from "./useNow.ts";
import { useRenderContext } from "../view/RenderContext.ts";

/**
 * One paragraph from somewhere in the vault.
 *
 * The seed is what keeps it still: the panel repaints whenever the vault
 * changes, so an unseeded `Math.random` would reshuffle the quote under the
 * reader every time a note was saved. "每天" seeds by the date, "每次打开" by a
 * token minted once per mount. Both stay fixed until the thing they name
 * actually changes.
 */
export function QuoteNode({ node }: NodeRenderProps) {
	const ctx = useRenderContext();
	const today = useToday();
	const rotate = selectProp(node.type, "rotate", node.props);
	const [mountToken] = useState(() => String(Math.random()));

	const title = asString(node.props.title);
	const folder = asString(node.props.folder);
	const showSource = asBoolean(node.props.showSource, true);
	const seed = rotate === "day" ? daySeed(today) : mountToken;

	const [reading, setReading] = useState<QuoteReading | null>(null);
	const [loaded, setLoaded] = useState(false);

	useEffect(() => {
		let cancelled = false;
		setLoaded(false);
		void loadQuote(ctx.app, folder, seed).then((result) => {
			// A newer seed may already be in flight; only the last one may land.
			if (cancelled) return;
			setReading(result);
			setLoaded(true);
		});
		return () => {
			cancelled = true;
		};
	}, [ctx.app, folder, seed]);

	return (
		<div className="panel-node panel-quote">
			{title.trim() ? <div className="panel-quote__title">{title}</div> : null}

			{reading ? (
				<>
					<div className="panel-quote__text">{reading.text}</div>
					{showSource ? (
						<button
							type="button"
							className="panel-quote__source"
							onClick={() => {
								if (ctx.interactive) {
									void ctx.app.workspace.openLinkText(reading.path, "", true);
								}
							}}
						>
							{reading.path}
						</button>
					) : null}
				</>
			) : (
				// Distinguishes "still reading" from "there is nothing to show", which
				// otherwise both look like an empty card and leave the folder field
				// looking broken.
				<div className="panel-quote__empty">
					{loaded ? t("这个文件夹里没有可以摘录的段落", "No quotable passages in this folder") : "…"}
				</div>
			)}
		</div>
	);
}
