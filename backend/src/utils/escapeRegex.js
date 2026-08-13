// Escapes regex metacharacters in user- or LLM-supplied text before it's
// used to build a MongoDB $regex query (e.g. "search by name/title/skill").
// Without this, input containing characters like ( ) . * + ? could either
// throw on invalid patterns, match far more broadly than intended, or in
// pathological cases (e.g. nested quantifiers) cause slow, CPU-heavy
// queries. This applies to any text that reaches a RegExp() call, whether
// it came directly from a query param or indirectly through an AI agent's
// interpretation of a natural-language request.
const escapeRegex = (str = '') => String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

module.exports = { escapeRegex };
