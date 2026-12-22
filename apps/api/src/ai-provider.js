// The one place that talks to a model provider (ND-32). A key goes only to its own provider's host.
const PROVIDERS = {
  openrouter: { label: 'OpenRouter', url: 'https://openrouter.ai/api/v1/chat/completions', hint: 'provider/model-name' },
  openai: { label: 'ChatGPT (OpenAI)', url: 'https://api.openai.com/v1/chat/completions', hint: 'gpt-4o-mini' },
  anthropic: { label: 'Claude (Anthropic)', url: 'https://api.anthropic.com/v1/messages', hint: 'claude-sonnet-5-5' },
  gemini: { label: 'Gemini (Google)', url: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions', hint: 'gemini-2.5-flash' },
};

const REASONS = {
  401: 'the key was rejected', 402: 'the account has no credit for this model', 403: 'the key may not use this model',
  404: 'no model with that name', 429: 'too many requests, try again in a minute',
};

// An error whose fixed words may be shown to the owner. retry: the same call may well work a moment later.
const failure = (message, retry) => Object.assign(new Error(message), { safe: true, retry });

// Returns the model's text. Errors carry fixed words and a status number, never the key or the reply body.
async function askModel({ provider, apiKey, model }, { system, user, maxTokens }, fetchImpl = globalThis.fetch) {
  const { label, url } = PROVIDERS[provider];
  const anthropic = provider === 'anthropic';
  const headers = { 'content-type': 'application/json', ...(anthropic
    ? { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' } : { authorization: `Bearer ${apiKey}` }) };
  const turn = { role: 'user', content: user };
  const body = anthropic
    ? { model, system, max_tokens: maxTokens, messages: [turn] }
    : { model, messages: [{ role: 'system', content: system }, turn],
      [provider === 'openai' ? 'max_completion_tokens' : 'max_tokens']: maxTokens };
  let reply;
  try {
    // A redirect is an error, so the key never follows one to another host.
    reply = await fetchImpl(url, { method: 'POST', headers, body: JSON.stringify(body), redirect: 'error', signal: globalThis.AbortSignal.timeout(60_000) });
  } catch {
    throw failure(`Could not reach ${label}`, true);
  }
  if (!reply.ok) {
    const why = REASONS[reply.status];
    throw failure(`${label} answered with HTTP ${reply.status}${why ? `: ${why}` : ''}`,
      reply.status === 408 || reply.status === 429 || reply.status >= 500);
  }
  const data = await reply.json().catch(() => null);
  const text = anthropic
    ? data?.content?.filter((c) => c.type === 'text').map((c) => c.text).join('')
    : data?.choices?.[0]?.message?.content;
  if (typeof text !== 'string' || !text.trim()) throw failure(`${label} sent no reply text`, true);
  return text;
}

module.exports = { PROVIDERS, askModel };
