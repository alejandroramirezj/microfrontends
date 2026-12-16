import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { ClevergyCarnetWidget } from "./components/ClevergyCarnetWidget";
import "./index.css";

const params = new URLSearchParams(window.location.search);

createRoot(document.getElementById("root")!).render(
	<StrictMode>
		<main className="flex min-h-screen items-center justify-center bg-black p-6">
			<ClevergyCarnetWidget
				person={params.get("person") || undefined}
				className="w-full"
			/>
		</main>
	</StrictMode>,
);
