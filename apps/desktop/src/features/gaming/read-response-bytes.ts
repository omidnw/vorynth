/**
 * Streamed byte reading for Gaming images (v1.8.5).
 *
 * The engine proxies Steam-CDN images and serves saved files with a
 * `Content-Length`, so the UI can show real size/remaining progress instead of
 * an indeterminate spinner. When a server omits the length, `total` stays null
 * and the caller shows the bytes downloaded so far.
 */

export interface ByteProgress {
	loaded: number;
	/** Null when the response did not declare a size. */
	total: number | null;
}

export async function readResponseBytes(
	response: Response,
	onProgress?: (progress: ByteProgress) => void,
): Promise<Blob> {
	const type = response.headers.get("content-type") ?? "";
	const declared = Number(response.headers.get("content-length"));
	const total = Number.isFinite(declared) && declared > 0 ? declared : null;
	if (!response.body) {
		const blob = await response.blob();
		onProgress?.({ loaded: blob.size, total: total ?? blob.size });
		return blob;
	}
	const reader = response.body.getReader();
	const chunks: BlobPart[] = [];
	let loaded = 0;
	onProgress?.({ loaded, total });
	for (;;) {
		const { done, value } = await reader.read();
		if (done) break;
		if (!value) continue;
		chunks.push(value as BlobPart);
		loaded += value.byteLength;
		onProgress?.({ loaded, total });
	}
	return new Blob(chunks, { type });
}
