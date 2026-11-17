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
	const url = new URL(request.url)
	const id = url.searchParams.get('id') ?? ''
	const name = url.searchParams.get('name') ?? ''
	const bytes = Number(url.searchParams.get('bytes'))
	if (!DIGEST.test(id) || !PASTED_NAME.test(name)) return textResponse('not found', 404)
	if (!Number.isSafeInteger(bytes) || bytes < 0 || bytes > MAX_PREVIEW_BYTES) {
		return textResponse('preview unavailable', 413)
	}
	const chunks = []
	try {
		// The store re-verifies digest and byte length before the stream settles.
		for await (const chunk of attachments.readFileStream({ attachmentId: id, name, bytes }, request.signal)) {
			chunks.push(Buffer.from(chunk))
		}
	} catch {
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
