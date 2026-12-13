/**
 * Network and audio helpers for dsh-selection-tools.
 *
 * All translation traffic goes to this bundle's own same-origin Host routes,
 * whose paths the caller supplies — this module never hard-codes a route, so
 * the Host half stays the only owner of them. The browser never talks to a
 * translation vendor directly, which is why there is no CORS work here.
 * Pronunciation is the one external audio GET, with a system-voice fallback.
 */
window.__ModuleLoader__.load({
	id: 'dsh-selection-tools',
	chunk: 'client.net.js',
	factory() {
		const DEFAULT_MAX_TEXT_CHARS = 4000;
		const AUDIO_START_TIMEOUT_MS = 4000;

		/**
		 * Build the transport bound to this bundle's Host routes.
		 * @param {object} routes - same-origin paths (limits, translate, models, AI).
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
				return { text: value.text, model: value.model, usage: value.usage ?? null, hadReasoning: value.hadReasoning ?? false, effort: value.effort, effortMode: value.effortMode, effortReason: value.effortReason, effortDetail: value.effortDetail }
			}

			/**
			 * Model routes the profile can offer for translation: one entry per
			 * provider with its selectable models. A missing route or an empty
			 * answer is a normal state (the picker then offers only "follow the
			 * conversation"), never an error the settings page has to handle.
			 */
			async function getModels(signal) {
				try {
					const response = await fetch(routes.models, { signal })
					if (!response.ok) return []
					const value = await response.json()
					if (value?.ok !== true || !Array.isArray(value.providers)) return []
					return value.providers
						.filter((group) => group && typeof group.provider === 'string' && Array.isArray(group.models))
						.map((group) => ({
							provider: group.provider,
							name: typeof group.name === 'string' ? group.name : group.provider,
							models: group.models
								.filter((model) => model && typeof model.id === 'string')
								.map((model) => ({ id: model.id, name: typeof model.name === 'string' ? model.name : model.id })),
						}))
						.filter((group) => group.models.length > 0)
				} catch {
					return []
				}
			}

			/**
			 * Same request over the SSE stream route: 'connected' on open,
			 * 'reasoning' once on the first reasoning chunk, 'text' once on the
			 * first text chunk, then a terminal 'done' or 'error' event.
			 * An empty-body reply means the updated Host half is not loaded, so
			 * it throws ROUTE_UNAVAILABLE and the caller falls back to POST.
			 */
			async function aiTranslateStream(request, signal, onPhase) {
				const path = routes.aiTranslateStream
				const response = await fetch(path, {
					method: 'POST',
					headers: { 'content-type': 'application/json' },
					body: JSON.stringify(request),
					signal,
				})
				if (!response.ok) {
					const body = await response.text()
					let payload = null
					if (body !== '') {
						try { payload = JSON.parse(body) } catch { payload = null }
					}
					const error = new Error(payload?.error?.message
						?? (body === ''
							? `route ${path} answered ${response.status} with no body — restart DSH so the updated Host half loads`
							: `route ${path} answered ${response.status}`))
					error.code = payload?.error?.code
						?? (body === '' ? 'ROUTE_UNAVAILABLE' : 'AI_FAILED')
					throw error
				}
				const contentType = response.headers?.get?.('content-type') ?? ''
				if (!contentType.includes('text/event-stream')) {
					const body = await response.text()
					let payload = null
					if (body !== '') {
						try { payload = JSON.parse(body) } catch { payload = null }
					}
					if (payload?.ok === true) {
						return {
							text: payload.text, model: payload.model, usage: payload.usage ?? null,
							hadReasoning: payload.hadReasoning ?? false, effort: payload.effort, effortMode: payload.effortMode, effortReason: payload.effortReason, effortDetail: payload.effortDetail,
						}
					}
					const error = new Error(payload?.error?.message
						?? (body === ''
							? `route ${path} answered ${response.status} with no body — restart DSH so the updated Host half loads`
							: `route ${path} did not answer an event stream`))
					error.code = payload?.error?.code
						?? (body === '' ? 'ROUTE_UNAVAILABLE' : 'AI_FAILED')
					throw error
				}
				if (!response.body || typeof response.body.getReader !== 'function') {
					const error = new Error('streaming is not supported in this browser')
					error.code = 'AI_FAILED'
					throw error
				}
				const reader = response.body.getReader()
				if (signal) {
					signal.addEventListener('abort', () => {
						// cancel() rejects asynchronously once the stream is released, and
						// a try/catch cannot see that rejection; swallow it explicitly.
						void reader.cancel().catch(() => { /* already settled */ })
					}, { once: true })
				}
				const decoder = new TextDecoder()
				let buffer = ''
				let seenEvent = false
				const processBlock = (block) => {
					let name = ''
					const dataLines = []
					for (const line of block.split(/\r?\n/)) {
						if (line.startsWith('event:')) name = line.slice(6).trim()
						else if (line.startsWith('data:')) dataLines.push(line.slice(5).trim())
					}
					if (name === '' || dataLines.length === 0) return null
					seenEvent = true
					let data = null
					try { data = JSON.parse(dataLines.join('\n')) } catch { return { name, data: null } }
					return { name, data }
				}
				try {
					while (true) {
						const { done, value } = await reader.read()
						if (done) break
						buffer += decoder.decode(value, { stream: true })
						const blocks = buffer.split(/(?:\r?\n){2}/)
						buffer = blocks.pop() ?? ''
						for (const block of blocks) {
							if (block.trim() === '') continue
							const parsed = processBlock(block)
							if (parsed === null) continue
							const { name, data } = parsed
							if (name === 'reasoning') {
								try { onPhase?.('thinking') } catch { /* listener-only */ }
							} else if (name === 'text') {
								try { onPhase?.('outputting') } catch { /* listener-only */ }
							} else if (name === 'done') {
								return {
									text: data?.text, model: data?.model, usage: data?.usage ?? null,
									hadReasoning: data?.hadReasoning ?? false, effort: data?.effort, effortMode: data?.effortMode, effortReason: data?.effortReason, effortDetail: data?.effortDetail,
								}
							} else if (name === 'error') {
								const error = new Error(data?.error?.message ?? `route ${path} reported a stream error`)
								error.code = data?.error?.code ?? 'AI_FAILED'
								throw error
							}
						}
					}
					buffer += decoder.decode()
					if (buffer.trim() !== '') {
						const parsed = processBlock(buffer)
						if (parsed !== null) {
							if (parsed.name === 'done') {
								return {
									text: parsed.data?.text, model: parsed.data?.model, usage: parsed.data?.usage ?? null,
									hadReasoning: parsed.data?.hadReasoning ?? false, effort: parsed.data?.effort, effortMode: parsed.data?.effortMode, effortReason: parsed.data?.effortReason, effortDetail: parsed.data?.effortDetail,
								}
							}
							if (parsed.name === 'error') {
								const error = new Error(parsed.data?.error?.message ?? `route ${path} reported a stream error`)
								error.code = parsed.data?.error?.code ?? 'AI_FAILED'
								throw error
							}
						}
					}
				} finally {
					try { reader.releaseLock() } catch { /* already released */ }
				}
				const error = new Error(seenEvent
					? `route ${path} closed the stream without a result`
					: `route ${path} answered ${response.status} with no body — restart DSH so the updated Host half loads`)
				error.code = seenEvent ? 'AI_FAILED' : 'ROUTE_UNAVAILABLE'
				throw error
			}

			return { getLimits, splitText, translateFragment, aiTranslate, aiTranslateStream, getModels };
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
