import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { PerretexWidget } from "./components/PerretexWidget";
import styles from "./index.css?inline";

export interface MfeMountContext {
	apiBaseUrl: string;
	shadowRoot: ShadowRoot;
}

export function mount(container: HTMLElement, ctx: MfeMountContext) {
	const styleTag = document.createElement("style");
	styleTag.textContent = styles;
	ctx.shadowRoot.appendChild(styleTag);

	const root = createRoot(container);
	root.render(
		<StrictMode>
			<PerretexWidget apiBaseUrl={ctx.apiBaseUrl} embedded />
		</StrictMode>,
	);

	return () => {
		root.unmount();
		styleTag.remove();
	};
}
