import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { StravaWidget } from "./components/StravaWidget";
import "./index.css";

const params = new URLSearchParams(window.location.search);

createRoot(document.getElementById("root")!).render(
	<StrictMode>
		<main className="flex min-h-screen items-center justify-center bg-black p-6">
			<StravaWidget
				period={params.get("period") || undefined}
				sport={params.get("sport") || undefined}
				className="w-full"
			/>
		</main>
	</StrictMode>,
);
