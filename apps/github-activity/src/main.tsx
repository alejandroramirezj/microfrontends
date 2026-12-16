import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { GitHubActivityWidget } from "./components/GitHubActivityWidget";
import "./index.css";

const params = new URLSearchParams(window.location.search);

createRoot(document.getElementById("root")!).render(
	<StrictMode>
		<main className="flex min-h-screen items-center justify-center bg-black p-6">
			<GitHubActivityWidget
				user={params.get("user") || undefined}
				theme={params.get("theme") || undefined}
				lang={params.get("lang") || undefined}
				weeks={params.get("weeks") || undefined}
				className="w-full"
			/>
		</main>
	</StrictMode>,
);
