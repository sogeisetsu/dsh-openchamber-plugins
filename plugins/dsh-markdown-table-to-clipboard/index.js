/**
 * Host half of `dsh-markdown-table-to-clipboard`.
 *
 * The feature is entirely browser-side: a DOM observer decorates rendered
 * Markdown tables with a copy button, and the click path copies Markdown text
 * built from the rendered table. This row only keeps the package in the Client
 * boot graph, so `apply` has nothing to register.
 */
export function apply() {}
