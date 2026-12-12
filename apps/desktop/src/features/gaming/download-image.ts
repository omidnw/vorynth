import {
	drawAttributionBar,
	downloadBlob,
	extFromUrl,
	slugify,
	type AttributionText,
} from "@/features/media/attribution.js";
import { fetchGamingImageFile } from "@/features/gaming/gaming-api.js";
import type { ByteProgress } from "@/features/gaming/read-response-bytes.js";

/**
 * Download one patch-note image (v1.8.5).
 *
 * The bytes come through the engine's allowlisted Steam-CDN proxy, so the
 * webview can rasterize them without CORS problems. The saved file carries a
 * credit bar under the image — game, patch note, source and "downloaded via
 * Vorynth". If a browser cannot rasterize the format, the original bytes are
 * downloaded unchanged rather than failing silently.
 */
export async function downloadGamingImage(input: {
	url: string;
	gameTitle: string;
	noteTitle: string;
	sourceLabel: string;
	dateLabel: string;
	/** Real byte progress while the engine proxy streams the image. */
	onProgress?: (progress: ByteProgress) => void;
}): Promise<void> {
	const blob = await fetchGamingImageFile(input.url, input.onProgress);
	const stem =
		`${slugify(input.gameTitle)}-${slugify(input.noteTitle)}`
			.slice(0, 90)
			.replace(/-+$/, "") || "patch-note-image";
	const credit: AttributionText = {
		line1: `${input.gameTitle} — ${input.noteTitle}`,
		line2: input.sourceLabel,
		line3: input.dateLabel,
	};
	// Rasterizing an animated GIF keeps only its first frame. Save the original
	// bytes so embedded animations survive; static formats still get the credit.
	if (blob.type === "image/gif" || /\.gif(?:[?#]|$)/i.test(input.url)) {
		downloadBlob(blob, `${stem}.gif`);
		return;
	}
	try {
		const image = await createImageBitmap(blob);
		const credited = await drawAttributionBar(image, credit);
		downloadBlob(credited, `${stem}-vorynth.png`);
	} catch {
		downloadBlob(blob, `${stem}.${extFromUrl(input.url, blob.type || null)}`);
	}
}
