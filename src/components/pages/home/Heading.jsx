"use client";

import { useSeen } from "./motion";

/** Section title: words rise out of the line they sit on. Split by word, never by letter (Arabic joins). */
export default function Heading({ id, children }) {
	const [ref, state] = useSeen(0.4);
	return (
		<h2 id={id} ref={ref} className={`hm-h2 hm-rise ${state}`}>
			{children.split(" ").map((word, i) => (
				<span key={i}>
					<span style={{ "--i": i }}>{word}</span>{" "}
				</span>
			))}
		</h2>
	);
}
