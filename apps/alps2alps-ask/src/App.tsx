import { Alps2AlpsAskWidget } from "./components/Alps2AlpsAskWidget";

export function App() {
	const params = new URLSearchParams(window.location.search);
	const origin = params.get("origin") || undefined;
	const lang = params.get("lang") || undefined;
	const prompt = params.get("prompt") || undefined;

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
