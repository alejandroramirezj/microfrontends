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

export function mount(container: HTMLElement, ctx: MfeMountContext) {
	hoistPropertyRules();

	const styleTag = document.createElement("style");
	styleTag.textContent = styles;
	ctx.shadowRoot.appendChild(styleTag);
	ensureMaplibreCss(container);

	const host = ctx.shadowRoot.host as HTMLElement | null;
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

	return () => {
		root.unmount();
		styleTag.remove();
	};
}
