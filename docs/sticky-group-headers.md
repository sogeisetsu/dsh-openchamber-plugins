# Sticky group headers: keeping the first row visible in a wheel-scrolled picker

A grouped model picker usually makes each group heading sticky so the provider
name stays visible while its rows scroll past. The sticky part is pure CSS. The
common complaint — "the heading is stuck and the first model is already hidden
under it" — is not a sticky-positioning bug; it is a **scroll landing** problem.
This note records the geometry, why snapping after the scroll fails, and the
wheel-controller recipe used by `dsh-model-favorites` 2.4.6–2.4.10.

Verified against the menu material recorded in
[`dsh-composer-model-seat-and-menu-material.md`](dsh-composer-model-seat-and-menu-material.md)
(DSH 0.3.0-rc.1) and the plugin sources at `dsh-model-favorites` 2.4.23. The
wheel controller was exercised in a headless Chromium fixture and shipped in
packed installs; a visual pass in the real picker is still unrecorded (see the
plugin README's verification section).

## Sticky works only in a real scrollport

The full styling recipe is in the menu-material note; the constraints that
decide whether the heading sticks at all are:

- The heading is a plain block (`position: sticky; top: 0`) inside its group
  container, which is `position: relative`. The clickable control is a button
  inside the band, not the sticky element itself. Because the containing block
  is the group, the next group pushes the previous heading out at its boundary.
- The scrollport must have a definite height. Give the menu an explicit height
  measured from its intrinsic children and the scrolling body
  `flex: 1 1 0; min-height: 0; overflow-y: auto`. A flex column whose only
  height is `max-height` can leave the body content-sized in Chromium, so the
  menu's `overflow: hidden` clips while `position: sticky` never engages.
- The band must be opaque: a solid menu surface with the group fill token
  (`--dsw-alias-menu-group-header-fill`) layered on top, or scrolling rows show
  through it. Leave no padding or margin between the scrollport's top edge and
  the band, or rows leak through the gap.
- The band stays in normal flow, so it reserves its own height while at rest;
  the first row starts directly below it with no spacer needed. A sticky band
  inside the list therefore differs from an overlay band drawn outside the
  list, which does need top padding on the list.

## Why the first row gets covered

With the group's flow top at `G`, the sticky band height `H` and the scroll
container's `scrollTop` at `T`, the first row's top sits `H − (T − G)` below
the scrollport's top edge:

```
content (top to bottom)         scrollport while scrolled into the group
group top (border-top)          ┌──────────────────────────────┐
sticky band, height H ≈ 32px    │ heading, stuck, 0 … H        │
first row, height ≈ 34px        │ first row top = H − (T − G)  │
…                               └──────────────────────────────┘
```

- `T = G`: the first row starts exactly at the band's lower edge — fully
  visible.
- `T = G + d` with `d > 0`: the band covers the top `d` px of the first row.
- `d ≥ row height` (34 px): the first row is fully covered, and the next row is
  already sliding under the band.

Rows passing underneath the heading while the user scrolls through a group is
intended sticky behaviour. What has to be avoided is **arriving** at a new
group with `d` already large: a native wheel notch travels roughly 100 px,
against a 32 px band and 34 px rows, so one notch can jump straight past the
group top and hide its first row. Touch momentum does the same.

`scroll-padding-top` and `scroll-margin-top` do not constrain native wheel or
touch scrolling; they only move the alignment target for `scrollIntoView`,
fragment navigation and scroll snapping. Keyboard focus has the same blind
spot: `scrollIntoView({ block: 'nearest' })` ignores the band, so a row can be
parked behind it. That path needs its own rule — compare the active row's top
with the scrollport top plus the band height of the row's group, and scroll up
when the row is behind the band (see `src/picker-effects.js` in
`dsh-model-favorites`).

## Why snapping after the scroll fails

The first two attempts at this in `dsh-model-favorites` both tried to correct
the scroll position after a scroll had already started:

| Version | Approach | Result |
| --- | --- | --- |
| 2.4.6 | Snap immediately, during the scroll animation | Failed: browser wheel animation and touch momentum keep moving after the snap and push the first row back under the band |
| 2.4.7 | Wait 150 ms for the gesture to settle, then pull back if the new group's top is at most 160 px past the viewport top; snap once per entry | Technically correct, but users read the pull-back as a backward jump |
| 2.4.8 | Take over wheel scrolling: clamp the downward target at the next group's top and add a detent | No backward jump; became the shipped approach |
| 2.4.9 | Aim the detent at the band's own flow top instead of the group's border-box top | Removes the 1 px strip left above the heading by the group hairline |
| 2.4.10 | Halve wheel travel and shorten the detent hold | One 100 px notch moves about 1.5 of the 34 px rows; the first row is harder to cover |

## The wheel-controller recipe

`src/picker-wheel.js` in `dsh-model-favorites` implements this; constants live
in `src/00-boot.js`.

1. Attach a `wheel` listener on the menu in the capture phase with
   `{ passive: false }`. Intercept only when the event target is inside the list
   body (which contains groups), `deltaY !== 0`, and Ctrl is not held (pinch
   zoom stays native). Call `preventDefault()` before touching the target.
2. Normalize `deltaMode` (line × 32, page × `clientHeight`) and scale the delta
   by 0.5, so a standard 100 px notch travels about 50 px — roughly 1.5 rows,
   not three.
3. Keep `current`, `target` and `lastWritten` per list body. A new wheel event
   after the animation has ended starts from the real `scrollTop`; events
   arriving mid-animation accumulate onto the pending target.
4. For downward deltas, first consume any remaining detent hold. If the rest of
   the delta would push the target past the nearest group-top boundary
   (`boundary > target + 0.5`), set the target to that boundary, set the hold to
   60 scaled px, and discard the overshoot. Upward deltas clear the hold.
5. Compute group-top boundaries from layout on every event:
   `groupRect.top − bodyRect.top + scrollTop + borderTopWidth`. Adding the
   border width targets the band's own flow top; the group's border-box top
   leaves the hairline strip above the stuck heading. Clamp the target to
   `[0, scrollHeight − clientHeight]`.
6. Animate with `requestAnimationFrame` as an exponential approach:
   `current += (target − current) * (1 − exp(−dt / 40 ms))`, snapping when the
   remaining difference is under 0.35 px. Clear the hold 160 ms after the last
   wheel event. Under `prefers-reduced-motion: reduce`, skip the animation and
   write the target directly.
7. Treat any outside scroll as authoritative: if the actual `scrollTop` differs
   from `lastWritten` by more than 1.5 px, a keyboard scroll, search reset,
   collapse or layout change moved the list, so adopt the actual position and
   drop the pending target.

The resulting motion: a downward notch that would cross the next group's top
stops exactly at that top, with the heading flush and the first row visible; the
following notch is absorbed by the hold (a 100 px notch is 50 scaled px against
a 60 px hold), and one more scrolls into the group. Touch, keyboard and
programmatic scrolling stay native. A touch fling can therefore still land past
a group top — an accepted trade-off of this approach, not an oversight.

## Alternatives

| Approach | Notes |
| --- | --- |
| Native scrolling, rows pass under the heading | What DSH's own `MenuGroup` sticky heading and the simpler pickers do. No JS. Adding `scroll-padding-top` handles keyboard/focus scrolling. It does not satisfy "heading and first row together on arrival" |
| Overlay heading outside the list | Used by OpenChamber's virtualized picker (per the todo log): native scroll, no wheel takeover, row height about 31 px. The list needs top padding equal to the band height, and keyboard scrolling needs the same manual offset |
| CSS scroll snapping | `scroll-snap-type` on the scrollport with group tops as snap targets. Not exercised in this repository; it changes the feel of all scrolling and does not provide the one-notch detent semantics |
| Wheel clamp + detent (this recipe) | Most control and the only one verified here, at the cost of maintaining a wheel controller and leaving touch/keyboard scroll native |

## Evidence

- Sticky band and scrollport structure:
  [`plugins/dsh-model-favorites/src/styles.js`](../plugins/dsh-model-favorites/src/styles.js)
  and [`src/picker-state.js`](../plugins/dsh-model-favorites/src/picker-state.js)
  (`fitMenu`).
- Wheel detent: [`src/picker-wheel.js`](../plugins/dsh-model-favorites/src/picker-wheel.js),
  constants in [`src/00-boot.js`](../plugins/dsh-model-favorites/src/00-boot.js).
- Keyboard row avoiding the band:
  [`src/picker-effects.js`](../plugins/dsh-model-favorites/src/picker-effects.js).
- Change history: [`todo/model-favorites-picker.md`](../todo/model-favorites-picker.md)
  (2.4.6–2.4.10 entries) and [`CHANGELOG.md`](../CHANGELOG.md).
- Verification: per the plugin README, the eased scroll, halved step, one-notch
  hold and detent were exercised in a Chromium fixture and shipped in packed
  installs; visual regression in the real picker is still outstanding.
