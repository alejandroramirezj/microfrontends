// Tiny zero-dependency 8-bit chiptune Web Audio synthesizer (safe in all browsers)

class RetroSfx {
	private ctx: AudioContext | null = null;
	public enabled = false;

	private getContext(): AudioContext | null {
		if (!this.enabled || typeof window === "undefined") return null;
		try {
			if (!this.ctx) {
				const AudioCtx =
					window.AudioContext ||
					(window as unknown as { webkitAudioContext?: typeof AudioContext })
						.webkitAudioContext;
				if (!AudioCtx) return null;
				this.ctx = new AudioCtx();
			}
			if (this.ctx.state === "suspended") {
				void this.ctx.resume();
			}
			return this.ctx;
		} catch {
			return null;
		}
	}

	private tone(
		freqStart: number,
		freqEnd: number,
		duration: number,
		gainPeak = 0.08,
	) {
		const ctx = this.getContext();
		if (!ctx) return;
		try {
			const now = ctx.currentTime;
			const osc = ctx.createOscillator();
			const gain = ctx.createGain();
			osc.type = "square";
			osc.frequency.setValueAtTime(freqStart, now);
			osc.frequency.exponentialRampToValueAtTime(
				Math.max(40, freqEnd),
				now + duration,
			);
			gain.gain.setValueAtTime(gainPeak, now);
			gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
			osc.connect(gain);
			gain.connect(ctx.destination);
			osc.start(now);
			osc.stop(now + duration);
		} catch {
			// ignore audio errors
		}
	}

	jump() {
		this.tone(240, 580, 0.11, 0.07);
	}

	coffee() {
		this.tone(587, 880, 0.09, 0.07);
		setTimeout(() => this.tone(880, 1174, 0.11, 0.06), 70);
	}

	hit() {
		this.tone(220, 65, 0.24, 0.09);
	}

	click() {
		this.tone(520, 660, 0.05, 0.05);
	}
}

export const sfx = new RetroSfx();
