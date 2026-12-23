import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RecetasPatiAskWidget } from "./components/RecetasPatiAskWidget";
import styles from "./index.css?inline";

export interface MfeMountContext {
	apiBaseUrl: string;
	shadowRoot: ShadowRoot;
	props?: Record<string, string>;
}

const PROPERTY_STYLE_ID = "mfe-recetaspati-ask-tw-properties";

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
	const layout =
		p.layout === "compact" || p.layout === "full" ? p.layout : "card";
	const size =
		p.size === "sm" || p.size === "md" || p.size === "lg" ? p.size : undefined;

	const root = createRoot(container);
	root.render(
		<StrictMode>
			<RecetasPatiAskWidget
				embedded
				apiBaseUrl={ctx.apiBaseUrl}
				layout={layout}
				size={size}
				lang={p.lang}
				accent={p.accent}
				placeholder={p.placeholder}
				question={p.question}
				hostElement={ctx.shadowRoot.host}
			/>
		</StrictMode>,
	);

	return () => {
		root.unmount();
		styleTag.remove();
	};
}
