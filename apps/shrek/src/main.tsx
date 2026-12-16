import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { ShrekWidget } from "./components/ShrekWidget";
import "./index.css";

const params = new URLSearchParams(window.location.search);

createRoot(document.getElementById("root")!).render(
	<StrictMode>
		<main className="flex min-h-screen items-center justify-center bg-black p-6">
			<ShrekWidget
				filter={params.get("filter") || undefined}
				character={params.get("character") || undefined}
				className="w-full"
			/>
		</main>
	</StrictMode>,
);
