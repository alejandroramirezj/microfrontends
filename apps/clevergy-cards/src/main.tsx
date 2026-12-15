import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { ClevergyCardWidget } from "./components/ClevergyCardWidget";
import "./index.css";

const rootEl = document.getElementById("root");
if (rootEl) {
	createRoot(rootEl).render(
		<StrictMode>
			<main className="flex min-h-screen w-full items-center justify-center bg-black p-5">
				<ClevergyCardWidget />
			</main>
		</StrictMode>,
	);
}
