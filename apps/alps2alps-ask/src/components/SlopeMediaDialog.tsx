import { ExternalLink, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { youtubeEmbedUrl, youtubeThumbUrl } from "../lib/youtube";

export type SlopeMediaKind = "pistes" | "apres" | "webcam";

export function SlopeMediaDialog({
	open,
	kind,
	title,
	videoId,
	webcamUrl,
	lang,
	onClose,
}: {
	open: boolean;
	kind: SlopeMediaKind;
	title: string;
	videoId?: string;
	webcamUrl?: string;
	lang: "es" | "en";
	onClose: () => void;
}) {
	const dialogRef = useRef<HTMLDialogElement | null>(null);
	const isEn = lang === "en";

	useEffect(() => {
		const dialog = dialogRef.current;
		if (!dialog) return;
		if (open && !dialog.open) dialog.showModal();
		else if (!open && dialog.open) dialog.close();
	}, [open]);

	const heading =
		kind === "webcam"
			? isEn
				? `${title} live webcam`
				: `Webcam en vivo · ${title}`
			: kind === "apres"
				? isEn
					? `${title} après-ski`
					: `Après-ski · ${title}`
				: isEn
					? `${title} slopes`
					: `Pistas · ${title}`;

	return (
		<dialog
			ref={dialogRef}
			aria-labelledby="alps-media-title"
			onCancel={(e) => {
				e.preventDefault();
				e.stopPropagation();
				onClose();
			}}
			onClose={onClose}
			onClick={(e) => {
				if (e.target === dialogRef.current) onClose();
			}}
			className="m-auto w-[min(860px,94vw)] overflow-hidden rounded-[20px] border border-[var(--mfe-border,rgba(255,255,255,0.14))] bg-[var(--mfe-surface,#141414)] p-0 text-[var(--mfe-fg,#ffffff)] backdrop:bg-black/80"
		>
			<div className="flex items-center justify-between gap-3 border-b border-[var(--mfe-border,rgba(255,255,255,0.1))] px-4 py-3">
				<h2 id="alps-media-title" className="truncate text-[14px] font-semibold">
					{heading}
				</h2>
				<button
					type="button"
					onClick={onClose}
					aria-label={isEn ? "Close preview" : "Cerrar vista previa"}
					className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[var(--mfe-border,rgba(255,255,255,0.12))] bg-[var(--mfe-surface-subtle,rgba(255,255,255,0.06))]"
				>
					<X className="h-4 w-4" />
				</button>
			</div>
			<div className="space-y-3 p-4">
				{kind !== "webcam" && videoId ? (
					<div className="overflow-hidden rounded-xl bg-black">
						<iframe
							title={heading}
							src={youtubeEmbedUrl(videoId)}
							className="aspect-video w-full"
							allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
							allowFullScreen
							loading="lazy"
						/>
					</div>
				) : null}

				{kind === "webcam" && webcamUrl ? (
					<div className="space-y-3">
						{videoId ? (
							<img
								src={youtubeThumbUrl(videoId)}
								alt={heading}
								className="aspect-video w-full rounded-xl object-cover"
							/>
						) : null}
						<p className="text-[12.5px] leading-relaxed text-[var(--mfe-fg-muted,rgba(255,255,255,0.72))]">
							{isEn
								? "Official resort webcams often block embedding. Open the live page to see current slope conditions before the group votes."
								: "Las webcams oficiales suelen bloquear el embed. Abre la página en vivo para ver el estado actual de pistas antes de votar."}
						</p>
						<iframe
							title={heading}
							src={webcamUrl}
							className="h-[min(420px,55dvh)] w-full rounded-xl border border-[var(--mfe-border,rgba(255,255,255,0.1))] bg-black"
							loading="lazy"
							referrerPolicy="no-referrer"
						/>
						<a
							href={webcamUrl}
							target="_blank"
							rel="noreferrer"
							className="inline-flex items-center gap-1 rounded-full bg-[#3185FA] px-3 py-1.5 text-[12px] font-semibold text-white"
						>
							<span>{isEn ? "Open official webcam" : "Abrir webcam oficial"}</span>
							<ExternalLink className="h-3.5 w-3.5" />
						</a>
					</div>
				) : null}

				{kind !== "webcam" && !videoId ? (
					<p className="text-[12.5px] text-[var(--mfe-fg-muted,rgba(255,255,255,0.72))]">
						{isEn
							? "No curated playable video for this resort yet. Use the live webcam to inspect the slopes."
							: "Aún no hay un vídeo reproducible curado para esta estación. Usa la webcam en vivo para ver las pistas."}
					</p>
				) : null}
			</div>
		</dialog>
	);
}
