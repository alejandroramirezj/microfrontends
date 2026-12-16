import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { ClevergyGameWidget } from "./components/GameBoyWidget";
import "./index.css";

const params = new URLSearchParams(window.location.search);

createRoot(document.getElementById("root")!).render(
	<StrictMode>
		<main className="flex min-h-screen items-center justify-center bg-black p-6">
			<ClevergyGameWidget
				world={params.get("world") || undefined}
				className="w-full"
			/>
		</main>
	</StrictMode>,
);
