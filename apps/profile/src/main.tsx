import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { ProfileWidget } from "./components/ProfileWidget";
import "./index.css";

const params = new URLSearchParams(window.location.search);

createRoot(document.getElementById("root")!).render(
	<StrictMode>
		<main className="flex min-h-screen items-center justify-center bg-black p-6">
			<ProfileWidget lang={params.get("lang") || undefined} />
		</main>
	</StrictMode>,
);
