import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { PerretexWidget } from "./components/PerretexWidget";
import "./index.css";

const rootEl = document.getElementById("root");
if (rootEl) {
	createRoot(rootEl).render(
		<StrictMode>
			<main className="flex min-h-screen w-full items-center justify-center bg-[#f6f5f2] p-4">
				<div className="h-[520px] w-full max-w-[420px]">
					<PerretexWidget />
				</div>
			</main>
		</StrictMode>,
	);
}
