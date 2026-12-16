/**
 * Host half of `dsh-markdown-table-to-clipboard`.
 *
 * The feature is entirely browser-side: a DOM observer decorates rendered
 * Markdown tables with copy buttons, and the click path copies Markdown text
 * or a PNG image built from the rendered table. This row only keeps the
 * package in the Client boot graph, so `apply` has nothing to register.
 */
export function apply() {}
