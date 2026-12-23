import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { AskWidget } from "./components/AskWidget";
import styles from "./index.css?inline";

export interface MfeMountContext {
	apiBaseUrl: string;
	shadowRoot: ShadowRoot;
	props?: Record<string, string>;
}

const PROPERTY_STYLE_ID = "mfe-ask-tw-properties";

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
			<AskWidget
				embedded
				apiBaseUrl={ctx.apiBaseUrl}
				layout={layout}
				size={size}
				maxHeight={p["max-height"] || p.maxHeight}
				embedWidth={p["embed-width"] || p.embedWidth}
				lang={p.lang}
				placeholder={p.placeholder}
				question={p.question}
			/>
		</StrictMode>,
	);

	return () => {
		root.unmount();
		styleTag.remove();
	};
}
