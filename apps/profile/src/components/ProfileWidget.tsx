import { ArrowUpRight } from "lucide-react";
import { cn } from "../lib/utils";

const AVATAR_URL =
	"https://media.alerami.com/assets/home-intro/intro-1787041643802.webp";

const COPY = {
	es: {
		role: "Product Builder",
		bio: "Convierto problemas reales en productos que la gente usa de verdad.",
		githubLabel: "GitHub",
		gmailLabel: "Gmail",
		linkedinLabel: "LinkedIn",
	},
	en: {
		role: "Product Builder",
		bio: "I turn real problems into products people actually use.",
		githubLabel: "GitHub",
		gmailLabel: "Gmail",
		linkedinLabel: "LinkedIn",
	},
} as const;

export interface ProfileWidgetProps {
	embedded?: boolean;
	lang?: string;
	className?: string;
}

function GitHubIcon() {
	return (
		<svg
			viewBox="0 0 24 24"
			fill="currentColor"
			className="size-3.5 shrink-0"
			aria-hidden="true"
		>
			<path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z" />
		</svg>
	);
}

function GmailIcon() {
	return (
		<svg
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			strokeWidth="1.9"
			strokeLinecap="round"
			strokeLinejoin="round"
			className="size-3.5 shrink-0"
			aria-hidden="true"
		>
			<rect width="20" height="16" x="2" y="4" rx="2.5" />
			<path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
		</svg>
	);
}

function LinkedInIcon() {
	return (
		<svg
			viewBox="0 0 24 24"
			fill="currentColor"
			className="size-3.5 shrink-0"
			aria-hidden="true"
		>
			<path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77Z" />
		</svg>
	);
}

export function ProfileWidget({
	embedded = false,
	lang,
	className,
}: ProfileWidgetProps) {
	const locale = lang?.toLowerCase().startsWith("en") ? "en" : "es";
	const t = COPY[locale];

	const links = [
		{
			label: t.githubLabel,
			href: "https://github.com/alejandroramirezj",
			icon: <GitHubIcon />,
			external: true,
		},
		{
			label: t.gmailLabel,
			href: "mailto:alejandroramirezj95@gmail.com",
			icon: <GmailIcon />,
			external: false,
		},
		{
			label: t.linkedinLabel,
			href: "https://www.linkedin.com/in/alejandro-ramirez-jimenez/",
			icon: <LinkedInIcon />,
			external: true,
		},
	];

	return (
		<article
			className={cn(
				"group relative flex w-full flex-col overflow-hidden select-none",
				"bg-[var(--mfe-surface,#141414)] text-[var(--mfe-fg,#ffffff)]",
				embedded
					? "h-full"
					: "aspect-[4/5] max-w-[360px] rounded-[24px] border border-[var(--mfe-border,rgba(255,255,255,0.1))]",
				className,
			)}
		>
			{/* Portrait */}
			<div className="relative min-h-0 flex-1 overflow-hidden bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.06))]">
				<img
					src={AVATAR_URL}
					alt="Alejandro Ramírez"
					loading="eager"
					decoding="async"
					className="h-full w-full object-cover object-top transition-transform duration-500 ease-out group-hover:scale-[1.03]"
				/>
				<div
					className="pointer-events-none absolute inset-x-0 bottom-0 h-20"
					style={{
						background:
							"linear-gradient(to top, var(--mfe-surface, #141414) 0%, transparent 100%)",
					}}
				/>
			</div>

			{/* Bio & Social Links */}
			<div className="relative z-10 flex shrink-0 flex-col gap-3 px-4 pb-4 pt-1">
				<div className="space-y-1">
					<div className="flex items-center justify-between gap-2">
						<a
							href="https://alerami.com"
							target="_blank"
							rel="noreferrer"
							className="inline-flex items-center gap-1 text-[16px] font-semibold tracking-tight text-[var(--mfe-fg,#ffffff)] transition-opacity hover:opacity-80"
						>
							<span>Alejandro Ramírez</span>
							<ArrowUpRight className="size-3.5 text-[var(--mfe-fg-muted,rgba(255,255,255,0.55))]" />
						</a>
					</div>
					<p className="text-[12px] font-medium text-[var(--mfe-fg-muted,rgba(255,255,255,0.55))]">
						{t.role} · alerami.com
					</p>
				</div>

				<p className="text-[13px] leading-[1.45] text-[var(--mfe-fg,#ffffff)]/85">
					{t.bio}
				</p>

				<div className="grid grid-cols-3 gap-2 pt-0.5">
					{links.map((item) => (
						<a
							key={item.label}
							href={item.href}
							target={item.external ? "_blank" : undefined}
							rel={item.external ? "noreferrer" : undefined}
							aria-label={item.label}
							className={cn(
								"inline-flex h-9 items-center justify-center gap-1.5 rounded-xl px-2 text-[12px] font-medium transition-colors duration-150",
								"border border-[var(--mfe-border,rgba(255,255,255,0.1))]",
								"bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.07))] text-[var(--mfe-fg,#ffffff)]",
								"hover:border-transparent hover:bg-[var(--mfe-btn-bg,#ffffff)] hover:text-[var(--mfe-btn-fg,#000000)]",
							)}
						>
							{item.icon}
							<span className="truncate">{item.label}</span>
						</a>
					))}
				</div>
			</div>
		</article>
	);
}
