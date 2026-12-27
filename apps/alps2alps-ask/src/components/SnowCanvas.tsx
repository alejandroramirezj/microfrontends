import { useEffect, useRef } from "react";

interface SnowCanvasProps {
	enabled?: boolean;
	density?: "card" | "modal";
	theme?: string;
	className?: string;
}

interface Flake {
	x: number;
	y: number;
	r: number;
	layer: 0 | 1 | 2;
	vy: number;
	vx: number;
	phase: number;
	swayAmp: number;
	swaySpeed: number;
	alpha: number;
}

function isLightSurface(el: HTMLElement | null, theme?: string): boolean {
	if (theme === "light") return true;
	if (theme === "dark") return false;
	if (!el || typeof window === "undefined") return false;
	try {
		const bg = getComputedStyle(el).getPropertyValue("--mfe-surface").trim();
		if (bg.startsWith("#")) {
			const hex = bg.slice(1);
			const full =
				hex.length === 3
					? hex
							.split("")
							.map((c) => c + c)
							.join("")
					: hex.slice(0, 6);
			const r = Number.parseInt(full.slice(0, 2), 16);
			const g = Number.parseInt(full.slice(2, 4), 16);
			const b = Number.parseInt(full.slice(4, 6), 16);
			if (!Number.isNaN(r + g + b)) {
				return 0.299 * r + 0.587 * g + 0.114 * b > 165;
			}
		}
		return document.documentElement.classList.contains("light");
	} catch {
		return false;
	}
}

/**
 * Lightweight 60fps 2D Canvas snowfall with 3 parallax depth layers,
 * organic sinusoidal wind drift, and subtle interactive cursor breeze.
 */
export function SnowCanvas({
	enabled = true,
	density = "modal",
	theme,
	className = "",
}: SnowCanvasProps) {
	const canvasRef = useRef<HTMLCanvasElement | null>(null);

	useEffect(() => {
		if (!enabled) return;
		const canvas = canvasRef.current;
		if (!canvas) return;

		if (
			typeof window !== "undefined" &&
			window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
		) {
			return;
		}

		const ctx = canvas.getContext("2d");
		if (!ctx) return;

		let rafId = 0;
		let width = 0;
		let height = 0;
		const dpr = Math.min(window.devicePixelRatio || 1, 2);

		const pointer = { x: -9999, y: -9999, active: false };
		const parent = canvas.parentElement;

		const count = density === "modal" ? 72 : 34;
		const flakes: Flake[] = [];

		function seedFlake(randomY: boolean): Flake {
			const roll = Math.random();
			const layer: 0 | 1 | 2 = roll < 0.45 ? 0 : roll < 0.82 ? 1 : 2;
			const r =
				layer === 0
					? 0.9 + Math.random() * 0.8
					: layer === 1
						? 1.5 + Math.random() * 1.1
						: 2.3 + Math.random() * 1.4;
			const vy =
				layer === 0
					? 0.22 + Math.random() * 0.22
					: layer === 1
						? 0.45 + Math.random() * 0.35
						: 0.78 + Math.random() * 0.5;
			const alpha =
				layer === 0
					? 0.22 + Math.random() * 0.18
					: layer === 1
						? 0.38 + Math.random() * 0.24
						: 0.58 + Math.random() * 0.28;
			return {
				x: Math.random() * Math.max(width, 320),
				y: randomY ? Math.random() * Math.max(height, 320) : -8 - Math.random() * 24,
				r,
				layer,
				vy,
				vx: (Math.random() - 0.5) * 0.18,
				phase: Math.random() * Math.PI * 2,
				swayAmp: layer === 0 ? 0.18 : layer === 1 ? 0.34 : 0.5,
				swaySpeed: 0.008 + Math.random() * 0.014,
				alpha,
			};
		}

		function resize() {
			if (!canvas || !parent) return;
			const rect = parent.getBoundingClientRect();
			width = Math.max(1, Math.floor(rect.width));
			height = Math.max(1, Math.floor(rect.height));
			canvas.width = Math.floor(width * dpr);
			canvas.height = Math.floor(height * dpr);
			ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
			if (flakes.length === 0) {
				for (let i = 0; i < count; i++) flakes.push(seedFlake(true));
			}
		}

		const ro = new ResizeObserver(resize);
		if (parent) ro.observe(parent);
		resize();

		function onPointerMove(e: PointerEvent) {
			if (!canvas) return;
			const rect = canvas.getBoundingClientRect();
			pointer.x = e.clientX - rect.left;
			pointer.y = e.clientY - rect.top;
			pointer.active =
				pointer.x >= 0 &&
				pointer.x <= rect.width &&
				pointer.y >= 0 &&
				pointer.y <= rect.height;
		}
		function onPointerLeave() {
			pointer.active = false;
		}

		parent?.addEventListener("pointermove", onPointerMove, { passive: true });
		parent?.addEventListener("pointerleave", onPointerLeave);

		let tick = 0;
		function frame() {
			if (!ctx) return;
			tick += 1;
			ctx.clearRect(0, 0, width, height);

			const light = isLightSurface(parent, theme);

			for (let i = 0; i < flakes.length; i++) {
				const f = flakes[i];
				f.phase += f.swaySpeed;
				let dx = f.vx + Math.sin(f.phase) * f.swayAmp;
				let dy = f.vy;

				// Subtle cursor breeze repulsion
				if (pointer.active) {
					const distX = f.x - pointer.x;
					const distY = f.y - pointer.y;
					const distSq = distX * distX + distY * distY;
					const radius = density === "modal" ? 115 : 75;
					if (distSq < radius * radius && distSq > 4) {
						const dist = Math.sqrt(distSq);
						const force = ((radius - dist) / radius) * (f.layer + 1) * 0.55;
						dx += (distX / dist) * force;
						dy += (distY / dist) * force * 0.35;
					}
				}

				f.x += dx;
				f.y += dy;

				if (f.y > height + 10) {
					flakes[i] = seedFlake(false);
					continue;
				}
				if (f.x < -12) f.x = width + 10;
				else if (f.x > width + 12) f.x = -10;

				const color = light
					? f.layer === 2
						? `rgba(49, 133, 250, ${(f.alpha * 0.42).toFixed(2)})`
						: `rgba(100, 145, 215, ${(f.alpha * 0.34).toFixed(2)})`
					: f.layer === 2
						? `rgba(225, 240, 255, ${f.alpha.toFixed(2)})`
						: `rgba(255, 255, 255, ${(f.alpha * 0.85).toFixed(2)})`;

				ctx.beginPath();
				ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
				ctx.fillStyle = color;
				ctx.fill();
			}

			// Keep subtle frame rate gentle when tab is visible
			if (tick % 1 === 0) {
				rafId = window.requestAnimationFrame(frame);
			}
		}

		rafId = window.requestAnimationFrame(frame);

		return () => {
			window.cancelAnimationFrame(rafId);
			ro.disconnect();
			parent?.removeEventListener("pointermove", onPointerMove);
			parent?.removeEventListener("pointerleave", onPointerLeave);
		};
	}, [enabled, density, theme]);

	if (!enabled) return null;

	return (
		<canvas
			ref={canvasRef}
			aria-hidden="true"
			className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
		/>
	);
}
