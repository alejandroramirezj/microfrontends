import { SitePreviewWidget } from "./components/SitePreviewWidget";

export function App() {
	const params = new URLSearchParams(window.location.search);
	const url = params.get("url") || "https://recetaspati.com";
	const device = params.get("device") || "desktop";
	const view = params.get("view") || "landing";

	return (
		<div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center p-6">
			<div className="w-[380px] aspect-[4/5] rounded-[20px] overflow-hidden border border-white/10">
				<SitePreviewWidget
					apiBaseUrl={window.location.origin}
					url={url}
					device={device}
					view={view}
				/>
			</div>
		</div>
	);
}
export default App;
