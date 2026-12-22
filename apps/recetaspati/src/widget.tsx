import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RecetaWidget } from "./components/RecetaWidget";
import styles from "./index.css?inline";

export interface MfeMountContext {
	apiBaseUrl: string;
	shadowRoot: ShadowRoot;
	props?: Record<string, string>;
}

const PROPERTY_STYLE_ID = "mfe-recetaspati-tw-properties";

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

	const p = ctx.props ?? {};

	const root = createRoot(container);
	root.render(
		<StrictMode>
			<RecetaWidget
				apiBaseUrl={ctx.apiBaseUrl}
				embedded
				slug={p.slug}
				slugs={p.slugs}
				query={p.query || p.q}
				category={p.category}
				limit={p.limit}
				lang={p.lang}
			/>
		</StrictMode>,
	);

	return () => {
		root.unmount();
		styleTag.remove();
	};
}
