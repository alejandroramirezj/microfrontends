export interface MicrofrontendItem {
	id: string;
	name: string;
	title: string;
	tagline: string;
	mfeName: string;
	standaloneUrl: string;
	/** Tailwind grid span classes to align smoothly in the Bento Grid */
	spanClass: string;
}

export const ROUTER_BASE_URL =
	import.meta.env.VITE_MFE_BASE_URL ||
	"https://microfrontends-router.alejandroramirez.workers.dev";

/**
 * Añade aquí cada nuevo microfrontend que crees.
 * Se alineará automáticamente en la rejilla Bento usando Shadow DOM (cero iframes).
 */
export const MICROFRONTENDS: MicrofrontendItem[] = [
	{
		id: "perretex",
		name: "mfe-perretex",
		title: "Perretex Random",
		tagline: "Perros reales con nombre, raza y edad en vivo.",
		mfeName: "perretex",
		standaloneUrl: `${ROUTER_BASE_URL}/perretex`,
		spanClass: "md:col-span-6 lg:col-span-5 md:row-span-2 min-h-[480px]",
	},
];
