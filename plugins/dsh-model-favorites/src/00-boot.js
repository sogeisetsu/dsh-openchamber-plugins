/**
 * dsh-model-favorites — an OpenChamber-style replacement for the DSH composer model selector.
 *
 * DSH's composer model seat (`conversation.input.model`) is a *single* slot: a
 * dynamic registration shadows the shipped `ModelSelect` (the renderer assigns
 * dynamic entries a lower priority, which makes them the winner). That is the
 * only supported way to put an independent, clickable star on every model row,
 * because the shipped list has no per-row extension point.
 *
 * Three child seats are rendered by this component exactly as the shipped one
 * does, so existing contributions keep working:
 *   - `conversation.input.model.label` (inline, single) — provider inline
 *     labels; without a contribution the fallback renders the catalog
 *     model.badge (e.g. dsh-opencode-go 0.7+'s quota multiplier);
 *   - `conversation.input.model.options` (list) — e.g. the Agent Teams switch;
 *   - `conversation.input.model.pane` (keyed) — the pane the shipped selector
 *     opens from its options row (e.g. Agent Teams settings). Omitting it
 *     sends the row's `openPane` call into nothing.
 *
 * Data and writes ride the same per-session `ctx.modelDirectories` controller
 * the shipped selector and the `/model` popup share, so the three entries stay
 * in sync. Favorites are stored in the browser profile's localStorage as
 * `{ provider, model }` pairs only — no keys, URLs, or credentials.
 */

window.__ModuleLoader__.load({
  id: 'dsh-model-favorites',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    let createPortal = null;
    try {
      const dom = require('react-dom');
      if (typeof dom?.createPortal === 'function') createPortal = dom.createPortal;
    } catch { /* inline fallback keeps the picker usable without react-dom */ }

    const NS = 'modelFavorites';
    const STORAGE_KEY = 'dsh.model-favorites.v1';
    const MAX_FAVORITES = 64;
    const RECENT_STORAGE_KEY = 'dsh.model-favorites.recent.v1';
    const MAX_RECENT = 8;
    const PROVIDER_ORDER_STORAGE_KEY = 'dsh.model-favorites.provider-order.v1';
    const EFFORT_STORAGE_KEY = 'dsh.model-favorites.effort.v1';
    const EFFORT_MEMORY_ENABLED_KEY = 'dsh.model-favorites.remember-effort.v1';
    const CARD_POINTER_DELAY_MS = 450;
    const CARD_KEYBOARD_DELAY_MS = 120;
    const CARD_TOUCH_DELAY_MS = 500;
    // Sticky group bands sit over rows scrolling beneath them. Instead of
    // letting a whole wheel notch land past a group's top and then snapping
    // back, the wheel controller eases scrolling itself and stops once at the
    // next group's top before the target crosses it, so the header and first
    // model stay visible together. Further wheel travel passes the detent.
    // Halving the wheel delta makes a standard 100px notch travel ~1.5 of the
    // 34px model rows; the 60px hold absorbs about one halved notch at a
    // group boundary before the following notch scrolls into the group.
    const WHEEL_SCROLL_SCALE = 0.5;
    const WHEEL_SCROLL_TAU_MS = 40;
    const WHEEL_DETENT_HOLD_PX = 60;
    const WHEEL_DETENT_IDLE_MS = 160;
    const CSS_ID = 'dsh-model-favorites/picker.v2.css';
    // Used only while DSH's text font is untouched; a user/beautifier font wins.
    const SOURCE_HAN_STACK = "'Source Han Sans SC', 'Source Han Sans', 'Source Han Sans CN', 'Noto Sans CJK SC', 'Noto Sans SC', '思源黑体'";
