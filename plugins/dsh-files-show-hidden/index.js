/**
 * Host half of `dsh-files-show-hidden`.
 *
 * The features are entirely browser-side: a header toggle on the files page
 * that flips the file browser's own hidden-entry preference, and a collapse-all
 * button for the files page header and preview navigators. This row only keeps
 * the package in the Client boot graph, so `apply` has nothing to register.
 */
export function apply() {}
