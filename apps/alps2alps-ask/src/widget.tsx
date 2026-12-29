import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { TripPlanner } from "./components/TripPlanner";
import styles from "./index.css?inline";
import { ensureMaplibreCss } from "./lib/mapRuntime";

export interface MfeMountContext {
	apiBaseUrl: string;
	shadowRoot: ShadowRoot;
	props?: Record<string, string>;
}

const PROPERTY_STYLE_ID = "mfe-alps2alps-ask-tw-properties";

function hoistPropertyRules() {
	if (document.getElementById(PROPERTY_STYLE_ID)) return;
	const rules = styles.match(/@property\s+[^{]+\{[^}]*\}/g);
	if (!rules?.length) return;
	const tag = document.createElement("style");
	tag.id = PROPERTY_STYLE_ID;
	tag.textContent = rules.join("\n");
	document.head.appendChild(tag);
}

const WIDGET_STYLE_ATTR = "data-mfe-alps2alps-ask-css";

export function mount(container: HTMLElement, ctx: MfeMountContext) {
	hoistPropertyRules();

	const shadowRoot = ctx.shadowRoot;
	let styleTag = shadowRoot.querySelector(
		`style[${WIDGET_STYLE_ATTR}]`,
	) as HTMLStyleElement | null;
	if (!styleTag) {
		styleTag = document.createElement("style");
		styleTag.setAttribute(WIDGET_STYLE_ATTR, "1");
		styleTag.textContent = styles;
		shadowRoot.appendChild(styleTag);
	}
	ensureMaplibreCss(container);

	const host = shadowRoot.host as HTMLElement | null;
	if (host) {
		host.style.aspectRatio = "auto";
		host.style.height = "auto";
		host.style.maxHeight = "none";
	}

	const p = ctx.props ?? {};

	const root = createRoot(container);
	root.render(
		<StrictMode>
			<TripPlanner
				embedded
				apiBaseUrl={ctx.apiBaseUrl}
				lang={p.lang}
				prompt={p.prompt}
			/>
		</StrictMode>,
	);

	let unmounted = false;
	return () => {
		if (unmounted) return;
		unmounted = true;
		try {
			root.unmount();
		} catch {
			// ignore double-unmount during rapid remounts
		}
		styleTag?.remove();
	};
}
