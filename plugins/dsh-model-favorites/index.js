/**
 * dsh-model-favorites — Host half is intentionally empty.
 *
 * The star rows live in the composer model menu, which is entirely Client
 * territory (`conversation.input.model.options`). Favorites are persisted in
 * the browser profile's localStorage by the Client module; no Host service,
 * Config schema, or Session event is needed. This row exists only so the
 * package enters the Web boot graph and Plugin Manager can show its metadata.
 *
 * @module dsh-model-favorites
 */

/** No Host-side registration. */
export function apply() {}
