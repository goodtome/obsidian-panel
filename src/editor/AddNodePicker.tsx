import { useEffect, useMemo, useRef, useState } from "react";

import { searchSpecs } from "../model/registry.ts";
import { Icon } from "../view/Icon.tsx";
import { t, tr } from "../i18n.ts";

/**
 * The list of types a container can be given.
 *
 * Built from the registry, so a new component type shows up here the moment its
 * spec is registered. Nothing in the editor names a type.
 *
 * With twenty types the list is long enough that finding one by eye is work, so
 * there is a search box. It matches the label, the type name and the one-line
 * description, because "引用", "reference" and "嵌另一个面板" are all things a
 * person half-remembers. Enter takes the first match and Escape closes, the two
 * keys the command palette uses for the same job.
 */
export function AddNodePicker({
	onPick,
	onClose,
}: {
	onPick: (type: string) => void;
	onClose: () => void;
}) {
	const [query, setQuery] = useState("");
	const input = useRef<HTMLInputElement>(null);
	const menu = useRef<HTMLDivElement>(null);

	useEffect(() => {
		input.current?.focus();
	}, []);

	/*
	 * Dismiss on a click anywhere outside.
	 *
	 * The scrim used to do this by covering the window, but the panel view is a
	 * size container now (the narrow-screen rules hang off it), and containment
	 * makes that view the containing block for `position: fixed`, so the scrim
	 * only covers the panel. Listening on the document instead keeps "click
	 * elsewhere to close" working without depending on where the scrim ended up.
	 */
	useEffect(() => {
		const away = (event: MouseEvent) => {
			if (!menu.current?.contains(event.target as Node | null)) onClose();
		};
		// Capture, so a node that stops propagation cannot swallow the close.
		document.addEventListener("mousedown", away, true);
		return () => document.removeEventListener("mousedown", away, true);
	}, [onClose]);

	const matches = useMemo(() => searchSpecs(query), [query]);

	return (
		<>
			<div className="panel-picker__scrim" onClick={onClose} />
			<div
				ref={menu}
				className="panel-picker"
				role="menu"
				onClick={(event) => event.stopPropagation()}
			>
				<input
					ref={input}
					className="panel-picker__search"
					type="text"
					value={query}
					placeholder={t("搜索组件…", "Search components…")}
					aria-label={t("搜索组件", "Search components")}
					onChange={(event) => setQuery(event.target.value)}
					onKeyDown={(event) => {
						// The view listens for undo and delete keys further up this
						// tree; while the search box has focus they belong to it.
						event.stopPropagation();
						if (event.key === "Escape") {
							event.preventDefault();
							onClose();
						} else if (event.key === "Enter" && matches.length > 0) {
							event.preventDefault();
							onPick(matches[0].type);
						}
					}}
				/>
				<div className="panel-picker__list">
					{matches.map((spec) => (
						<button
							key={spec.type}
							type="button"
							role="menuitem"
							className="panel-picker__item"
							onClick={() => onPick(spec.type)}
						>
							<Icon name={spec.icon} />
							<span className="panel-picker__text">
								<span className="panel-picker__label">{tr(spec.label)}</span>
								{spec.description ? (
									<span className="panel-picker__description">{tr(spec.description)}</span>
								) : null}
							</span>
						</button>
					))}
					{matches.length === 0 ? (
						<div className="panel-picker__empty">{t("没有匹配的组件", "No matching component")}</div>
					) : null}
				</div>
			</div>
		</>
	);
}
