import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { AskWidget } from "./components/AskWidget";
import "./index.css";

const params = new URLSearchParams(window.location.search);

createRoot(document.getElementById("root")!).render(
	<StrictMode>
		<main className="flex min-h-screen items-center justify-center bg-black p-6">
			<AskWidget
				lang={params.get("lang") || undefined}
				placeholder={params.get("placeholder") || undefined}
				question={params.get("question") || undefined}
			/>
		</main>
	</StrictMode>,
);
