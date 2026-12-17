import * as THREE from "three";

const R2_BASE =
	"https://media.alerami.com/assets/proyectos/libro-de-wally/pages";
export const TOTAL_PAGES = 24;
export const TOTAL_SHEETS = TOTAL_PAGES / 2; // 12 physical sheets (24 faces)

// Physical proportions matching the Wally hardcover book (~0.76 aspect ratio)
const PAGE_W = 1.52;
const PAGE_H = 2.0;
const SHEET_THICKNESS = 0.011;
const COVER_OVERHANG = 0.045;
const COVER_THICKNESS = 0.036;
const SEG_X = 28;
const SEG_Y = 6;

export interface WallyBook3DOptions {
	container: HTMLElement;
	hiRes?: boolean;
	initialSpread?: number;
	interactiveOrbit?: boolean;
	onSpreadChange?: (spread: number) => void;
}

interface SheetNode {
	index: number;
	frontPage: number; // odd: 1, 3, 5...
	backPage: number; // even: 2, 4, 6...
	isHardcover: boolean;
	group: THREE.Group;
	frontGeo: THREE.PlaneGeometry;
	backGeo: THREE.PlaneGeometry;
	frontMesh: THREE.Mesh;
	backMesh: THREE.Mesh;
	frontBasePos: Float32Array;
	backBasePos: Float32Array;
	frontMat: THREE.MeshStandardMaterial;
	backMat: THREE.MeshStandardMaterial;
	progress: number; // 0 = right side, 1 = left side
	target: number;
	velocity: number;
	dirty: boolean;
}

function pageUrl(page: number, hiRes: boolean): string {
	return `${R2_BASE}/page-${page}.${hiRes ? "opt-1600" : "opt-800"}.webp`;
}

/** Procedural paper-edge texture (fine cream/ivory page striations) */
function createPageEdgeTexture(): THREE.CanvasTexture {
	const canvas = document.createElement("canvas");
	canvas.width = 64;
	canvas.height = 256;
	const ctx = canvas.getContext("2d")!;
	ctx.fillStyle = "#efe9dc";
	ctx.fillRect(0, 0, 64, 256);
	for (let y = 0; y < 256; y += 3) {
		ctx.fillStyle =
			y % 6 === 0 ? "rgba(120, 105, 85, 0.22)" : "rgba(255, 255, 255, 0.35)";
		ctx.fillRect(0, y, 64, 1);
	}
	const tex = new THREE.CanvasTexture(canvas);
	tex.colorSpace = THREE.SRGBColorSpace;
	tex.wrapS = THREE.RepeatWrapping;
	tex.wrapT = THREE.RepeatWrapping;
	return tex;
}

/** Procedural subtle cloth bump texture for hardcover spine & boards */
function createClothTexture(): THREE.CanvasTexture {
	const canvas = document.createElement("canvas");
	canvas.width = 128;
	canvas.height = 128;
	const ctx = canvas.getContext("2d")!;
	ctx.fillStyle = "#1b6a6d";
	ctx.fillRect(0, 0, 128, 128);
	for (let y = 0; y < 128; y += 2) {
		for (let x = 0; x < 128; x += 2) {
			const v = ((x * 7 + y * 13) % 19) / 19;
			ctx.fillStyle =
				v > 0.5
					? "rgba(255,255,255,0.04)"
					: "rgba(0,0,0,0.06)";
			ctx.fillRect(x, y, 1, 1);
		}
	}
	const tex = new THREE.CanvasTexture(canvas);
	tex.colorSpace = THREE.SRGBColorSpace;
	tex.wrapS = THREE.RepeatWrapping;
	tex.wrapT = THREE.RepeatWrapping;
	tex.repeat.set(3, 4);
	return tex;
}

/** Subtle paper placeholder texture while WebP loads from R2 */
function createPlaceholderTexture(pageNum: number): THREE.CanvasTexture {
	const canvas = document.createElement("canvas");
	canvas.width = 256;
	canvas.height = 336;
	const ctx = canvas.getContext("2d")!;
	ctx.fillStyle = pageNum === 1 || pageNum === TOTAL_PAGES ? "#1b6a6d" : "#f5f1e6";
	ctx.fillRect(0, 0, 256, 336);
	ctx.fillStyle =
		pageNum === 1 || pageNum === TOTAL_PAGES
			? "rgba(255,255,255,0.22)"
			: "rgba(0,0,0,0.12)";
	ctx.font = "600 22px Inter, system-ui, sans-serif";
	ctx.textAlign = "center";
	ctx.fillText(`${pageNum}`, 128, 175);
	const tex = new THREE.CanvasTexture(canvas);
	tex.colorSpace = THREE.SRGBColorSpace;
	return tex;
}

export class WallyBook3D {
	private container: HTMLElement;
	private hiRes: boolean;
	private interactiveOrbit: boolean;
	private onSpreadChange?: (spread: number) => void;

	private scene: THREE.Scene;
	private camera: THREE.PerspectiveCamera;
	private renderer: THREE.WebGLRenderer;
	private loader: THREE.TextureLoader;
	private raycaster = new THREE.Raycaster();
	private loupeMode = false;
	private textureCache = new Map<number, THREE.Texture>();
	private loadingPages = new Set<number>();

	private pivotGroup: THREE.Group;
	private bookRoot: THREE.Group;
	private spineMesh: THREE.Mesh;
	private frontBoardMesh: THREE.Mesh;
	private backBoardMesh: THREE.Mesh;
	private backCoverMat: THREE.MeshStandardMaterial;
	private leftEdgeBlock: THREE.Mesh;
	private rightEdgeBlock: THREE.Mesh;
	private sheets: SheetNode[] = [];

	private spread = 0; // 0 = closed cover, 1..11 = open spreads, 12 = closed back
	private zoom = 1;
	private targetCamX = PAGE_W * 0.5;
	private targetCamY = 0.04;
	private targetCamZ = 3.55;
	private curCamX = PAGE_W * 0.5;
	private curCamY = 0.04;
	private curCamZ = 3.55;

	// Pointer tilt / orbit state
	private targetRotX = 0.14;
	private targetRotY = -0.26;
	private curRotX = 0.14;
	private curRotY = -0.26;
	private isPointerDown = false;
	private pointerDragged = false;
	private downX = 0;
	private downY = 0;
	private lastX = 0;
	private lastY = 0;

	private rafId: number | null = null;
	private lastTime = 0;
	private visible = true;
	private disposed = false;
	private resizeObserver: ResizeObserver;
	private intersectionObserver: IntersectionObserver;

	constructor(options: WallyBook3DOptions) {
		this.container = options.container;
		this.hiRes = Boolean(options.hiRes);
		this.interactiveOrbit = Boolean(options.interactiveOrbit);
		this.onSpreadChange = options.onSpreadChange;
		this.spread = Math.max(
			0,
			Math.min(TOTAL_SHEETS, options.initialSpread ?? 0),
		);

		this.scene = new THREE.Scene();

		const w = Math.max(1, this.container.clientWidth);
		const h = Math.max(1, this.container.clientHeight);
		this.camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 40);

		this.renderer = new THREE.WebGLRenderer({
			antialias: true,
			alpha: true,
			powerPreference: "high-performance",
		});
		this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
		this.renderer.setSize(w, h);
		this.renderer.outputColorSpace = THREE.SRGBColorSpace;
		this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
		this.renderer.toneMappingExposure = 1.04;
		this.renderer.shadowMap.enabled = true;
		this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
		this.renderer.domElement.style.display = "block";
		this.renderer.domElement.style.width = "100%";
		this.renderer.domElement.style.height = "100%";
		this.renderer.domElement.style.touchAction = "pan-y";
		this.container.appendChild(this.renderer.domElement);

		this.loader = new THREE.TextureLoader();
		this.loader.setCrossOrigin("anonymous");

		// Soft editorial studio lighting (matte paper, no harsh specular glare)
		const hemi = new THREE.HemisphereLight(0xffffff, 0xd8dce6, 1.55);
		this.scene.add(hemi);

		const keyLight = new THREE.DirectionalLight(0xfffaf2, 0.72);
		keyLight.position.set(1.8, 3.2, 5.2);
		keyLight.castShadow = true;
		keyLight.shadow.mapSize.width = 1024;
		keyLight.shadow.mapSize.height = 1024;
		keyLight.shadow.camera.near = 1;
		keyLight.shadow.camera.far = 14;
		keyLight.shadow.camera.left = -3.2;
		keyLight.shadow.camera.right = 3.2;
		keyLight.shadow.camera.top = 2.6;
		keyLight.shadow.camera.bottom = -2.6;
		keyLight.shadow.bias = -0.0005;
		keyLight.shadow.radius = 6;
		this.scene.add(keyLight);

		const rimLight = new THREE.DirectionalLight(0xeef4ff, 0.25);
		rimLight.position.set(-2.8, 1.5, 2.0);
		this.scene.add(rimLight);

		// Soft ground shadow catcher behind book (never casts muddy shadows onto illustrations)
		const shadowPlane = new THREE.Mesh(
			new THREE.PlaneGeometry(14, 14),
			new THREE.ShadowMaterial({ opacity: 0.16 }),
		);
		shadowPlane.position.set(0, 0, -0.32);
		shadowPlane.receiveShadow = true;
		this.scene.add(shadowPlane);

		// Build physical 3D book assembly inside a centered pivotGroup for true 360° spin around visual center
		this.pivotGroup = new THREE.Group();
		this.scene.add(this.pivotGroup);
		this.bookRoot = new THREE.Group();
		this.pivotGroup.add(this.bookRoot);

		const clothTex = createClothTexture();
		const clothMat = new THREE.MeshStandardMaterial({
			map: clothTex,
			roughness: 0.92,
			metalness: 0.0,
		});

		const edgeTex = createPageEdgeTexture();
		const edgeSideMat = new THREE.MeshStandardMaterial({
			map: edgeTex,
			roughness: 0.96,
			metalness: 0.0,
		});
		const edgeFaceMat = new THREE.MeshStandardMaterial({
			color: 0xf4efe3,
			roughness: 0.98,
			metalness: 0.0,
		});
		// BoxGeometry face order: +x, -x, +y, -y, +z (front), -z (back) -> lined texture ONLY on outer edges, never on front face
		const blockMaterials = [
			edgeSideMat,
			edgeSideMat,
			edgeSideMat,
			edgeSideMat,
			edgeFaceMat,
			edgeFaceMat,
		];

		const totalBookDepth = TOTAL_SHEETS * SHEET_THICKNESS + COVER_THICKNESS * 2;

		// Physical spine sits BEHIND the page crease so it never pokes through open spreads
		const spineGeo = new THREE.BoxGeometry(
			COVER_THICKNESS * 1.1,
			PAGE_H + COVER_OVERHANG * 2,
			totalBookDepth * 0.72,
		);
		this.spineMesh = new THREE.Mesh(spineGeo, clothMat);
		this.spineMesh.position.set(
			0,
			0,
			-(totalBookDepth * 0.5 + COVER_THICKNESS * 0.45),
		);
		this.spineMesh.castShadow = true;
		this.bookRoot.add(this.spineMesh);

		// Rigid front & back hardcover board backings (visible overhang & edge thickness)
		const boardW = PAGE_W + COVER_OVERHANG;
		const boardH = PAGE_H + COVER_OVERHANG * 2;

		const frontBoardGeo = new THREE.BoxGeometry(boardW, boardH, COVER_THICKNESS);
		frontBoardGeo.translate(boardW / 2, 0, -COVER_THICKNESS / 2);
		this.frontBoardMesh = new THREE.Mesh(frontBoardGeo, clothMat);
		this.frontBoardMesh.castShadow = true;
		this.bookRoot.add(this.frontBoardMesh);

		this.backCoverMat = new THREE.MeshStandardMaterial({
			map: createPlaceholderTexture(TOTAL_PAGES),
			roughness: 0.94,
			metalness: 0.0,
		});
		// BoxGeometry face order: +x, -x, +y, -y, +z (inner), -z (outer back cover!)
		const backBoardMaterials = [
			clothMat,
			clothMat,
			clothMat,
			clothMat,
			clothMat,
			this.backCoverMat,
		];
		const backBoardGeo = new THREE.BoxGeometry(boardW, boardH, COVER_THICKNESS);
		backBoardGeo.translate(boardW / 2, 0, -COVER_THICKNESS / 2);
		this.backBoardMesh = new THREE.Mesh(backBoardGeo, backBoardMaterials);
		this.backBoardMesh.position.set(0, 0, -(TOTAL_SHEETS * SHEET_THICKNESS + 0.018));
		this.backBoardMesh.castShadow = true;
		this.bookRoot.add(this.backBoardMesh);

		// Dynamic page-edge blocks sit cleanly BEHIND the active spread pages
		const blockGeo = new THREE.BoxGeometry(PAGE_W - 0.01, PAGE_H - 0.01, 1);
		blockGeo.translate((PAGE_W - 0.01) / 2, 0, -0.5);
		this.rightEdgeBlock = new THREE.Mesh(blockGeo, blockMaterials);
		this.rightEdgeBlock.castShadow = true;
		this.bookRoot.add(this.rightEdgeBlock);

		const leftBlockGeo = new THREE.BoxGeometry(PAGE_W - 0.01, PAGE_H - 0.01, 1);
		leftBlockGeo.translate(-(PAGE_W - 0.01) / 2, 0, -0.5);
		this.leftEdgeBlock = new THREE.Mesh(leftBlockGeo, blockMaterials);
		this.leftEdgeBlock.castShadow = true;
		this.bookRoot.add(this.leftEdgeBlock);

		// Build 12 physical deformable sheets (24 pages)
		this.buildSheets();
		this.applySpreadImmediate(this.spread);
		this.preloadAround(this.spread);
		this.updateCameraTargets();
		this.curCamX = this.targetCamX;
		this.curCamY = this.targetCamY;
		this.curCamZ = this.targetCamZ;
		this.curRotX = this.targetRotX;
		this.curRotY = this.targetRotY;

		// Event listeners
		this.bindEvents();

		this.resizeObserver = new ResizeObserver(() => this.handleResize());
		this.resizeObserver.observe(this.container);

		this.intersectionObserver = new IntersectionObserver(
			(entries) => {
				this.visible = entries[0]?.isIntersecting ?? true;
				if (this.visible) this.wake();
			},
			{ threshold: 0.05 },
		);
		this.intersectionObserver.observe(this.container);

		this.wake();
	}

	private buildSheets() {
		for (let i = 0; i < TOTAL_SHEETS; i++) {
			const frontPage = i * 2 + 1;
			const backPage = i * 2 + 2;
			const isHardcover = i === 0 || i === TOTAL_SHEETS - 1;

			const w = isHardcover ? PAGE_W + COVER_OVERHANG * 0.7 : PAGE_W;
			const h = isHardcover ? PAGE_H + COVER_OVERHANG * 1.4 : PAGE_H;

			const frontGeo = new THREE.PlaneGeometry(w, h, SEG_X, SEG_Y);
			frontGeo.translate(w / 2, 0, 0.0015);
			const frontBasePos = new Float32Array(
				(frontGeo.attributes.position.array as Float32Array).slice(),
			);

			const backGeo = new THREE.PlaneGeometry(w, h, SEG_X, SEG_Y);
			backGeo.translate(w / 2, 0, -0.0015);
			// Flip UVs horizontally on back face so text/illustrations read normally when flipped
			const backUv = backGeo.attributes.uv;
			for (let uIdx = 0; uIdx < backUv.count; uIdx++) {
				backUv.setX(uIdx, 1 - backUv.getX(uIdx));
			}
			backUv.needsUpdate = true;
			const backBasePos = new Float32Array(
				(backGeo.attributes.position.array as Float32Array).slice(),
			);

			// 100% matte book paper (no glossy magazine glare, no muddy self-shadows on artwork)
			const frontMat = new THREE.MeshStandardMaterial({
				map: createPlaceholderTexture(frontPage),
				roughness: 0.98,
				metalness: 0.0,
				side: THREE.FrontSide,
			});

			const backMat = new THREE.MeshStandardMaterial({
				map: createPlaceholderTexture(backPage),
				roughness: 0.98,
				metalness: 0.0,
				side: THREE.BackSide,
			});

			const frontMesh = new THREE.Mesh(frontGeo, frontMat);
			frontMesh.castShadow = true;
			frontMesh.receiveShadow = false;

			const backMesh = new THREE.Mesh(backGeo, backMat);
			backMesh.castShadow = true;
			backMesh.receiveShadow = false;

			const group = new THREE.Group();
			group.add(frontMesh);
			group.add(backMesh);
			this.bookRoot.add(group);

			this.sheets.push({
				index: i,
				frontPage,
				backPage,
				isHardcover,
				group,
				frontGeo,
				backGeo,
				frontMesh,
				backMesh,
				frontBasePos,
				backBasePos,
				frontMat,
				backMat,
				progress: 0,
				target: 0,
				velocity: 0,
				dirty: true,
			});
		}
	}

	private loadPageTexture(pageNum: number) {
		if (
			pageNum < 1 ||
			pageNum > TOTAL_PAGES ||
			this.textureCache.has(pageNum) ||
			this.loadingPages.has(pageNum)
		) {
			return;
		}
		this.loadingPages.add(pageNum);
		const url = pageUrl(pageNum, this.hiRes);
		this.loader.load(
			url,
			(tex) => {
				if (this.disposed) {
					tex.dispose();
					return;
				}
				tex.colorSpace = THREE.SRGBColorSpace;
				tex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
				tex.minFilter = THREE.LinearMipmapLinearFilter;
				tex.generateMipmaps = true;
				this.textureCache.set(pageNum, tex);
				this.loadingPages.delete(pageNum);

				const sheetIdx = Math.floor((pageNum - 1) / 2);
				const sheet = this.sheets[sheetIdx];
				if (sheet) {
					const isFront = pageNum % 2 === 1;
					const mat = isFront ? sheet.frontMat : sheet.backMat;
					const oldMap = mat.map;
					mat.map = tex;
					mat.needsUpdate = true;
					oldMap?.dispose();
				}
				if (pageNum === TOTAL_PAGES) {
					const oldBack = this.backCoverMat.map;
					this.backCoverMat.map = tex;
					this.backCoverMat.needsUpdate = true;
					if (oldBack && oldBack !== tex) oldBack.dispose();
				}
				this.wake();
			},
			undefined,
			() => {
				this.loadingPages.delete(pageNum);
			},
		);
	}

	private preloadAround(spread: number) {
		// Always load cover (1..5), back cover (24), and nearby spreads immediately
		for (const p of [1, 2, 3, 4, 5, TOTAL_PAGES]) {
			this.loadPageTexture(p);
		}
		for (let s = spread - 2; s <= spread + 2; s++) {
			if (s < 0 || s >= TOTAL_SHEETS) continue;
			this.loadPageTexture(s * 2 + 1);
			this.loadPageTexture(s * 2 + 2);
		}
	}

	private applySpreadImmediate(spread: number) {
		for (const sheet of this.sheets) {
			const t = sheet.index < spread ? 1 : 0;
			sheet.progress = t;
			sheet.target = t;
			sheet.dirty = true;
			this.deformSheet(sheet);
		}
		this.updateStacks();
	}

	/** Deform subdivided page geometry with organic paper curl + gutter arch */
	private deformSheet(sheet: SheetNode) {
		const p = sheet.progress;
		const isOpen = this.spread > 0 && this.spread < TOTAL_SHEETS;
		const baseAngle = -p * Math.PI;
		const flipArc = Math.sin(p * Math.PI); // 0 at rest, 1 at 90deg mid-turn

		// Stacking Z offset: top visible page on BOTH right (index === spread) and left (index === spread - 1) always sits at z = 0
		const distFromRightTop = Math.max(0, sheet.index - this.spread);
		const distFromLeftTop = Math.max(0, this.spread - 1 - sheet.index);
		const rightZ = -(distFromRightTop * SHEET_THICKNESS);
		const leftZ = -(distFromLeftTop * SHEET_THICKNESS);
		const zOffset = rightZ * (1 - p) + leftZ * p + flipArc * 0.045;

		const bendStrength = sheet.isHardcover ? 0.05 : 1.0;

		const deformGeo = (
			geo: THREE.PlaneGeometry,
			base: Float32Array,
			faceSign: number,
		) => {
			const pos = geo.attributes.position as THREE.BufferAttribute;
			const arr = pos.array as Float32Array;
			const w = sheet.isHardcover ? PAGE_W + COVER_OVERHANG * 0.7 : PAGE_W;

			for (let idx = 0; idx < pos.count; idx++) {
				const bx = base[idx * 3];
				const by = base[idx * 3 + 1];
				const bz = base[idx * 3 + 2];

				const u = Math.max(0, Math.min(1, bx / w)); // 0 at spine, 1 at outer edge
				const vNorm = by / (PAGE_H * 0.5); // -1..1 top/bottom

				// Organic paper lag + vertical corner curl while turning
				const lag =
					-0.42 * flipArc * Math.pow(u, 1.4) * bendStrength +
					0.06 * flipArc * Math.pow(u, 1.8) * vNorm * bendStrength;
				const theta = baseAngle + lag;

				// Subtle resting gutter arch when book is open (gives real bound-book volume)
				const gutterArch =
					!sheet.isHardcover && isOpen
						? Math.sin(u * Math.PI) * 0.065 * (1 - flipArc * 0.6)
						: 0;
				const turnLift = Math.sin(u * Math.PI) * 0.19 * flipArc * bendStrength;
				const localLift = gutterArch + turnLift;

				const cosT = Math.cos(theta);
				const sinT = Math.sin(theta);

				// Rotate around spine (x = 0) and apply outward normal paper lift
				const rx = bx * cosT - (bz + localLift * faceSign * 0) * sinT;
				const rz = -bx * sinT + bz * cosT;

				arr[idx * 3] = rx;
				arr[idx * 3 + 1] = by;
				arr[idx * 3 + 2] = rz + localLift + zOffset;
			}
			pos.needsUpdate = true;
			geo.computeVertexNormals();
			geo.computeBoundingBox();
			geo.computeBoundingSphere();
		};

		deformGeo(sheet.frontGeo, sheet.frontBasePos, 1);
		deformGeo(sheet.backGeo, sheet.backBasePos, -1);

		// Sync hardcover boards strictly BEHIND their respective page stacks (accounting for inverted board thickness when rotated 180°)
		if (sheet.index === 0) {
			this.frontBoardMesh.rotation.y = p * Math.PI;
			const boardZ =
				p > 0.5
					? -(Math.max(0, this.spread - 1) * SHEET_THICKNESS + COVER_THICKNESS + 0.018)
					: zOffset - 0.006;
			this.frontBoardMesh.position.set(0, 0, boardZ);
		}
		if (sheet.index === TOTAL_SHEETS - 1) {
			this.backBoardMesh.rotation.y = p * Math.PI;
			const remainingBelow = Math.max(0, TOTAL_SHEETS - 1 - this.spread);
			const boardZ =
				p < 0.5
					? -(remainingBelow * SHEET_THICKNESS + 0.018)
					: zOffset - COVER_THICKNESS - 0.014;
			this.backBoardMesh.position.set(0, 0, boardZ);
		}
		sheet.dirty = false;
	}

	private updateStacks() {
		const turned = this.sheets.reduce((sum, s) => sum + s.progress, 0);
		const remaining = Math.max(0, TOTAL_SHEETS - turned);

		// Edge blocks sit strictly BEHIND the top visible pages (z = -0.016) so they never occlude illustrations
		const rightDepth = Math.max(0.002, (remaining - 1) * SHEET_THICKNESS);
		this.rightEdgeBlock.scale.z = rightDepth;
		this.rightEdgeBlock.visible = remaining > 1.2;
		this.rightEdgeBlock.position.set(0.004, 0, -0.014);

		const leftDepth = Math.max(0.002, (turned - 1) * SHEET_THICKNESS);
		this.leftEdgeBlock.scale.z = leftDepth;
		this.leftEdgeBlock.visible = turned > 1.2;
		this.leftEdgeBlock.position.set(-0.004, 0, -0.014);
	}

	private updateCameraTargets() {
		const w = Math.max(1, this.container.clientWidth);
		const h = Math.max(1, this.container.clientHeight);
		const aspect = w / h;

		const isClosedFront = this.spread === 0;
		const isClosedBack = this.spread === TOTAL_SHEETS;
		const isOpen = !isClosedFront && !isClosedBack;

		// Frame width we want to fit comfortably inside the viewport
		const targetW = isOpen ? PAGE_W * 2.18 : PAGE_W * 1.28;
		const targetH = PAGE_H * 1.26;
		const vFovRad = (this.camera.fov * Math.PI) / 180;
		const distH = targetH / (2 * Math.tan(vFovRad / 2));
		const distW = targetW / (2 * Math.tan(vFovRad / 2) * aspect);
		const baseDist = Math.max(distH, distW);

		// Center bookRoot on its own visual center so 360° rotation pivots cleanly in place
		this.targetCamZ = baseDist / this.zoom;
		this.targetCamX = 0;
		this.targetCamY = isOpen ? -0.02 : 0.02;

		const targetBookOffsetX = isClosedFront
			? -PAGE_W * 0.5
			: isClosedBack
				? PAGE_W * 0.5
				: 0;
		this.bookRoot.position.x = targetBookOffsetX;

		if (!this.isPointerDown && !this.interactiveOrbit) {
			this.targetRotX = isOpen ? 0.1 : 0.12;
			this.targetRotY = isClosedFront ? -0.24 : isClosedBack ? 0.24 : 0;
		}
	}

	private bindEvents() {
		const dom = this.renderer.domElement;

		dom.addEventListener("pointerdown", this.onPointerDown);
		window.addEventListener("pointermove", this.onPointerMove);
		window.addEventListener("pointerup", this.onPointerUp);
		dom.addEventListener("pointerleave", this.onPointerLeave);
		if (this.interactiveOrbit) {
			dom.addEventListener("wheel", this.onWheel, { passive: false });
		}
	}

	private onPointerDown = (e: PointerEvent) => {
		if (this.loupeMode) return;
		this.isPointerDown = true;
		this.pointerDragged = false;
		this.downX = e.clientX;
		this.downY = e.clientY;
		this.lastX = e.clientX;
		this.lastY = e.clientY;
		this.wake();
	};

	private onPointerMove = (e: PointerEvent) => {
		const rect = this.renderer.domElement.getBoundingClientRect();
		if (this.isPointerDown) {
			const dx = e.clientX - this.lastX;
			const dy = e.clientY - this.lastY;
			this.lastX = e.clientX;
			this.lastY = e.clientY;
			if (Math.hypot(e.clientX - this.downX, e.clientY - this.downY) > 6) {
				this.pointerDragged = true;
			}
			// Full 360° horizontal orbit so the user can inspect the spine and real back cover freely
			const maxRotX = this.interactiveOrbit ? 0.8 : 0.55;
			this.targetRotY += dx * 0.01;
			this.targetRotX = Math.max(
				-maxRotX,
				Math.min(maxRotX, this.targetRotX + dy * 0.008),
			);
			this.wake();
			return;
		}

		// Subtle physical parallax tilt on hover inside the inline card
		if (
			!this.interactiveOrbit &&
			e.clientX >= rect.left &&
			e.clientX <= rect.right &&
			e.clientY >= rect.top &&
			e.clientY <= rect.bottom
		) {
			const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
			const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
			const baseY =
				this.spread === 0 ? -0.22 : this.spread === TOTAL_SHEETS ? 0.22 : 0;
			this.targetRotY = baseY + nx * 0.22;
			this.targetRotX = 0.08 + ny * 0.14;
			this.wake();
		}
	};

	private onPointerUp = (e: PointerEvent) => {
		if (!this.isPointerDown) return;
		this.isPointerDown = false;

		// Keep the user's rotated angle after dragging so they can freely admire the spine or back cover!
		if (!this.pointerDragged) {
			const rect = this.renderer.domElement.getBoundingClientRect();
			const relX = (e.clientX - rect.left) / rect.width;
			if (this.spread === 0) {
				this.next();
			} else if (this.spread === TOTAL_SHEETS) {
				this.prev();
			} else if (relX >= 0.5) {
				this.next();
			} else {
				this.prev();
			}
		}
		this.wake();
	};

	private onPointerLeave = () => {
		// Do not snap back if the user intentionally rotated the book to see the back cover
	};

	private onWheel = (e: WheelEvent) => {
		if (!this.interactiveOrbit || this.loupeMode) return;
		e.preventDefault();
		const nextZoom = Math.max(1, Math.min(2.4, this.zoom - e.deltaY * 0.0015));
		this.setZoom(nextZoom);
	};

	public setLoupeMode(active: boolean) {
		this.loupeMode = active;
		if (active) {
			this.isPointerDown = false;
			this.targetRotX = 0;
			this.targetRotY = 0;
			this.wake();
		}
	}

	/** Raycast active visible pages under pointer -> returns exact page number & (u, v) in 0..1 */
	public pickPageAtClientPoint(
		clientX: number,
		clientY: number,
	): { page: number; u: number; v: number } | null {
		const rect = this.renderer.domElement.getBoundingClientRect();
		if (
			rect.width <= 0 ||
			rect.height <= 0 ||
			clientX < rect.left ||
			clientX > rect.right ||
			clientY < rect.top ||
			clientY > rect.bottom
		) {
			return null;
		}
		const ndc = new THREE.Vector2(
			((clientX - rect.left) / rect.width) * 2 - 1,
			-((clientY - rect.top) / rect.height) * 2 + 1,
		);
		this.raycaster.setFromCamera(ndc, this.camera);

		const targets: Array<{ mesh: THREE.Mesh; page: number }> = [];
		if (this.spread < TOTAL_SHEETS) {
			const rightSheet = this.sheets[this.spread];
			if (rightSheet) {
				targets.push({ mesh: rightSheet.frontMesh, page: rightSheet.frontPage });
			}
		}
		if (this.spread > 0) {
			const leftSheet = this.sheets[this.spread - 1];
			if (leftSheet) {
				targets.push({ mesh: leftSheet.backMesh, page: leftSheet.backPage });
			}
		}
		if (targets.length === 0) return null;

		const hits = this.raycaster.intersectObjects(
			targets.map((t) => t.mesh),
			false,
		);
		if (hits.length === 0 || !hits[0].uv) return null;
		const hit = hits[0];
		const found = targets.find((t) => t.mesh === hit.object);
		if (!found) return null;
		return {
			page: found.page,
			u: Math.max(0, Math.min(1, hit.uv.x)),
			v: Math.max(0, Math.min(1, hit.uv.y)),
		};
	}

	private handleResize() {
		if (this.disposed) return;
		const w = Math.max(1, this.container.clientWidth);
		const h = Math.max(1, this.container.clientHeight);
		this.camera.aspect = w / h;
		this.camera.updateProjectionMatrix();
		this.renderer.setSize(w, h);
		this.updateCameraTargets();
		this.wake();
	}

	public setSpread(nextSpread: number) {
		const clamped = Math.max(0, Math.min(TOTAL_SHEETS, nextSpread));
		if (clamped === this.spread) return;
		this.spread = clamped;
		for (const sheet of this.sheets) {
			sheet.target = sheet.index < this.spread ? 1 : 0;
			sheet.dirty = true;
		}
		this.preloadAround(this.spread);
		this.updateCameraTargets();
		this.onSpreadChange?.(this.spread);
		this.wake();
	}

	public next() {
		this.setSpread(this.spread + 1);
	}

	public prev() {
		this.setSpread(this.spread - 1);
	}

	public setZoom(z: number) {
		this.zoom = Math.max(1, Math.min(2.4, z));
		this.updateCameraTargets();
		this.wake();
	}

	public resetView() {
		this.zoom = 1;
		this.targetRotX = this.spread === 0 ? 0.12 : 0.08;
		this.targetRotY =
			this.spread === 0 ? -0.22 : this.spread === TOTAL_SHEETS ? 0.22 : 0;
		this.updateCameraTargets();
		this.wake();
	}

	private wake() {
		if (this.disposed || !this.visible) return;
		if (this.rafId === null) {
			this.lastTime = performance.now();
			this.rafId = requestAnimationFrame(this.tick);
		}
	}

	private tick = (now: number) => {
		this.rafId = null;
		if (this.disposed || !this.visible) return;

		const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
		this.lastTime = now;

		let needsMore = false;

		// Smooth spring-damped sheet turning
		const ease = 1 - Math.exp(-7.5 * dt);
		for (const sheet of this.sheets) {
			const diff = sheet.target - sheet.progress;
			if (Math.abs(diff) > 0.0006) {
				sheet.progress += diff * ease;
				sheet.dirty = true;
				needsMore = true;
			} else if (sheet.progress !== sheet.target) {
				sheet.progress = sheet.target;
				sheet.dirty = true;
			}
			if (sheet.dirty) {
				this.deformSheet(sheet);
			}
		}

		this.updateStacks();

		// Smooth camera & book orientation interpolation
		const camEase = 1 - Math.exp(-6.5 * dt);
		if (
			Math.abs(this.targetCamX - this.curCamX) > 0.0008 ||
			Math.abs(this.targetCamY - this.curCamY) > 0.0008 ||
			Math.abs(this.targetCamZ - this.curCamZ) > 0.0008 ||
			Math.abs(this.targetRotX - this.curRotX) > 0.0008 ||
			Math.abs(this.targetRotY - this.curRotY) > 0.0008
		) {
			this.curCamX += (this.targetCamX - this.curCamX) * camEase;
			this.curCamY += (this.targetCamY - this.curCamY) * camEase;
			this.curCamZ += (this.targetCamZ - this.curCamZ) * camEase;
			this.curRotX += (this.targetRotX - this.curRotX) * camEase;
			this.curRotY += (this.targetRotY - this.curRotY) * camEase;
			needsMore = true;
		} else {
			this.curCamX = this.targetCamX;
			this.curCamY = this.targetCamY;
			this.curCamZ = this.targetCamZ;
			this.curRotX = this.targetRotX;
			this.curRotY = this.targetRotY;
		}

		this.camera.position.set(this.curCamX, this.curCamY, this.curCamZ);
		this.camera.lookAt(this.curCamX, 0, 0);
		this.pivotGroup.rotation.set(this.curRotX, this.curRotY, 0);

		this.renderer.render(this.scene, this.camera);

		// Stop RAF loop automatically when settled -> 0% CPU/GPU at rest!
		if (needsMore) {
			this.rafId = requestAnimationFrame(this.tick);
		}
	};

	public dispose() {
		this.disposed = true;
		if (this.rafId !== null) cancelAnimationFrame(this.rafId);
		this.resizeObserver.disconnect();
		this.intersectionObserver.disconnect();

		const dom = this.renderer.domElement;
		dom.removeEventListener("pointerdown", this.onPointerDown);
		window.removeEventListener("pointermove", this.onPointerMove);
		window.removeEventListener("pointerup", this.onPointerUp);
		dom.removeEventListener("pointerleave", this.onPointerLeave);
		dom.removeEventListener("wheel", this.onWheel);

		for (const tex of this.textureCache.values()) tex.dispose();
		this.textureCache.clear();

		for (const sheet of this.sheets) {
			sheet.frontGeo.dispose();
			sheet.backGeo.dispose();
			sheet.frontMat.map?.dispose();
			sheet.backMat.map?.dispose();
			sheet.frontMat.dispose();
			sheet.backMat.dispose();
		}
		this.renderer.dispose();
		if (dom.parentNode === this.container) {
			this.container.removeChild(dom);
		}
	}
}
