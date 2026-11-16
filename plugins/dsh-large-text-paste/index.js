/**
 * Host half of `dsh-large-text-paste`.
 *
 * The feature is entirely browser-side: the composer's paste event is
 * intercepted in the page, the pasted block becomes a browser File, and the
 * existing composer attachment pipeline uploads it. This row only keeps the
 * package in the Client boot graph, so `apply` has nothing to register.
 */
export function apply() {}
