import { sfx } from "./sfx";

export const SCREEN_W = 240;
export const SCREEN_H = 150;
const GROUND_Y = 126;

// Authentic DMG-01 4-shade LCD palette
const COL_BG = "#9bbc0f";
const COL_LIGHT = "#8bac0f";
const COL_MID = "#306230";
const COL_DARK = "#0f380f";

export const CHARACTERS = [
	"ALEJANDRO",
	"JUAN",
	"MACA",
	"ANA",
	"GONZALO",
	"JESUS",
	"SILVIA",
] as const;

export type GameStatus = "title" | "playing" | "paused" | "gameover";

interface Obstacle {
	x: number;
	y: number;
	w: number;
	h: number;
	kind: "bug" | "datadis" | "alert";
}

interface Collectible {
	x: number;
	y: number;
	taken: boolean;
}

interface FloatingPopup {
	x: number;
	y: number;
	text: string;
	life: number;
}

const HI_KEY = "clevergy-gb-hi-v1";

function readHighScore(): number {
	try {
		const raw = window.localStorage.getItem(HI_KEY);
		const n = raw ? Number(raw) : 0;
		return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
	} catch {
		return 0;
	}
}

function saveHighScore(score: number) {
	try {
		window.localStorage.setItem(HI_KEY, String(Math.floor(score)));
	} catch {
		// ignore private mode errors
	}
}

export class OfficeRunEngine {
	public status: GameStatus = "title";
	public charIndex = 0;
	public score = 0;
	public hiScore = readHighScore();

	private playerX = 34;
	private playerY = GROUND_Y;
	private playerVy = 0;
	private isDucking = false;
	private speed = 104;
	private runTimer = 0;
	private bgScroll = 0;
	private spawnTimer = 1.1;
	private coffeeTimer = 2.4;

	private obstacles: Obstacle[] = [];
	private coffees: Collectible[] = [];
	private popups: FloatingPopup[] = [];

	private onStatusChange?: (status: GameStatus) => void;

	constructor(onStatusChange?: (status: GameStatus) => void) {
		this.onStatusChange = onStatusChange;
	}

	private setStatus(next: GameStatus) {
		this.status = next;
		this.onStatusChange?.(next);
	}

	public nextCharacter(dir: 1 | -1) {
		this.charIndex =
			(this.charIndex + dir + CHARACTERS.length) % CHARACTERS.length;
		sfx.click();
	}

	public start() {
		this.score = 0;
		this.playerY = GROUND_Y;
		this.playerVy = 0;
		this.isDucking = false;
		this.speed = 104;
		this.runTimer = 0;
		this.spawnTimer = 0.9;
		this.coffeeTimer = 2.0;
		this.obstacles = [];
		this.coffees = [];
		this.popups = [];
		sfx.click();
		this.setStatus("playing");
	}

	public togglePause() {
		if (this.status === "playing") {
			this.setStatus("paused");
		} else if (this.status === "paused") {
			this.setStatus("playing");
		} else {
			this.start();
		}
	}

	public jump() {
		if (this.status === "title" || this.status === "gameover") {
			this.start();
			return;
		}
		if (this.status === "paused") {
			this.setStatus("playing");
			return;
		}
		if (this.playerY >= GROUND_Y - 1) {
			this.playerVy = -268;
			this.isDucking = false;
			sfx.jump();
		}
	}

	public setDuck(active: boolean) {
		if (this.status !== "playing") return;
		this.isDucking = active;
		if (active && this.playerY < GROUND_Y) {
			// Fast-fall in mid-air
			this.playerVy = Math.max(this.playerVy, 190);
		}
	}

	public update(rawDt: number) {
		if (this.status !== "playing") return;
		// Clamp dt to 50ms so tab switches never break physics
		const dt = Math.min(0.05, Math.max(0, rawDt));

		this.runTimer += dt;
		this.speed = Math.min(205, 104 + this.score * 0.085);
		this.score += dt * 14;
		this.bgScroll = (this.bgScroll + this.speed * 0.3 * dt) % 48;

		// Player physics
		this.playerVy += 740 * dt;
		this.playerY += this.playerVy * dt;
		if (this.playerY > GROUND_Y) {
			this.playerY = GROUND_Y;
			this.playerVy = 0;
		}

		// Spawn obstacles
		this.spawnTimer -= dt;
		if (this.spawnTimer <= 0) {
			const roll = Math.random();
			if (roll < 0.45) {
				this.obstacles.push({
					x: SCREEN_W + 10,
					y: GROUND_Y - 16,
					w: 16,
					h: 16,
					kind: "bug",
				});
			} else if (roll < 0.78) {
				this.obstacles.push({
					x: SCREEN_W + 10,
					y: GROUND_Y - 22,
					w: 18,
					h: 22,
					kind: "datadis",
				});
			} else {
				// Overhead @ALL alert: duck under or jump early
				this.obstacles.push({
					x: SCREEN_W + 10,
					y: GROUND_Y - 31,
					w: 22,
					h: 12,
					kind: "alert",
				});
			}
			const minGap = Math.max(0.75, 1.38 - (this.speed - 104) * 0.0045);
			this.spawnTimer = minGap + Math.random() * 0.55;
		}

		// Spawn coffee bonuses
		this.coffeeTimer -= dt;
		if (this.coffeeTimer <= 0) {
			this.coffees.push({
				x: SCREEN_W + 14,
				y: GROUND_Y - (Math.random() < 0.5 ? 24 : 42),
				taken: false,
			});
			this.coffeeTimer = 2.3 + Math.random() * 1.6;
		}

		// Move obstacles & check collisions
		const pH = this.isDucking && this.playerY >= GROUND_Y - 1 ? 13 : 21;
		const pW = 12;
		const pLeft = this.playerX + 2;
		const pRight = pLeft + pW - 2;
		const pTop = this.playerY - pH + 2;
		const pBottom = this.playerY - 1;

		for (const obs of this.obstacles) {
			obs.x -= this.speed * dt;
			if (
				pRight > obs.x + 2 &&
				pLeft < obs.x + obs.w - 2 &&
				pBottom > obs.y + 2 &&
				pTop < obs.y + obs.h - 2
			) {
				sfx.hit();
				if (Math.floor(this.score) > this.hiScore) {
					this.hiScore = Math.floor(this.score);
					saveHighScore(this.hiScore);
				}
				this.setStatus("gameover");
				return;
			}
		}
		this.obstacles = this.obstacles.filter((o) => o.x + o.w > -10);

		// Move coffees & collect
		for (const c of this.coffees) {
			c.x -= this.speed * dt;
			if (
				!c.taken &&
				pRight > c.x &&
				pLeft < c.x + 10 &&
				pBottom > c.y &&
				pTop < c.y + 10
			) {
				c.taken = true;
				this.score += 25;
				sfx.coffee();
				this.popups.push({ x: c.x, y: c.y, text: "+25", life: 0.65 });
			}
		}
		this.coffees = this.coffees.filter((c) => !c.taken && c.x > -14);

		// Update popups
		for (const p of this.popups) {
			p.y -= 24 * dt;
			p.life -= dt;
		}
		this.popups = this.popups.filter((p) => p.life > 0);
	}

	public render(ctx: CanvasRenderingContext2D) {
		// Background LCD olive fill
		ctx.fillStyle = COL_BG;
		ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);

		// Subtle office window skyline in parallax
		ctx.fillStyle = COL_LIGHT;
		for (let i = -1; i < 7; i++) {
			const bx = Math.floor(i * 48 - this.bgScroll);
			ctx.fillRect(bx + 4, 62, 22, GROUND_Y - 62);
			ctx.fillRect(bx + 28, 78, 16, GROUND_Y - 78);
			// Tiny office windows
			ctx.fillStyle = COL_BG;
			ctx.fillRect(bx + 8, 70, 4, 4);
			ctx.fillRect(bx + 16, 70, 4, 4);
			ctx.fillRect(bx + 8, 82, 4, 4);
			ctx.fillRect(bx + 16, 82, 4, 4);
			ctx.fillStyle = COL_LIGHT;
		}

		// Ground line + floor ticks
		ctx.fillStyle = COL_DARK;
		ctx.fillRect(0, GROUND_Y, SCREEN_W, 2);
		ctx.fillStyle = COL_MID;
		for (let x = -Math.floor(this.bgScroll * 2) % 16; x < SCREEN_W; x += 16) {
			ctx.fillRect(x, GROUND_Y + 5, 6, 2);
		}

		// HUD bar
		ctx.fillStyle = COL_DARK;
		ctx.font = "bold 9px monospace";
		ctx.textBaseline = "top";
		ctx.textAlign = "left";
		ctx.fillText(CHARACTERS[this.charIndex], 8, 6);
		ctx.textAlign = "right";
		const scoreStr = String(Math.floor(this.score)).padStart(4, "0");
		const hiStr = String(this.hiScore).padStart(4, "0");
		ctx.fillText(`HI ${hiStr}  ${scoreStr}`, SCREEN_W - 8, 6);

		// Draw coffees
		for (const c of this.coffees) {
			const cx = Math.floor(c.x);
			const cy = Math.floor(c.y);
			ctx.fillStyle = COL_DARK;
			ctx.fillRect(cx + 1, cy + 3, 7, 7);
			ctx.fillRect(cx + 8, cy + 4, 2, 4);
			ctx.fillStyle = COL_BG;
			ctx.fillRect(cx + 2, cy + 4, 5, 5);
			ctx.fillStyle = COL_MID;
			ctx.fillRect(cx + 2, cy, 2, 2);
			ctx.fillRect(cx + 5, cy - 1, 2, 2);
		}

		// Draw obstacles
		for (const o of this.obstacles) {
			const ox = Math.floor(o.x);
			const oy = Math.floor(o.y);
			if (o.kind === "bug") {
				ctx.fillStyle = COL_DARK;
				ctx.fillRect(ox + 2, oy + 4, 12, 10);
				ctx.fillRect(ox, oy + 6, 2, 2);
				ctx.fillRect(ox + 14, oy + 6, 2, 2);
				ctx.fillRect(ox, oy + 11, 2, 2);
				ctx.fillRect(ox + 14, oy + 11, 2, 2);
				ctx.fillRect(ox + 4, oy + 1, 2, 3);
				ctx.fillRect(ox + 10, oy + 1, 2, 3);
				ctx.fillStyle = COL_BG;
				ctx.fillRect(ox + 5, oy + 7, 2, 2);
				ctx.fillRect(ox + 9, oy + 7, 2, 2);
			} else if (o.kind === "datadis") {
				ctx.fillStyle = COL_DARK;
				ctx.fillRect(ox, oy, o.w, o.h);
				ctx.fillStyle = COL_LIGHT;
				ctx.fillRect(ox + 2, oy + 2, o.w - 4, o.h - 4);
				ctx.fillStyle = COL_DARK;
				ctx.font = "bold 7px monospace";
				ctx.textAlign = "center";
				ctx.fillText("500", ox + o.w / 2, oy + 7);
			} else {
				// Flying @ALL Slack alert
				ctx.fillStyle = COL_DARK;
				ctx.fillRect(ox, oy, o.w, o.h);
				ctx.fillStyle = COL_BG;
				ctx.font = "bold 7px monospace";
				ctx.textAlign = "center";
				ctx.fillText("@ALL", ox + o.w / 2, oy + 2);
			}
		}

		// Draw player sprite
		this.drawPlayer(ctx);

		// Draw +25 popups
		ctx.fillStyle = COL_DARK;
		ctx.font = "bold 8px monospace";
		ctx.textAlign = "center";
		for (const p of this.popups) {
			ctx.fillText(p.text, Math.floor(p.x), Math.floor(p.y));
		}

		// Overlays for Title / Paused / Game Over
		if (this.status === "title") {
			this.drawOverlayBox(
				ctx,
				"CLEVERGY RUN",
				`< ${CHARACTERS[this.charIndex]} >`,
				"PRESS A / START",
			);
		} else if (this.status === "paused") {
			this.drawOverlayBox(ctx, "PAUSED", "PRESS START", "TO RESUME");
		} else if (this.status === "gameover") {
			this.drawOverlayBox(
				ctx,
				"DEPLOY BROKEN!",
				`SCORE ${scoreStr}`,
				"PRESS A TO RETRY",
			);
		}
	}

	private drawPlayer(ctx: CanvasRenderingContext2D) {
		const px = Math.floor(this.playerX);
		const py = Math.floor(this.playerY);
		const legPhase =
			this.status === "playing" && this.playerY >= GROUND_Y - 1
				? Math.floor(this.runTimer * 12) % 2
				: 0;

		ctx.fillStyle = COL_DARK;
		if (this.isDucking && this.playerY >= GROUND_Y - 1) {
			// Crouching sprite
			ctx.fillRect(px, py - 12, 16, 8);
			ctx.fillStyle = COL_BG;
			ctx.fillRect(px + 11, py - 10, 2, 2);
			ctx.fillStyle = COL_DARK;
			ctx.fillRect(px + 2, py - 4, 4, 4);
			ctx.fillRect(px + 10, py - 4, 4, 4);
		} else {
			// Head + cap
			ctx.fillRect(px + 2, py - 21, 10, 7);
			ctx.fillRect(px + 1, py - 22, 12, 2);
			// Eye
			ctx.fillStyle = COL_BG;
			ctx.fillRect(px + 9, py - 19, 2, 2);
			// Torso
			ctx.fillStyle = COL_DARK;
			ctx.fillRect(px + 3, py - 14, 8, 8);
			// Legs
			if (legPhase === 0) {
				ctx.fillRect(px + 3, py - 6, 3, 6);
				ctx.fillRect(px + 8, py - 6, 3, 4);
			} else {
				ctx.fillRect(px + 3, py - 6, 3, 4);
				ctx.fillRect(px + 8, py - 6, 3, 6);
			}
		}
	}

	private drawOverlayBox(
		ctx: CanvasRenderingContext2D,
		title: string,
		line1: string,
		line2: string,
	) {
		const bw = 168;
		const bh = 64;
		const bx = Math.floor((SCREEN_W - bw) / 2);
		const by = Math.floor((SCREEN_H - bh) / 2) - 4;

		ctx.fillStyle = COL_DARK;
		ctx.fillRect(bx - 2, by - 2, bw + 4, bh + 4);
		ctx.fillStyle = COL_BG;
		ctx.fillRect(bx, by, bw, bh);
		ctx.fillStyle = COL_DARK;
		ctx.fillRect(bx + 2, by + 2, bw - 4, 1);
		ctx.fillRect(bx + 2, by + bh - 3, bw - 4, 1);

		ctx.textAlign = "center";
		ctx.font = "bold 11px monospace";
		ctx.fillText(title, SCREEN_W / 2, by + 11);

		ctx.font = "bold 9px monospace";
		ctx.fillStyle = COL_MID;
		ctx.fillText(line1, SCREEN_W / 2, by + 29);

		ctx.fillStyle = COL_DARK;
		ctx.font = "bold 8px monospace";
		ctx.fillText(line2, SCREEN_W / 2, by + 45);
	}
}
