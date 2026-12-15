import { useEffect, useRef } from "react";
import {
	DEFAULT_MFE_BASE_URL,
	registerMfeWidget,
} from "./index.js";

export interface MfeWidgetProps {
	name?: string;
	src?: string;
	baseUrl?: string;
	className?: string;
}

export function MfeWidget({
	name,
	src,
	baseUrl = DEFAULT_MFE_BASE_URL,
	className = "",
}: MfeWidgetProps) {
	const hostRef = useRef<HTMLDivElement | null>(null);

	useEffect(() => {
		registerMfeWidget("mfe-widget");
		const host = hostRef.current;
		if (!host) return;

		const el = document.createElement("mfe-widget");
		el.style.display = "block";
		el.style.width = "100%";
		el.style.height = "100%";
		if (name) el.setAttribute("name", name);
		if (src) el.setAttribute("src", src);
		if (baseUrl) el.setAttribute("base-url", baseUrl);

		host.innerHTML = "";
		host.appendChild(el);

		return () => {
			host.innerHTML = "";
		};
	}, [name, src, baseUrl]);

	return (
		<div
			ref={hostRef}
			className={className}
			style={{ width: "100%", height: "100%", display: "block" }}
		/>
	);
}
