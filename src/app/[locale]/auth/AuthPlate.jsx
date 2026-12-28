/**
 * The pattern behind the sign-in: a competition plate, turning slowly, with a ring that fills
 * as the form does (empty bar, email, password). The lines are the ones of the mobile app's
 * sign-in plate, so both doors look like the same gym.
 */
const TICKS = Array.from({ length: 120 }, (_, i) => i * 3);
const GRIPS = [0, 120, 240];

export default function AuthPlate({ plates = 0, mode = "idle", name = "" }) {
	const stamp = /^[\x20-\x7e]+$/.test(name) ? name.toUpperCase() : "25 KG";
	return (
		<div className={`au-plate is-${mode}`} aria-hidden="true">
			<svg viewBox="0 0 1000 1000">
				<defs>
					<path id="au-plate-top" d="M 145 500 A 355 355 0 0 1 855 500" />
					<path id="au-plate-bottom" d="M 855 500 A 355 355 0 0 1 145 500" />
				</defs>
				<g className="au-plate__turn">
					<circle className="is-face" cx="500" cy="500" r="490" />
					<circle className="is-dish" cx="500" cy="500" r="318" />
					<circle cx="500" cy="500" r="490" strokeWidth="5" />
					<circle cx="500" cy="500" r="318" strokeWidth="2.5" />
					<circle cx="500" cy="500" r="122" strokeWidth="2.5" />
					<circle cx="500" cy="500" r="58" strokeWidth="9" />
					{TICKS.map(a => (
						<line key={a} x1="500" y1="24" x2="500" y2={a % 15 ? 38 : 52} strokeWidth={a % 15 ? 2 : 4} transform={`rotate(${a} 500 500)`} />
					))}
					{GRIPS.map(a => (
						<rect key={a} x="430" y="212" width="140" height="64" rx="32" strokeWidth="3" transform={`rotate(${a + 60} 500 500)`} />
					))}
					<text>
						<textPath href="#au-plate-top" startOffset="50%">
							{stamp}
						</textPath>
					</text>
					<text>
						<textPath href="#au-plate-bottom" startOffset="50%">
							25 KG
						</textPath>
					</text>
				</g>
				<circle className="au-plate__track" cx="500" cy="500" r="446" />
				<circle className="au-plate__fill" cx="500" cy="500" r="446" pathLength="100" style={{ strokeDashoffset: 100 - [12, 56, 100][plates] }} />
			</svg>
		</div>
	);
}
