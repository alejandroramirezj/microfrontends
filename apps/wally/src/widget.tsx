import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { WallyBookWidget } from "./components/WallyBookWidget";
import styles from "./index.css?inline";

export interface MfeMountContext {
	apiBaseUrl: string;
	shadowRoot: ShadowRoot;
	props?: Record<string, string>;
}

const PROPERTY_STYLE_ID = "mfe-wally-tw-properties";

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

	const rawPage = ctx.props?.page ? Number(ctx.props.page) : undefined;
	const initialPage =
		rawPage && !Number.isNaN(rawPage) ? Math.max(1, Math.min(24, rawPage)) : undefined;

	const root = createRoot(container);
	root.render(
		<StrictMode>
			<WallyBookWidget embedded initialPage={initialPage} lang={ctx.props?.lang} />
		</StrictMode>,
	);

	return () => {
		root.unmount();
		styleTag.remove();
	};
}
