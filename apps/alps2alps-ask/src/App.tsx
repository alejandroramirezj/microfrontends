import { TripPlanner } from "./components/TripPlanner";

export function App() {
	const params = new URLSearchParams(window.location.search);
	const origin = params.get("origin") || undefined;
	const lang = params.get("lang") || undefined;
	const prompt = params.get("prompt") || undefined;
	if (typeof document !== "undefined") {
		document.documentElement.lang = lang?.toLowerCase().startsWith("es")
			? "es"
			: "en";
	}

	return (
		<main className="min-h-screen bg-[#F8FAFC]">
			<TripPlanner
				apiBaseUrl={window.location.origin}
				origin={origin}
				lang={lang}
				prompt={prompt}
			/>
		</main>
	);
}

export default App;
