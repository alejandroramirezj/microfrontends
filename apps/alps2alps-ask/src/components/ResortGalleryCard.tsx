import { ChevronLeft, ChevronRight, Play } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { galleryPhotoSet } from "../lib/gallery";
import { youtubeEmbedUrl, youtubeThumbUrl } from "../lib/youtube";
import type { TripOptionCard } from "../types";

type SlideKind = "resort" | "pistes" | "apres" | "webcam";

interface GallerySlide {
	id: string;
	kind: SlideKind;
	image: string;
	videoId?: string;
}

interface ResortMediaResponse {
	photos?: Array<{ url?: string }>;
	videoId?: string | null;
}

export interface ResortGalleryCardProps {
	trip: TripOptionCard;
	apiBaseUrl: string;
	title: string;
	snowStat: string | null;
	labels: {
		prev: string;
		next: string;
		resort: string;
		pistes: string;
		apres: string;
		webcam: string;
		liveView: string;
		playVideo: string;
		km: string;
	};
}

function kindLabel(kind: SlideKind, labels: ResortGalleryCardProps["labels"]) {
	if (kind === "pistes") return labels.pistes;
	if (kind === "apres") return labels.apres;
	if (kind === "webcam") return labels.webcam;
	return labels.resort;
}

export function ResortGalleryCard({
	trip,
	apiBaseUrl,
	title,
	snowStat,
	labels,
}: ResortGalleryCardProps) {
	const trackRef = useRef<HTMLDivElement | null>(null);
	const [index, setIndex] = useState(0);
	const [playing, setPlaying] = useState(false);
	const [broken, setBroken] = useState<Record<string, true>>({});
	const [photos, setPhotos] = useState<string[]>([]);
	const [videoId, setVideoId] = useState("");

	useEffect(() => {
		let cancelled = false;
		setPhotos([]);
		setVideoId("");
		setBroken({});
		const params = new URLSearchParams({
			resort: trip.resortName,
			slug: trip.resortId,
		});
		if (trip.country) params.set("country", trip.country);
		(async () => {
			try {
				const res = await fetch(
					`${apiBaseUrl}/api/resort-media?${params.toString()}`,
				);
				if (!res.ok) throw new Error("resort media failed");
				const data = (await res.json()) as ResortMediaResponse;
				if (cancelled) return;
				const nextPhotos = galleryPhotoSet(
					(data.photos || []).map((photo) => photo.url),
				);
				setPhotos(nextPhotos);
				setVideoId(data.videoId || "");
			} catch {
				if (!cancelled) {
					setPhotos([]);
					setVideoId(trip.pistesVideoId || trip.apresSkiVideoId || "");
				}
			}
		})();
		return () => {
			cancelled = true;
		};
	}, [
		apiBaseUrl,
		trip.apresSkiVideoId,
		trip.country,
		trip.pistesVideoId,
		trip.resortId,
		trip.resortName,
	]);

	const slides = useMemo<GallerySlide[]>(() => {
		const next: GallerySlide[] = photos.map((image, idx) => ({
			id: `photo-${idx}`,
			kind: idx === 1 ? "pistes" : "resort",
			image,
		}));
		if (videoId) {
			next.push({
				id: "video",
				kind: trip.apresSkiVideoId && trip.apresSkiVideoId === videoId
					? "apres"
					: "pistes",
				image: youtubeThumbUrl(videoId),
				videoId,
			});
		}
		if (photos[0]) {
			next.push({
				id: "webcam",
				kind: "webcam",
				image: photos[0],
			});
		}
		return next;
	}, [photos, trip.apresSkiVideoId, videoId]);

	useEffect(() => {
		setIndex(0);
		setPlaying(false);
		trackRef.current?.scrollTo({ left: 0 });
	}, [trip.resortId]);

	function goTo(nextIndex: number) {
		const track = trackRef.current;
		if (!track || slides.length === 0) return;
		const clamped = (nextIndex + slides.length) % slides.length;
		const slide = track.children[clamped] as HTMLElement | undefined;
		slide?.scrollIntoView({ behavior: "smooth", inline: "start", block: "nearest" });
		setIndex(clamped);
		setPlaying(false);
	}

	function onScroll() {
		const track = trackRef.current;
		if (!track) return;
		const width = track.clientWidth || 1;
		const next = Math.round(track.scrollLeft / width);
		if (next !== index) {
			setIndex(next);
			setPlaying(false);
		}
	}

	const active = slides[index] || slides[0];

	return (
		<section
			data-mf="resort-gallery"
			data-resort-id={trip.resortId}
			className="flex h-full min-h-[280px] flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white"
		>
			<p className="px-3 pt-3 text-[11px] font-semibold tracking-[0.08em] text-[#64748B]">
				{title}
			</p>
			<div className="relative mt-2 min-h-0 flex-[1_1_68%]">
				<div
					ref={trackRef}
					className="alps-gallery flex h-full snap-x snap-mandatory overflow-x-auto"
					onScroll={onScroll}
					aria-roledescription="carousel"
					aria-label={trip.resortName}
				>
					{slides.map((slide, slideIndex) => {
						const failed = Boolean(broken[slide.id]);
						const showPlayer = playing && slide.videoId && slideIndex === index;
						return (
							<div
								key={slide.id}
								role="group"
								aria-roledescription="slide"
								aria-label={`${slideIndex + 1} / ${slides.length}`}
								className="relative h-full w-full shrink-0 snap-start"
							>
								{showPlayer && slide.videoId ? (
									<iframe
										title={trip.resortName}
										src={`${youtubeEmbedUrl(slide.videoId)}&autoplay=1`}
										className="h-full w-full"
										allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
										allowFullScreen
									/>
								) : failed ? (
									<div className="h-full w-full bg-[#E2E8F0]" />
								) : (
									<img
										src={slide.image}
										alt=""
										data-resort-photo={slide.kind === "webcam" ? undefined : "1"}
										className="h-full w-full object-cover"
										onError={() =>
											setBroken((prev) => ({
												...prev,
												[slide.id]: true,
											}))
										}
									/>
								)}
								<div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-[linear-gradient(to_top,rgba(15,23,42,0.55),transparent)]" />
								<span className="absolute left-3 top-3 rounded-full bg-black/65 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-md">
									{kindLabel(slide.kind, labels)}
									{slide.kind === "webcam" ? ` · ${labels.liveView}` : ""}
								</span>
								{slide.videoId && !showPlayer && (
									<button
										type="button"
										aria-label={labels.playVideo}
										onClick={() => setPlaying(true)}
										className="absolute left-1/2 top-1/2 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-black"
									>
										<Play className="h-4 w-4 fill-current" />
									</button>
								)}
							</div>
						);
					})}
				</div>
				<button
					type="button"
					aria-label={labels.prev}
					onClick={() => goTo(index - 1)}
					className="absolute left-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-[#0F172A]"
				>
					<ChevronLeft className="h-4 w-4" />
				</button>
				<button
					type="button"
					aria-label={labels.next}
					onClick={() => goTo(index + 1)}
					className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-[#0F172A]"
				>
					<ChevronRight className="h-4 w-4" />
				</button>
				<div className="absolute bottom-2 left-0 right-0 flex justify-center gap-1.5">
					{slides.map((slide, slideIndex) => (
						<button
							key={slide.id}
							type="button"
							aria-label={`${slideIndex + 1} / ${slides.length}`}
							aria-current={slideIndex === index ? "true" : undefined}
							onClick={() => goTo(slideIndex)}
							className={`flex h-6 min-w-6 items-center justify-center rounded-full ${
								slideIndex === index ? "bg-white/20" : ""
							}`}
						>
							<span
								className={`block rounded-full ${
									slideIndex === index ? "h-2 w-4 bg-white" : "h-2 w-2 bg-white/70"
								}`}
							/>
						</button>
					))}
				</div>
			</div>
			<div className="shrink-0 space-y-0.5 px-3 py-2.5">
				<p className="text-[15px] font-semibold text-[#0F172A]">{trip.resortName}</p>
				<p className="text-[12px] text-[#64748B]">
					{trip.minElevationM}–{trip.maxElevationM} m
					{trip.transfer.distanceKm
						? ` · ${Math.round(trip.transfer.distanceKm)} ${labels.km}`
						: ""}
					{` · ${trip.transfer.durationMinutes} min · ${trip.airportCode}`}
				</p>
				{snowStat && <p className="text-[12px] text-[#0F172A]">{snowStat}</p>}
				<p className="sr-only" role="status" aria-live="polite">
					{active ? kindLabel(active.kind, labels) : ""}
				</p>
			</div>
		</section>
	);
}
