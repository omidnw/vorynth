/**
 * Pure zoom/pan math for the Gaming image preview (v1.8.6).
 *
 * The stage is a fixed viewport; the image is laid out at its fitted size and
 * transformed around its center. Offsets are screen pixels (CSS translate
 * values), so panning stays 1:1 with the pointer regardless of RTL. Keeping the
 * math pure makes the interaction testable without a DOM.
 */
export interface ImageView {
	/** 1 = fitted to the stage. */
	scale: number;
	/** Horizontal pan offset in stage pixels. */
	x: number;
	/** Vertical pan offset in stage pixels. */
	y: number;
}

export interface Size {
	width: number;
	height: number;
}

export const MIN_IMAGE_SCALE = 1;
export const MAX_IMAGE_SCALE = 5;

const clamp = (value: number, min: number, max: number) =>
	Math.min(max, Math.max(min, value));

/**
 * Keep the image covering the stage and center it when it fits. The image's
 * layout size is unscaled; `scale` grows it around its center.
 */
export function clampImageView(
	view: ImageView,
	stage: Size,
	image: Size,
): ImageView {
	const scale = clamp(view.scale, MIN_IMAGE_SCALE, MAX_IMAGE_SCALE);
	const maxX = Math.max(0, (image.width * scale - stage.width) / 2);
	const maxY = Math.max(0, (image.height * scale - stage.height) / 2);
	return {
		scale,
		x: clamp(view.x, -maxX, maxX),
		y: clamp(view.y, -maxY, maxY),
	};
}

/**
 * Zoom to `nextScale` while keeping the point under `anchor` fixed. `anchor`
 * is relative to the stage center (0,0 = center), matching the transform
 * origin. A center anchor keeps the center (used by the +/− buttons).
 */
export function zoomImageView(
	view: ImageView,
	nextScale: number,
	anchor: { x: number; y: number },
	stage: Size,
	image: Size,
): ImageView {
	const scale = clamp(nextScale, MIN_IMAGE_SCALE, MAX_IMAGE_SCALE);
	const ratio = scale / view.scale;
	if (!Number.isFinite(ratio) || ratio === 1) {
		return clampImageView(view, stage, image);
	}
	return clampImageView(
		{
			scale,
			x: anchor.x - (anchor.x - view.x) * ratio,
			y: anchor.y - (anchor.y - view.y) * ratio,
		},
		stage,
		image,
	);
}

/** Drag the image by a screen-pixel delta. */
export function panImageView(
	view: ImageView,
	dx: number,
	dy: number,
	stage: Size,
	image: Size,
): ImageView {
	return clampImageView(
		{ ...view, x: view.x + dx, y: view.y + dy },
		stage,
		image,
	);
}

/** True when the view is fitted and centered (nothing to reset). */
export function isFitted(view: ImageView): boolean {
	return view.scale === MIN_IMAGE_SCALE && view.x === 0 && view.y === 0;
}
