import { Alps2AlpsAskWidget } from "./components/Alps2AlpsAskWidget";
import { TripDossierPage } from "./components/TripDossierPage";

export function App() {
	const path = window.location.pathname;
	const params = new URLSearchParams(window.location.search);
	const origin = params.get("origin") || undefined;
	const lang = params.get("lang") || undefined;
	const prompt = params.get("prompt") || undefined;
	if (typeof document !== "undefined") {
		document.documentElement.lang = lang?.toLowerCase().startsWith("en")
			? "en"
			: "es";
	}

	const tripMatch = path.match(/(?:^|\/alps2alps-ask)\/trip\/([a-z0-9-]+)$/i);
	if (tripMatch) {
		return <TripDossierPage tripId={tripMatch[1]} />;
	}

	return (
		<main className="flex min-h-screen items-center justify-center bg-[#0b101b] p-6">
			<Alps2AlpsAskWidget
				apiBaseUrl={window.location.origin}
				origin={origin}
				lang={lang}
				prompt={prompt}
			/>
		</main>
	);
}

export default App;
