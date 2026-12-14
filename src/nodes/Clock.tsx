import type { NodeRenderProps } from "./manifest.ts";
import { moment } from "./moment.ts";
import { asBoolean, asNumber, clamp } from "../model/props.ts";
import { selectProp } from "../model/registry.ts";
import { useNow } from "./useNow.ts";

const ROMAN = ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"];

export function ClockNode({ node }: NodeRenderProps) {
	const size = clamp(asNumber(node.props.size, 160), 96, 320);
	const dial = selectProp(node.type, "dial", node.props);
	const showDigital = asBoolean(node.props.showDigital, true);

	const now = useNow(1000);
	const seconds = now.getSeconds();
	const minutes = now.getMinutes() + seconds / 60;
	const hours = (now.getHours() % 12) + minutes / 60;

	const label = moment(now).format("HH:mm:ss");

	return (
		<div className="panel-node panel-clock">
			<svg
				viewBox="0 0 100 100"
				width={size}
				height={size}
				className="panel-clock__dial"
				role="img"
				aria-label={label}
			>
				<circle cx="50" cy="50" r="47" className="panel-clock__face" />

				{dial === "ticks"
					? Array.from({ length: 12 }, (_, index) => (
							<line
								key={index}
								x1="50"
								y1="5"
								x2="50"
								y2="11"
								className="panel-clock__tick"
								transform={`rotate(${index * 30} 50 50)`}
							/>
						))
					: null}

				{dial === "roman"
					? ROMAN.map((numeral, index) => (
							// Rotate the position into place, then rotate the glyph back
							// upright around its own anchor.
							<text
								key={numeral}
								x="50"
								y="18"
								textAnchor="middle"
								className="panel-clock__numeral"
								transform={`rotate(${index * 30} 50 50) rotate(${-index * 30} 50 18)`}
							>
								{numeral}
							</text>
						))
					: null}

				<line
					x1="50"
					y1="50"
					x2="50"
					y2="28"
					className="panel-clock__hand panel-clock__hand--hour"
					transform={`rotate(${hours * 30} 50 50)`}
				/>
				<line
					x1="50"
					y1="50"
					x2="50"
					y2="18"
					className="panel-clock__hand panel-clock__hand--minute"
					transform={`rotate(${minutes * 6} 50 50)`}
				/>
				<line
					x1="50"
					y1="56"
					x2="50"
					y2="13"
					className="panel-clock__hand panel-clock__hand--second"
					transform={`rotate(${seconds * 6} 50 50)`}
				/>
				<circle cx="50" cy="50" r="2.2" className="panel-clock__pin" />
			</svg>

			{showDigital ? <div className="panel-clock__digital">{label}</div> : null}
		</div>
	);
}
