import { useEffect, useRef } from "react";
import { setIcon } from "obsidian";

/**
 * An Obsidian (Lucide) icon.
 *
 * `setIcon` writes into the element directly, so the span it targets must have
 * no React children, which is exactly what this renders.
 */
export function Icon({ name }: { name: string }) {
	const ref = useRef<HTMLSpanElement>(null);

	useEffect(() => {
		if (ref.current) setIcon(ref.current, name);
	}, [name]);

	return <span className="panel-icon" ref={ref} aria-hidden="true" />;
}

export function IconButton({
	icon,
	label,
	onClick,
	disabled = false,
}: {
	icon: string;
	label: string;
	onClick: () => void;
	disabled?: boolean;
}) {
	return (
		<button
			type="button"
			className="panel-icon-btn"
			title={label}
			aria-label={label}
			disabled={disabled}
			onClick={onClick}
		>
			<Icon name={icon} />
		</button>
	);
}
