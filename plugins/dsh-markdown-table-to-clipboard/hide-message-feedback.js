/**
 * Host row for the like/dislike button visibility toggle.
 *
 * The feature is browser-side: the package's `client.js` registers the General
 * settings row that persists the preference and hides the feedback slot items
 * in assistant footers. This row exists so the bundle exposes the toggle as
 * its own component entry in the plugin manager; `apply` has nothing to
 * register on the Host.
 */
export function apply() {}
