import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { AnalyticsWidget } from "./components/AnalyticsWidget";
import "./index.css";

const params = new URLSearchParams(window.location.search);

createRoot(document.getElementById("root")!).render(
	<StrictMode>
		<main className="flex min-h-screen items-center justify-center bg-black p-6">
			<AnalyticsWidget
				site={params.get("site") || undefined}
				period={params.get("period") || undefined}
				theme={params.get("theme") || undefined}
				showSites={params.get("show-sites") === "true"}
				className="w-full"
			/>
		</main>
	</StrictMode>,
);
