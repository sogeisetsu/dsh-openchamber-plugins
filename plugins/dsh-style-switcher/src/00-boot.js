window.__ModuleLoader__.load({
  id: 'dsh-style-switcher',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    let createPortal = null;
    try {
      const reactDom = require('react-dom');
      if (reactDom && typeof reactDom.createPortal === 'function') createPortal = reactDom.createPortal;
    } catch { /* keep the disclosure bubble inline when react-dom is unavailable */ }

    const NS = 'styleSwitcher';
    const SOURCE = 'dsh-style-switcher';
    const STORAGE_KEY = 'dsh-style-switcher.active';
    /** Legacy memory from versions that wrote DSH's own font settings; read once for migration. */
    const NATIVE_FONT_KEY = 'dsh-style-switcher.native-fonts';
    const SAFE_MODE_KEY = 'dsh-style-switcher.safe';
    const STYLE_ATTR = 'data-dsh-style';
    const FONTS_ATTR = 'data-dsh-fonts';
    const PANEL_KEY = 'style-switcher';
