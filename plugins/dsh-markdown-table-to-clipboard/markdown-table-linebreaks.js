/**
 * Host row for the table-cell line-break component.
 *
 * The feature is browser-side: literal `<br>` tags inside Markdown table cells
 * in assistant replies and the right-sidebar Markdown preview become line
 * breaks, and copied Markdown or PNG exports keep those breaks. This row only
 * makes the feature a separately addressable component in the bundle; `apply`
 * has nothing to register on the Host.
 */
export function apply() {}
