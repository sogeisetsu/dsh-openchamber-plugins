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
				'card.copy': 'Copy', 'card.copied': 'Copied', 'card.retry': 'Retry', 'card.retranslate': 'Retranslate',
				'card.target': 'Target', 'card.progress': 'Translating {i}/{n}',
				'card.routeHost': 'Host translation service', 'card.routeFallback': 'Fallback route',
				'card.error': 'Translation failed', 'card.playing': 'Playing…',
				'card.voiceSystem': 'System voice', 'card.voiceYoudao': 'Youdao voice', 'card.voiceNone': 'No voice available',
				'card.toSentence': 'Translate in context',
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
				'card.copy': '复制', 'card.copied': '已复制', 'card.retry': '重试', 'card.retranslate': '重译',
				'card.target': '目标语言', 'card.progress': '正在翻译 {i}/{n} 段',
				'card.routeHost': '宿主翻译服务', 'card.routeFallback': '回落路线',
				'card.error': '翻译失败', 'card.playing': '播放中…',
				'card.voiceSystem': '系统语音', 'card.voiceYoudao': '有道语音', 'card.voiceNone': '没有可用语音',
				'card.toSentence': '结合上下文翻译',
				'settings.title': '划词速查', 'settings.accent': '默认口音',
				'settings.accentUs': '美音', 'settings.accentUk': '英音', 'settings.engine': '引擎',
				'settings.engineAuto': '自动（必应 → 谷歌）', 'settings.engineBing': '必应', 'settings.engineGoogle': '谷歌',
				'settings.target': '目标语言', 'settings.dict': '离线词典',
				'settings.note': '设置保存在当前浏览器配置中，重启后仍然有效。',
			},
		};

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
				const fallbackTranslate = (key) => DICTS.en[key] ?? key;
				let translate = fallbackTranslate;
				try {
					ctx.locale.register(NS, DICTS);
					const bound = ctx.locale.bind(NS);
					translate = (key) => {
						try {
							const value = bound(key);
							return typeof value === 'string' && value !== '' ? value : fallbackTranslate(key);
						} catch {
							return fallbackTranslate(key);
						}
					};
				} catch {
					// Locale registration must never block activation.
				}

				const api = {
					React,
					t: (key) => translate(key),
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
