import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { ClevergyCardWidget } from "./components/ClevergyCardWidget";
import styles from "./index.css?inline";

export interface MfeMountContext {
	apiBaseUrl: string;
	shadowRoot: ShadowRoot;
	props?: Record<string, string>;
}

const PROPERTY_STYLE_ID = "mfe-clevergy-cards-tw-properties";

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
			<ClevergyCardWidget
				embedded
				card={p.card || undefined}
				frontSrc={p.front || undefined}
				backSrc={p.back || undefined}
				title={p.title || undefined}
				lang={p.lang}
			/>
		</StrictMode>,
	);

	return () => {
		root.unmount();
		styleTag.remove();
	};
}
