/**
 * Network and audio helpers for dsh-selection-reader.
 *
 * All translation traffic goes to this bundle's own same-origin Host routes,
 * whose paths the caller supplies — this module never hard-codes a route, so
 * the Host half stays the only owner of them. The browser never talks to a
 * translation vendor directly, which is why there is no CORS work here.
 * Pronunciation is the one external audio GET, with a system-voice fallback.
 */
window.__ModuleLoader__.load({
	id: 'dsh-selection-reader',
	chunk: 'client.net.js',
	factory() {
		const DEFAULT_MAX_TEXT_CHARS = 4000;
		const AUDIO_START_TIMEOUT_MS = 4000;

		/**
		 * Build the transport bound to this bundle's two Host routes.
		 * @param {object} routes - `{ limits, translate }` same-origin paths.
		 */
		function createNet(routes) {
			let cachedLimits = null;

			async function getLimits(signal) {
				if (cachedLimits !== null) return cachedLimits;
				try {
					const response = await fetch(routes.limits, { signal });
					if (!response.ok) throw new Error(`limits HTTP ${response.status}`);
					const value = await response.json();
					const size = Number(value.maxTextChars);
					cachedLimits = {
						maxTextChars: Number.isFinite(size) && size > 1 ? Math.floor(size) : DEFAULT_MAX_TEXT_CHARS,
						translatorAvailable: value.translatorAvailable === true,
					};
				} catch {
					cachedLimits = { maxTextChars: DEFAULT_MAX_TEXT_CHARS, translatorAvailable: false };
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

			/**
			 * One POST to a Host route.
			 *
			 * A missing route answers with an empty body, so the payload is read as
			 * text first: calling `json()` there would surface a parser message
			 * instead of telling the user the Host half has not been reloaded.
			 */
			async function postRoute(path, request, signal, failureCode) {
				const response = await fetch(path, {
					method: 'POST',
					headers: { 'content-type': 'application/json' },
					body: JSON.stringify(request),
					signal,
				})
				const body = await response.text()
				let payload = null
				if (body !== '') {
					try { payload = JSON.parse(body) } catch { payload = null }
				}
				if (payload?.ok === true && response.ok) return payload
				const error = new Error(payload?.error?.message
					?? (body === ''
						? `route ${path} answered ${response.status} with no body — restart DSH so the updated Host half loads`
						: `route ${path} answered ${response.status}`))
				error.code = payload?.error?.code
					?? (body === '' ? 'ROUTE_UNAVAILABLE' : failureCode)
				error.failures = payload?.failures
				throw error
			}

			/** One fragment through the Host half; failures keep their code. */
			async function translateFragment(request, signal) {
				const value = await postRoute(routes.translate, request, signal, 'TRANSLATION_FAILED')
				return { text: value.text, route: value.route }
			}

			/** One fragment through the conversation's own model; slower, better on nuance. */
			async function aiTranslate(request, signal) {
				const value = await postRoute(routes.aiTranslate, request, signal, 'AI_FAILED')
				return { text: value.text, model: value.model, usage: value.usage ?? null }
			}

			return { getLimits, splitText, translateFragment, aiTranslate };
		}

		/**
		 * Youdao voice first, then the browser's own speech synthesis. Playback
		 * must be left running on success: pausing or clearing `src` right after
		 * the media becomes ready silences it.
		 */
		async function speak(word, accent) {
			const source = 'https://dict.youdao.com/dictvoice?audio=' + encodeURIComponent(word)
				+ '&type=' + (accent === 'uk' ? '1' : '2');
			if (typeof Audio !== 'undefined') {
				let audio = null;
				try {
					audio = new Audio(source);
					audio.preload = 'auto';
					audio.volume = 1;
					const started = await Promise.race([
						audio.play().then(() => true).catch(() => false),
						new Promise(resolve => setTimeout(() => resolve(false), AUDIO_START_TIMEOUT_MS)),
					]);
					if (started === true) return 'youdao';
					audio.pause();
					audio.src = '';
				} catch {
					try { audio?.pause(); } catch { /* already detached */ }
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
					// No voice available; the IPA and meanings are already on the card.
				}
			}
			return 'unavailable';
		}

		return { createNet, speak };
	},
});
