    // -------------------------------------------------------------------------
    // Search: every token must match a model field by substring. Consonant-only
    // abbreviations may also match one word's consonant skeleton ("dpsk" ->
    // "DeepSeek"). A real word such as "fast" gets no scattered-letter fallback,
    // so it must not match "Flash Lite" just because f-a-s-t appear in order.
    // -------------------------------------------------------------------------
    function tokenizeQuery(query) {
      return String(query ?? '')
        .toLocaleLowerCase()
        .split(/[^\p{L}\p{N}]+/u)
        .filter(Boolean);
    }

    function matchesAbbreviation(word, token) {
      const letters = word.replace(/[aeiou]/g, '');
      return letters.length >= token.length && letters.startsWith(token);
    }

    function matchesSearchToken(field, token) {
      if (field.includes(token)) return true;
      // Typed abbreviations are consonant clusters; ordinary words (which contain
      // a vowel) only ever take the substring path above.
      if (token.length < 3 || /[aeiou]/.test(token)) return false;
      return field.split(/[^\p{L}\p{N}]+/u).some(word => matchesAbbreviation(word, token));
    }

    function matchesModelQuery(entry, query) {
      const tokens = tokenizeQuery(query);
      if (tokens.length === 0) return true;
      const fields = [
        String(entry.model.name ?? '').toLocaleLowerCase(),
        String(entry.model.id ?? '').toLocaleLowerCase(),
        String(entry.providerName ?? '').toLocaleLowerCase()
      ];
      return tokens.every(token => fields.some(field => matchesSearchToken(field, token)));
    }

