import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { SitePreviewWidget } from "./components/SitePreviewWidget";
import styles from "./index.css?inline";

export interface MfeMountContext {
	apiBaseUrl: string;
	shadowRoot: ShadowRoot;
	props?: Record<string, string>;
}

const PROPERTY_STYLE_ID = "mfe-site-preview-tw-properties";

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

	const p = ctx.props ?? {};
	const device = p.device || p.mode;
	const defaultAspect = device === "mobile" ? "4 / 5" : "16 / 10";

	const styleTag = document.createElement("style");
	styleTag.textContent = `:host { aspect-ratio: var(--mfe-aspect, ${defaultAspect}); }\n${styles}`;
	ctx.shadowRoot.appendChild(styleTag);

	const root = createRoot(container);
	root.render(
		<StrictMode>
			<SitePreviewWidget
				apiBaseUrl={ctx.apiBaseUrl}
				embedded
				url={p.url || p.site}
				device={p.device || p.mode}
				view={p.view}
				theme={p.theme}
			/>
		</StrictMode>,
	);

	return () => {
		root.unmount();
		styleTag.remove();
	};
}
