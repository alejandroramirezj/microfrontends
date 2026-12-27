export interface MicrofrontendItem {
	id: string;
	name: string;
	title: string;
	route: string;
	mfeName: string;
	standaloneUrl: string;
	/** Aspect ratio class for masonry alignment (e.g. aspect-[4/5], aspect-square, aspect-video) */
	aspectClass: string;
	/** Default attributes passed to <mfe-widget> in the Hub gallery */
	defaultParams?: Record<string, string>;
}

export const ROUTER_BASE_URL =
	import.meta.env.VITE_MFE_BASE_URL ||
	"https://microfrontends-router.alejandroramirez.workers.dev";

export const REPO_URL = "https://github.com/alejandroramirezj/microfrontends";

/**
 * Registro central de microfrontends.
 * Añade un objeto aquí y se renderizará automáticamente en el masonry usando Shadow DOM (sin iframes).
 */
export const MICROFRONTENDS: MicrofrontendItem[] = [
	{
		id: "profile",
		name: "mfe-profile",
		title: "Alejandro",
		route: "/profile",
		mfeName: "profile",
		standaloneUrl: `${ROUTER_BASE_URL}/profile`,
		aspectClass: "aspect-[4/5]",
	},
	{
		id: "ask",
		name: "mfe-ask",
		title: "Pregúntame",
		route: "/ask",
		mfeName: "ask",
		standaloneUrl: `${ROUTER_BASE_URL}/ask`,
		aspectClass: "aspect-[4/5]",
	},
	{
		id: "recetaspati-ask",
		name: "mfe-recetaspati-ask",
		title: "Pati Ask",
		route: "/recetaspati-ask",
		mfeName: "recetaspati-ask",
		standaloneUrl: `${ROUTER_BASE_URL}/recetaspati-ask`,
		aspectClass: "aspect-[4/5]",
	},
	{
		id: "alps2alps-ask",
		name: "mfe-alps2alps-ask",
		title: "Alps2Alps Ask",
		route: "/alps2alps-ask",
		mfeName: "alps2alps-ask",
		standaloneUrl: `${ROUTER_BASE_URL}/alps2alps-ask`,
		aspectClass: "aspect-[4/5]",
	},
	{
		id: "perretex",
		name: "mfe-perretex",
		title: "Perretex",
		route: "/perretex",
		mfeName: "perretex",
		standaloneUrl: `${ROUTER_BASE_URL}/perretex`,
		aspectClass: "aspect-[4/5]",
	},
	{
		id: "recetaspati",
		name: "mfe-recetaspati",
		title: "Recetas Pati",
		route: "/recetaspati",
		mfeName: "recetaspati",
		standaloneUrl: `${ROUTER_BASE_URL}/recetaspati`,
		aspectClass: "aspect-[4/5]",
	},
	{
		id: "wally",
		name: "mfe-wally",
		title: "Wally",
		route: "/wally",
		mfeName: "wally",
		standaloneUrl: `${ROUTER_BASE_URL}/wally`,
		aspectClass: "aspect-[4/5]",
	},
	{
		id: "clevergy-cards",
		name: "mfe-clevergy-cards",
		title: "Clevergy Cards",
		route: "/clevergy-cards",
		mfeName: "clevergy-cards",
		standaloneUrl: `${ROUTER_BASE_URL}/clevergy-cards`,
		aspectClass: "aspect-[4/5]",
	},
	{
		id: "alejandro-3d",
		name: "mfe-alejandro-3d",
		title: "Mosca 3D",
		route: "/alejandro-3d",
		mfeName: "alejandro-3d",
		standaloneUrl: `${ROUTER_BASE_URL}/alejandro-3d`,
		aspectClass: "aspect-[4/5]",
	},
	{
		id: "clevergy-game",
		name: "mfe-clevergy-game",
		title: "Clevergy Game",
		route: "/clevergy-game",
		mfeName: "clevergy-game",
		standaloneUrl: `${ROUTER_BASE_URL}/clevergy-game`,
		aspectClass: "aspect-[4/5]",
	},
	{
		id: "analytics",
		name: "mfe-analytics",
		title: "Visitas CF",
		route: "/analytics",
		mfeName: "analytics",
		standaloneUrl: `${ROUTER_BASE_URL}/analytics`,
		aspectClass: "aspect-[4/5]",
	},
	{
		id: "shrek",
		name: "mfe-shrek",
		title: "Fiesta Shrek",
		route: "/shrek",
		mfeName: "shrek",
		standaloneUrl: `${ROUTER_BASE_URL}/shrek`,
		aspectClass: "aspect-[4/5]",
	},
	{
		id: "github-activity",
		name: "mfe-github-activity",
		title: "GitHub",
		route: "/github-activity",
		mfeName: "github-activity",
		standaloneUrl: `${ROUTER_BASE_URL}/github-activity`,
		aspectClass: "aspect-[4/5]",
	},
	{
		id: "strava",
		name: "mfe-strava",
		title: "Strava",
		route: "/strava",
		mfeName: "strava",
		standaloneUrl: `${ROUTER_BASE_URL}/strava`,
		aspectClass: "aspect-[4/5]",
	},
	{
		id: "site-preview-both",
		name: "mfe-site-preview",
		title: "Site Preview (Desktop + Mobile)",
		route: "/site-preview",
		mfeName: "site-preview",
		standaloneUrl: `${ROUTER_BASE_URL}/site-preview?url=https://recetaspati.com&device=both`,
		aspectClass: "aspect-[16/10]",
		defaultParams: { url: "https://recetaspati.com", device: "both" },
	},
	{
		id: "site-preview-desktop",
		name: "mfe-site-preview",
		title: "Site Preview (Desktop)",
		route: "/site-preview",
		mfeName: "site-preview",
		standaloneUrl: `${ROUTER_BASE_URL}/site-preview?url=https://recetaspati.com&device=desktop`,
		aspectClass: "aspect-[16/11]",
		defaultParams: { url: "https://recetaspati.com", device: "desktop" },
	},
	{
		id: "site-preview-mobile",
		name: "mfe-site-preview",
		title: "Site Preview (Mobile)",
		route: "/site-preview",
		mfeName: "site-preview",
		standaloneUrl: `${ROUTER_BASE_URL}/site-preview?url=https://recetaspati.com&device=mobile`,
		aspectClass: "aspect-[9/19] max-w-[235px] mx-auto",
		defaultParams: { url: "https://recetaspati.com", device: "mobile" },
	},
	{
		id: "clevergy-carnets",
		name: "mfe-clevergy-carnets",
		title: "Carnets",
		route: "/clevergy-carnets",
		mfeName: "clevergy-carnets",
		standaloneUrl: `${ROUTER_BASE_URL}/clevergy-carnets`,
		aspectClass: "aspect-[5/4]",
	},
];
