/**
 * Client half of dsh-selection-reader.
 *
 * Two contributions: a "Translate" action in the chat selection surface, and
 * a Settings page. The dictionary is a package-local chunk loaded on demand,
 * so the normal page load stays small. All preferences live in this browser
 * profile's localStorage (settings only — no source or translated text).
 */
window.__ModuleLoader__.load({
	id: 'dsh-selection-reader',
	factory(require) {
		const React = require('react');
		const NS = 'selectionReader';
		const STORAGE_KEY = 'dsh.selection-reader.settings.v1';
		const DEFAULTS = { accent: 'us', engine: 'auto', targetLanguage: 'zh', offlineDict: true };

		const DICTS = {
			en: {
				'translate.add': 'Translate',
				'word.us': 'US', 'word.uk': 'UK', 'word.play': 'Pronounce', 'word.lemma': 'base form',
				'word.noDict': 'No offline entry; translated online instead.',
				'card.title': 'Selection reader',
				'card.close': 'Close',
				'card.translation': 'Translation',
				'card.copy': 'Copy', 'card.copied': 'Copied', 'card.retry': 'Retry', 'card.retranslate': 'Retranslate',
				'card.target': 'Target language', 'card.progress': 'Translating {i}/{n}',
				'card.viaBing': 'via Bing', 'card.viaGoogle': 'via Google',
				'card.sameAsSource': 'Translation is identical to the source text.',
				'card.error': 'Translation failed', 'card.playing': 'Playing…',
				'card.voiceSystem': 'System voice', 'card.voiceYoudao': 'Youdao voice', 'card.voiceNone': 'No voice available',
				'settings.title': 'Selection reader', 'settings.accent': 'Default accent',
				'settings.accentUs': 'American', 'settings.accentUk': 'British', 'settings.engine': 'Engine',
				'settings.engineAuto': 'Auto (Bing → Google)', 'settings.engineBing': 'Bing', 'settings.engineGoogle': 'Google',
				'settings.target': 'Target language', 'settings.dict': 'Offline dictionary',
				'settings.note': 'Preferences are kept in this browser profile and survive a restart.',
			},
			zh: {
				'translate.add': '翻译',
				'word.us': '美', 'word.uk': '英', 'word.play': '朗读', 'word.lemma': '原形',
				'word.noDict': '离线词典未收录，已改用翻译服务。',
				'card.title': '划词速查',
				'card.close': '关闭',
				'card.translation': '译文',
				'card.copy': '复制', 'card.copied': '已复制', 'card.retry': '重试', 'card.retranslate': '重译',
				'card.target': '目标语言', 'card.progress': '正在翻译 {i}/{n} 段',
				'card.viaBing': '经必应翻译', 'card.viaGoogle': '经谷歌翻译',
				'card.sameAsSource': '译文与原文相同（这段文字可能不需要翻译）。',
				'card.error': '翻译失败', 'card.playing': '播放中…',
				'card.voiceSystem': '系统语音', 'card.voiceYoudao': '有道语音', 'card.voiceNone': '没有可用语音',
				'settings.title': '划词速查', 'settings.accent': '默认口音',
				'settings.accentUs': '美音', 'settings.accentUk': '英音', 'settings.engine': '引擎',
				'settings.engineAuto': '自动（必应 → 谷歌）', 'settings.engineBing': '必应', 'settings.engineGoogle': '谷歌',
				'settings.target': '目标语言', 'settings.dict': '离线词典',
				'settings.note': '设置保存在当前浏览器配置中，重启后仍然有效。',
			},
		};

		/** Interactive states inline style cannot express: hover, focus ring, scrollbar. */
		const CSS = `
.sr-btn{box-sizing:border-box;height:28px;padding:0 10px;border:0;border-radius:6px;
  background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;
  line-height:1;cursor:pointer;transition:background 90ms ease}
.sr-btn:hover:not(:disabled){background:var(--dsw-alias-bg-layer-2)}
.sr-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.sr-btn:disabled{opacity:.5;cursor:default}
.sr-btn-primary{background:var(--dsw-alias-bg-layer-2)}
.sr-text-btn{color:var(--dsw-alias-label-secondary)}
.sr-text-btn:hover:not(:disabled){color:var(--dsw-alias-label-primary)}
.sr-icon-btn{width:28px;padding:0;color:var(--dsw-alias-label-secondary);font-size:15px}
.sr-floating{background:var(--dsw-alias-button-floating-fill);border-radius:999px;
  box-shadow:var(--dsw-elevation-panel);font:var(--dsw-font-xs-13);padding:5px 10px;height:auto}
.sr-floating:hover:not(:disabled){background:var(--dsw-alias-button-floating-hover)}
.sr-chip{display:inline-flex;align-items:center;height:26px;padding:0 8px;
  border:1px solid transparent;color:var(--dsw-alias-label-secondary)}
.sr-chip-on{border-color:var(--dsw-alias-border-l1);color:var(--dsw-alias-label-primary)}
.sr-select{box-sizing:border-box;height:28px;padding:0 6px;border-radius:6px;
  border:1px solid var(--dsw-alias-border-l1);background:transparent;
  color:var(--dsw-alias-label-primary);font:var(--dsw-font-xs-13)}
.sr-card{position:relative}
.sr-close{position:absolute;right:6px;top:6px;z-index:1}
.sr-card::-webkit-scrollbar{width:10px}
.sr-card::-webkit-scrollbar-thumb{background:var(--dsw-alias-border-l2);border-radius:5px;
  border:2px solid transparent;background-clip:content-box}
`;

		function readSettings() {
			try {
				const raw = localStorage.getItem(STORAGE_KEY);
				if (raw === null) return { ...DEFAULTS };
				const parsed = JSON.parse(raw);
				if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return { ...DEFAULTS };
				return {
					accent: parsed.accent === 'uk' ? 'uk' : 'us',
					engine: ['auto', 'bing', 'google'].includes(parsed.engine) ? parsed.engine : 'auto',
					targetLanguage: typeof parsed.targetLanguage === 'string' && /^[A-Za-z-]{2,20}$/.test(parsed.targetLanguage)
						? parsed.targetLanguage : 'zh',
					offlineDict: parsed.offlineDict !== false,
				};
			} catch {
				return { ...DEFAULTS };
			}
		}

		return {
			inject: ['slots', 'locale', 'uiConversation'],
			async apply(ctx) {
				const settings = readSettings();
				const listeners = new Set();
				// One package stylesheet for hover, focus ring and scrollbar states:
				// inline style cannot express pseudo-classes.
				try {
					ctx.effect(() => {
						const tag = document.createElement('style');
						tag.dataset.selectionReader = '';
						tag.textContent = CSS;
						document.head.append(tag);
						return () => { tag.remove() };
					}, 'selection-reader: styles');
				} catch {
					// A blocked stylesheet leaves plain but usable controls.
				}
				// Register as an effect so a remount releases the dictionaries. A
				// duplicate registration would otherwise throw on every later
				// apply and silently leave this plugin on its English fallback.
				try {
					ctx.effect(() => ctx.locale.register(NS, DICTS), 'selection-reader: dictionaries');
				} catch {
					// An already-owned namespace keeps the previous dictionaries usable.
				}
				let bound = null;
				try {
					bound = ctx.locale.bind(NS);
				} catch {
					bound = null;
				}
				/** Active locale id, e.g. "zh" or "en". */
				const activeLocale = () => {
					try {
						const active = ctx.locale.getSnapshot()?.active;
						return typeof active === 'string' ? active : 'en';
					} catch {
						return 'en';
					}
				};
				/**
				 * Resolve one string. The local dictionary is authoritative for this
				 * plugin: a stale namespace registration left over from an earlier
				 * mount must never degrade a label to its raw key.
				 */
				const translate = (key) => {
					const active = activeLocale();
					const dict = DICTS[active] ?? DICTS[active.split('-')[0]] ?? DICTS.en;
					const local = dict[key] ?? DICTS.en[key];
					if (local !== undefined) return local;
					if (bound !== null) {
						try {
							const value = bound(key);
							if (typeof value === 'string' && value !== '' && value !== key) return value;
						} catch {
							// Fall through to the raw key.
						}
					}
					return key;
				};

				const api = {
					React,
					t: (key) => translate(key),
					/** Re-render hook for a live language switch. */
					onLocaleChange(listener) {
						try {
							return ctx.on('locale/change', listener);
						} catch {
							return () => {};
						}
					},
					net: null,
					settings: () => ({ ...settings }),
					subscribe(listener) {
						listeners.add(listener);
						return () => listeners.delete(listener);
					},
					updateSettings(patch) {
						Object.assign(settings, patch);
						try { localStorage.setItem(STORAGE_KEY, JSON.stringify(settings)); } catch { /* private mode */ }
						for (const listener of listeners) listener();
					},
					lookup(word) {
						if (dictionary === null) return null;
						const value = word.trim();
						if (!/^[A-Za-z]+(?:[-'][A-Za-z]+)*$/.test(value)) return null;
						const lower = value.toLowerCase();
						const lemma = dictionary.entries[lower] !== undefined
							? lower : (dictionary.inflections[lower] ?? null);
						if (lemma === null || dictionary.entries[lemma] === undefined) return null;
						return {
							word: value,
							lemma,
							entry: dictionary.entries[lemma],
							ipa: dictionary.ipa[lemma] ?? {},
							fromDict: true,
						};
					},
				};

				let dictionary = null;
				try {
					[api.net, dictionary] = await Promise.all([
						require.async('./client.net.js'),
						require.async('./client.dictionary.js'),
					]);
				} catch {
					api.net = {
						getLimits: async () => ({ maxTextChars: 4000, translatorAvailable: false }),
						splitText: (text) => [text],
						translateFragment: async () => { throw new Error('selection-reader: network helper unavailable'); },
						speak: async () => 'unavailable',
					};
				}

				const { createUI } = await require.async('./client.ui.js');
				const { SelectionAction, ResultOverlay, SettingsSection } = createUI(api);

				ctx.effect(() => ctx.uiConversation.interactions.register({
					id: 'translate',
					onInteraction(request) {
						if (request.trigger !== 'selection') return;
						const value = request.readText();
						if (typeof value !== 'string' || value.trim() === '') return;
						request.open();
					},
				}), 'selection-reader: selection interaction');

				// The floating bar renders only the keyed occupant chosen by the
				// first interaction that calls open(). The built-in quote plugin
				// registers before us and opens for every selection, so our own
				// 'translate' key would never be shown. Occupy 'quote' as well and
				// render both actions there; keep 'translate' as a fallback for
				// profiles where message-quotes is absent. Unload restores the
				// original quote occupant because slot registrations are effects.
				// Bind the quote occupant to the built-in messageQuotes namespace so
				// the Quote text button uses the host dictionary and follows the
				// active UI language, exactly as the shipped button does.
				ctx.slots.inject('conversation.chat.text-interaction', () => ctx.slots.register({
					name: 'conversation.chat.text-interaction', key: 'quote', priority: -10, locale: 'messageQuotes',
				}, SelectionAction));
				ctx.slots.inject('conversation.chat.text-interaction', () => ctx.slots.register({
					name: 'conversation.chat.text-interaction', key: 'translate', locale: NS,
				}, SelectionAction));

				// The result card lives in shell.overlay, outside the selection
				// surface: the host dismisses that surface on every selectionchange,
				// which otherwise makes card text unselectable and closes on click.
				ctx.slots.inject('shell.overlay', () => ctx.slots.register({
					name: 'shell.overlay', id: 'selection-reader.card', locale: NS,
				}, ResultOverlay));

				ctx.slots.inject('settings.section', () => ctx.slots.register({
					name: 'settings.section', id: 'selection-reader', order: 100,
					label: () => api.t('settings.title'),
				}, SettingsSection));
			},
		};
	},
});
