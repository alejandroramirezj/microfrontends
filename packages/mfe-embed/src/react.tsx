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
	/** Optional custom attributes forwarded to the microfrontend (e.g. slug, slugs, query, category) */
	params?: Record<string, string | undefined>;
}

export function MfeWidget({
	name,
	src,
	baseUrl = DEFAULT_MFE_BASE_URL,
	className = "",
	params,
}: MfeWidgetProps) {
	const hostRef = useRef<HTMLDivElement | null>(null);
	const paramsKey = JSON.stringify(params ?? {});

	useEffect(() => {
		registerMfeWidget("mfe-widget");
		const host = hostRef.current;
		if (!host) return;

		const el = document.createElement("mfe-widget");
		el.style.display = "block";
		el.style.width = "100%";
		el.style.height = "100%";
		el.style.setProperty("--mfe-aspect", "auto");
		if (name) el.setAttribute("name", name);
		if (src) el.setAttribute("src", src);
		if (baseUrl) el.setAttribute("base-url", baseUrl);

		if (params) {
			for (const [key, value] of Object.entries(params)) {
				if (value !== undefined && value !== "") {
					el.setAttribute(key, value);
				}
			}
		}

		host.innerHTML = "";
		host.appendChild(el);

		return () => {
			host.innerHTML = "";
		};
	}, [name, src, baseUrl, paramsKey]);

	return (
		<div
			ref={hostRef}
			className={className}
			style={{ width: "100%", height: "100%", display: "block" }}
		/>
	);
}
