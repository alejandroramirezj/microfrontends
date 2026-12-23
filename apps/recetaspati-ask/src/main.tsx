import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RecetasPatiAskWidget } from "./components/RecetasPatiAskWidget";
import "./index.css";

const params = new URLSearchParams(window.location.search);

createRoot(document.getElementById("root")!).render(
	<StrictMode>
		<main className="flex min-h-screen items-center justify-center bg-[#FAF7F2] p-6">
			<div className="w-full max-w-[760px]">
				<RecetasPatiAskWidget
					layout="compact"
					lang={params.get("lang") || undefined}
					question={params.get("question") || undefined}
				/>
			</div>
		</main>
	</StrictMode>,
);
