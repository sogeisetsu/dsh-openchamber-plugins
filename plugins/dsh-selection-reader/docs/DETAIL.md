# Selection reader

Select text in a settled chat message: the floating bar shows **Quote text**
and **Translate** side by side. Nothing is translated until you click Translate.

- **One English word** opens a word card: US and UK IPA, the currently selected
  default accent marked, a 🔊 button, and Chinese senses grouped by part of
  speech. Irregular forms such as `ran`, `mice` and `went` are looked up through
  the generated inflection map.
- **A sentence or paragraph** opens a translation card: source preview, target
  language selector, copy, retranslate, and a `Translating i/n` progress line
  when the text exceeds one request's limit. Completed fragments stay visible
  if a later fragment fails; retry starts from the failed one.
- The result card opens as a stand-alone overlay so its text stays selectable
  and clicking inside it never closes it. Escape or an outside click closes it.
- **Settings** → **Selection reader** holds the default accent, engine, target
  language and the offline-dictionary switch. It follows the host theme.

Translation goes through this bundle's own same-origin Host route, which calls
`ctx.translator` without a session id. If that service is missing or fails, the
route uses the anonymous Bing endpoint, then Google, and the card labels the
answer as a fallback route. No source text or translation is written to disk;
only the four preferences are persisted in this browser profile.

Pronunciation uses the Youdao voice endpoint with a three-second deadline and
falls back to `speechSynthesis`. Offline, the word card still shows IPA and
meanings, while sentence translation reports the network failure.
