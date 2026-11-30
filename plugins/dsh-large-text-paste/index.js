/**
 * Host half of `dsh-large-text-paste`.
 *
 * The paste interception and preview presentation are browser-side. This half
 * serves the already-stored bytes of a pasted-text attachment back to the
 * browser, because DSH exposes no Client read for generic file attachments
 * (the Client image read is image-only). The route is a content-addressed
 * capability: it only reads an object whose sha256 id and byte length the
 * caller supplies, and the Host verifies both while reading. A same-origin
 * request header keeps a cross-site page from reading the response.
 *
 * Reads stay restricted to files this feature creates (`pasted-context-N.txt`)
 * and to a bounded preview size; everything else answers 404, so the route
 * cannot become a general attachment browser.
 */

/** Preview route path; the Client half fetches exactly this address. */
const ROUTE_PATH = '/dsh-large-text-paste/attachment'

/** Header the Client sets on its same-origin fetch; cross-site pages cannot. */
const REQUEST_HEADER = 'x-dsh-large-text-paste'

/** Preview reads are capped so a huge pasted block cannot be buffered here. */
const MAX_PREVIEW_BYTES = 8 * 1024 * 1024

/** Names this route will serve back. */
const PASTED_NAME = /^pasted-context-\d+\.txt$/

/** One branded content-addressed attachment id accepted by the store. */
const DIGEST = /^sha256:[0-9a-f]{64}$/

function textResponse(body, status, headers = {}) {
	return new Response(body, {
		status,
		headers: {
			'content-type': 'text/plain; charset=utf-8',
			'cache-control': 'no-store',
			'x-content-type-options': 'nosniff',
			...headers,
		},
	})
}

/**
 * Answer one preview read.
 * @param attachments - Host attachment service.
 * @param request - same-origin GET.
 * @returns the stored text, or a small refusal.
 */
async function preview(attachments, request) {
	if (request.method !== 'GET') return textResponse('method not allowed', 405, { allow: 'GET' })
	if (request.headers.get(REQUEST_HEADER) !== '1') return textResponse('forbidden', 403)
	let url
	try {
		url = new URL(request.url)
	} catch {
		// A malformed request URL is a bad request, not a server error.
		return textResponse('not found', 404)
	}
	const id = url.searchParams.get('id') ?? ''
	const name = url.searchParams.get('name') ?? ''
	// A missing `bytes` would make Number(null) === 0 and pass the range check,
	// so require the parameter to be present and decimal before converting.
	const rawBytes = url.searchParams.get('bytes')
	if (!DIGEST.test(id) || !PASTED_NAME.test(name) || rawBytes === null || !/^\d+$/.test(rawBytes)) {
		return textResponse('not found', 404)
	}
	// `^\d+$` above already rules out negatives; this rejects overflow and the cap.
	const bytes = Number(rawBytes)
	if (!Number.isSafeInteger(bytes) || bytes > MAX_PREVIEW_BYTES) {
		return textResponse('preview unavailable', 413)
	}
	const chunks = []
	let streamedBytes = 0
	try {
		// The store re-verifies digest and byte length before the stream settles.
		// Count the bytes actually read too: the declared length is caller input,
		// so the cap must not depend on it being honest.
		for await (const chunk of attachments.readFileStream({ attachmentId: id, name, bytes }, request.signal)) {
			const buffer = Buffer.from(chunk)
			streamedBytes += buffer.length
			if (streamedBytes > MAX_PREVIEW_BYTES) return textResponse('preview unavailable', 413)
			chunks.push(buffer)
		}
	} catch (error) {
		// A missing attachment is a normal 404; log everything else so a broken
		// store or a bad request is not silently reported as "not found".
		console.error('[dsh-large-text-paste] preview read failed', error)
		return textResponse('not found', 404)
	}
	return textResponse(Buffer.concat(chunks), 200)
}

/**
 * Register the preview route when the Host serves a Web GUI.
 * @param ctx - Host plugin context.
 */
export function apply(ctx) {
	ctx.inject(['webServer', 'attachments'], (scope) => {
		scope.effect(() => scope.webServer.register({
			kind: 'exact',
			path: ROUTE_PATH,
			resource: request => preview(scope.attachments, request),
		}), 'large-text-paste: attachment preview route')
	})
}
