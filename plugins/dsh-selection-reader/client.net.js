/**
 * Network and audio helpers for dsh-selection-reader.
 *
 * All translation traffic goes to this bundle's own same-origin Host routes,
 * which delegate to ctx.translator. The browser never talks to a translation
 * vendor directly, so there is no CORS work here. Pronunciation is the one
 * external audio GET, with a speechSynthesis fallback when it cannot answer.
 */
window.__ModuleLoader__.load({
	id: 'dsh-selection-reader',
	chunk: 'client.net.js',
	factory() {
		const LIMITS = 'selection-reader/limits';
		const TRANSLATE = 'selection-reader/translate';
		let cachedLimits = null;

		async function getLimits(signal) {
			if (cachedLimits !== null) return cachedLimits;
			try {
				const response = await fetch(LIMITS, { signal });
				if (!response.ok) throw new Error(`limits HTTP ${response.status}`);
				const value = await response.json();
				const size = Number(value.maxTextChars);
				cachedLimits = {
					maxTextChars: Number.isFinite(size) && size > 1 ? Math.floor(size) : 4000,
					translatorAvailable: value.translatorAvailable === true,
				};
			} catch {
				cachedLimits = { maxTextChars: 4000, translatorAvailable: false };
			}
			return cachedLimits;
		}

		/** Split on paragraph, then sentence, then code-unit boundaries (surrogate-safe). */
		function splitText(text, size) {
			const limit = Math.max(2, Math.floor(size));
			const parts = [];
			for (const paragraph of String(text).split(/\n{2,}/u)) {
				if (paragraph.length <= limit) {
					if (paragraph.length > 0) parts.push(paragraph);
					continue;
				}
				let sentence = '';
				for (const piece of paragraph.split(/(?<=[.!?。！？;；])\s+/u)) {
					if (sentence === '') {
						sentence = piece;
					} else if ((sentence + ' ' + piece).length <= limit) {
						sentence += ' ' + piece;
					} else {
						parts.push(sentence);
						sentence = piece;
					}
					while (sentence.length > limit) {
						let cut = limit;
						if (sentence.charCodeAt(cut - 1) >= 0xd800 && sentence.charCodeAt(cut - 1) <= 0xdbff) cut -= 1;
						parts.push(sentence.slice(0, cut));
						sentence = sentence.slice(cut);
					}
				}
				if (sentence.length > 0) parts.push(sentence);
			}
			return parts.length > 0 ? parts : [String(text)];
		}

		async function translateFragment(request, signal) {
			const response = await fetch(TRANSLATE, {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify(request),
				signal,
			});
			const value = await response.json();
			if (!response.ok || value?.ok !== true) {
				const error = new Error(value?.error?.message ?? `translation HTTP ${response.status}`);
				error.code = value?.error?.code ?? 'TRANSLATION_FAILED';
				error.failures = value?.failures;
				throw error;
			}
			return { text: value.text, route: value.route };
		}

		/** Youdao voice first (3 s), then the browser's own speech synthesis. */
		async function speak(word, accent) {
			const source = 'https://dict.youdao.com/dictvoice?audio=' + encodeURIComponent(word)
				+ '&type=' + (accent === 'uk' ? '1' : '2');
			if (typeof Audio !== 'undefined') {
				try {
					const route = await new Promise((resolve, reject) => {
						const audio = new Audio(source);
						let done = false;
						const finish = (ok) => {
							if (done) return;
							done = true;
							clearTimeout(timer);
							audio.pause();
							audio.src = '';
							ok ? resolve('youdao') : reject(new Error('audio timeout'));
						};
						const timer = setTimeout(() => finish(false), 3000);
						audio.addEventListener('canplaythrough', () => finish(true), { once: true });
						audio.addEventListener('error', () => finish(false), { once: true });
						try {
							const playing = audio.play();
							if (playing && typeof playing.catch === 'function') playing.catch(() => finish(false));
						} catch {
							finish(false);
						}
					});
					return route;
				} catch {
					// fall through to the system voice
				}
			}
			const synth = typeof window === 'undefined' ? null : window.speechSynthesis;
			if (synth && typeof SpeechSynthesisUtterance !== 'undefined') {
				try {
					synth.cancel();
					const utterance = new SpeechSynthesisUtterance(word);
					utterance.lang = accent === 'uk' ? 'en-GB' : 'en-US';
					utterance.rate = 0.9;
					synth.speak(utterance);
					return 'system';
				} catch {
					// no voice available; the IPA and meanings are already on the card
				}
			}
			return 'unavailable';
		}

		return { getLimits, splitText, translateFragment, speak };
	},
});
