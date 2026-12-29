import { ChevronLeft, ChevronRight, Play, Snowflake } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { formatCountryBadge } from "../lib/country";
import { formatTravelDuration } from "../lib/duration";
import {
	fetchResortPhotos,
	galleryPhotoSet,
	getCachedResortPhotos,
} from "../lib/gallery";
import { youtubeEmbedUrl, youtubeThumbUrl } from "../lib/youtube";
import type { TripOptionCard } from "../types";

type SlideKind = "resort" | "pistes" | "apres";

interface GallerySlide {
	id: string;
	kind: SlideKind;
	image: string;
	videoId?: string;
}

export interface ResortGalleryCardProps {
	trip: TripOptionCard;
	apiBaseUrl: string;
	snowStat: string | null;
	labels: {
		prev: string;
		next: string;
		resort: string;
		pistes: string;
		apres: string;
		playVideo: string;
		km: string;
		pistesLabel: string;
		fromAirport: string;
	};
}

function kindLabel(kind: SlideKind, labels: ResortGalleryCardProps["labels"]) {
	if (kind === "pistes") return labels.pistes;
	if (kind === "apres") return labels.apres;
	return labels.resort;
}

export function ResortGalleryCard({
	trip,
	apiBaseUrl,
	snowStat,
	labels,
}: ResortGalleryCardProps) {
	const trackRef = useRef<HTMLDivElement | null>(null);
	const [index, setIndex] = useState(0);
	const [playing, setPlaying] = useState(false);
	const [failedUrls, setFailedUrls] = useState<Record<string, true>>({});
	const [remotePhotos, setRemotePhotos] = useState<string[]>(
		() => getCachedResortPhotos(trip.resortId) ?? [],
	);
	const [loadingPhotos, setLoadingPhotos] = useState(
		() => !getCachedResortPhotos(trip.resortId)?.length,
	);

	useEffect(() => {
		let cancelled = false;
		const cached = getCachedResortPhotos(trip.resortId);
		setFailedUrls({});
		setIndex(0);
		setPlaying(false);
		trackRef.current?.scrollTo({ left: 0 });

		if (cached && cached.length > 0) {
			setRemotePhotos(cached);
			setLoadingPhotos(false);
			return;
		}

		setRemotePhotos([]);
		setLoadingPhotos(true);

		void fetchResortPhotos({
			apiBaseUrl,
			resort: trip.resortName,
			country: trip.country,
			slug: trip.resortId,
		}).then((urls) => {
			if (cancelled) return;
			setRemotePhotos(urls);
			setLoadingPhotos(false);
			setIndex(0);
			if (trackRef.current) {
				trackRef.current.scrollLeft = 0;
			}
		});

		return () => {
			cancelled = true;
		};
	}, [apiBaseUrl, trip.country, trip.resortId, trip.resortName]);

	const slides = useMemo<GallerySlide[]>(() => {
		if (loadingPhotos) return [];
		const photos = galleryPhotoSet(remotePhotos, trip.photoUrl).filter(
			(url) => !failedUrls[url],
		);
		const next: GallerySlide[] = photos.map((image, idx) => ({
			id: `${trip.resortId}-photo-${idx}`,
			kind: idx === 1 ? "pistes" : "resort",
			image,
		}));
		const videoId = trip.apresSkiVideoId || trip.pistesVideoId;
		if (videoId) {
			next.push({
				id: `${trip.resortId}-video`,
				kind: trip.apresSkiVideoId ? "apres" : "pistes",
				image: youtubeThumbUrl(videoId),
				videoId,
			});
		}
		return next;
	}, [
		failedUrls,
		loadingPhotos,
		remotePhotos,
		trip.apresSkiVideoId,
		trip.photoUrl,
		trip.pistesVideoId,
		trip.resortId,
	]);

	function goTo(nextIndex: number) {
		const track = trackRef.current;
		if (!track || slides.length === 0) return;
		const clamped = (nextIndex + slides.length) % slides.length;
		const slide = track.children[clamped] as HTMLElement | undefined;
		slide?.scrollIntoView({
			behavior: "smooth",
			inline: "start",
			block: "nearest",
		});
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
	const countryBadge = formatCountryBadge(trip.country);
	const totalPisteKm =
		trip.pisteKm ||
		(trip.slopes
			? trip.slopes.greenKm +
				trip.slopes.blueKm +
				trip.slopes.redKm +
				trip.slopes.blackKm
			: 0);
	const transferDuration = formatTravelDuration(trip.transfer.durationMinutes);

	return (
		<section
			data-mf="resort-gallery"
			data-resort-id={trip.resortId}
			className="flex h-full min-h-[290px] flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
		>
			<div className="relative min-h-[190px] flex-1 bg-[#F1F5F9]">
				{slides.length === 0 ? (
					<div className="flex h-full w-full animate-pulse items-center justify-center bg-[linear-gradient(135deg,#E2E8F0,#F8FAFC)] text-[12px] font-medium text-[#64748B]">
						{trip.resortName}
					</div>
				) : (
					<>
						<div
							ref={trackRef}
							className="alps-gallery flex h-full snap-x snap-mandatory overflow-x-auto"
							onScroll={onScroll}
							aria-roledescription="carousel"
							aria-label={trip.resortName}
						>
							{slides.map((slide, slideIndex) => {
								const showPlayer =
									playing && slide.videoId && slideIndex === index;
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
										) : (
											<img
												src={slide.image}
												alt={`${trip.resortName} · ${kindLabel(slide.kind, labels)}`}
												className="h-full w-full object-cover"
												onError={() => {
													if (!slide.videoId) {
														setFailedUrls((prev) => ({
															...prev,
															[slide.image]: true,
														}));
													}
												}}
											/>
										)}
										<div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-[linear-gradient(to_top,rgba(15,23,42,0.58),transparent)]" />
										<span className="absolute left-3 top-3 rounded-full border border-white/15 bg-black/60 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-md">
											{kindLabel(slide.kind, labels)}
										</span>
										{slide.videoId && !showPlayer && (
											<button
												type="button"
												aria-label={labels.playVideo}
												onClick={() => setPlaying(true)}
												className="absolute left-1/2 top-1/2 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white/95 text-[#0F172A] shadow-lg transition-transform hover:scale-105"
											>
												<Play className="ml-0.5 h-5 w-5 fill-current" />
											</button>
										)}
									</div>
								);
							})}
						</div>
						{slides.length > 1 && (
							<>
								<button
									type="button"
									aria-label={labels.prev}
									onClick={() => goTo(index - 1)}
									className="absolute left-2.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-white/85 text-[#0F172A] shadow-sm backdrop-blur-md transition-colors hover:bg-white"
								>
									<ChevronLeft className="h-4 w-4" />
								</button>
								<button
									type="button"
									aria-label={labels.next}
									onClick={() => goTo(index + 1)}
									className="absolute right-2.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-white/85 text-[#0F172A] shadow-sm backdrop-blur-md transition-colors hover:bg-white"
								>
									<ChevronRight className="h-4 w-4" />
								</button>
								<div className="absolute bottom-2.5 left-0 right-0 flex justify-center gap-1.5">
									{slides.map((slide, slideIndex) => (
										<button
											key={slide.id}
											type="button"
											aria-label={`${slideIndex + 1} / ${slides.length}`}
											aria-current={slideIndex === index ? "true" : undefined}
											onClick={() => goTo(slideIndex)}
											className="flex h-5 min-w-5 items-center justify-center rounded-full"
										>
											<span
												className={`block rounded-full transition-all ${
													slideIndex === index
														? "h-1.5 w-5 bg-white shadow-sm"
														: "h-1.5 w-1.5 bg-white/65"
												}`}
											/>
										</button>
									))}
								</div>
							</>
						)}
					</>
				)}
			</div>
			<div className="shrink-0 space-y-1 px-3.5 py-3">
				<div className="flex items-center justify-between gap-2">
					<p className="truncate text-[16px] font-semibold tracking-tight text-[#0F172A]">
						{trip.resortName}
					</p>
					{countryBadge && (
						<span className="shrink-0 rounded-full bg-[#F1F5F9] px-2 py-0.5 text-[11px] font-medium text-[#334155]">
							{countryBadge}
						</span>
					)}
				</div>
				<p className="text-[12px] text-[#475569] tabular-nums">
					{trip.minElevationM}–{trip.maxElevationM} m
					{totalPisteKm > 0
						? ` · ${totalPisteKm} ${labels.km} ${labels.pistesLabel}`
						: ""}
					{` · ${transferDuration} ${labels.fromAirport} ${trip.airportCode}`}
				</p>
				{snowStat && (
					<p className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#0F172A]">
						<Snowflake className="h-3.5 w-3.5 text-[#3185FA]" />
						<span>{snowStat}</span>
					</p>
				)}
				<p className="sr-only" role="status" aria-live="polite">
					{active ? kindLabel(active.kind, labels) : ""}
				</p>
			</div>
		</section>
	);
}
