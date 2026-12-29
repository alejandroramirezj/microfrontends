import { TripPlanner } from "./components/TripPlanner";

export function App() {
	const params = new URLSearchParams(window.location.search);
	const lang = params.get("lang") || undefined;
	const prompt = params.get("prompt") || undefined;
	if (typeof document !== "undefined") {
		document.documentElement.lang = lang?.toLowerCase().startsWith("es")
			? "es"
			: "en";
	}

	const basePath = window.location.pathname.startsWith("/alps2alps-ask")
		? `${window.location.origin}/alps2alps-ask`
		: window.location.origin;

	return (
		<main className="min-h-screen bg-[#F8FAFC]">
			<TripPlanner apiBaseUrl={basePath} lang={lang} prompt={prompt} />
		</main>
	);
}

export default App;
