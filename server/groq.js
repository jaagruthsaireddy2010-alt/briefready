import Groq from 'groq-sdk';

// Calls Groq only (used as V6 second-opinion checker and backup extractor).
// Never logs prompts or API keys.

const DEFAULT_GROQ_MODEL = 'openai/gpt-oss-120b';

function withTimeout(promise, timeoutMs) {
  let timerId;
  const timeoutPromise = new Promise((_, reject) => {
    timerId = setTimeout(() => {
      const err = new Error('Groq request timed out');
      err.code = 'AI_TIMEOUT';
      reject(err);
    }, timeoutMs);
  });

  return Promise.race([promise, timeoutPromise]).finally(() => {
    clearTimeout(timerId);
  });
}

export function hasGroqKey() {
  const key = (process.env.GROQ_API_KEY || '').trim();
  return Boolean(key && key !== 'your_groq_key_here');
}

export async function callGroqJson({
  systemInstruction,
  userPrompt,
  schemaName,
  schema,
  timeoutMs = 15000,
}) {
  if (!hasGroqKey()) {
    const err = new Error('Groq API key is not configured');
    err.code = 'NO_KEY';
    throw err;
  }

  const model = (process.env.GROQ_MODEL || DEFAULT_GROQ_MODEL).trim();
  const groq = new Groq({ apiKey: process.env.GROQ_API_KEY.trim() });

  const requestBody = {
    model,
    messages: [
      { role: 'system', content: systemInstruction },
      { role: 'user', content: userPrompt },
    ],
    response_format: {
      type: 'json_schema',
      json_schema: {
        name: schemaName,
        strict: true,
        schema,
      },
    },
  };

  // Use low reasoning effort on GPT-OSS models to stay fast and save free daily tokens.
  if (model.toLowerCase().includes('gpt-oss')) {
    requestBody.reasoning_effort = 'low';
  }

  const completion = await withTimeout(
    groq.chat.completions.create(requestBody),
    timeoutMs
  );

  const rawText = completion?.choices?.[0]?.message?.content?.trim() || '';
  if (!rawText) {
    const err = new Error('Groq returned an empty response');
    err.code = 'AI_BAD_OUTPUT';
    throw err;
  }

  try {
    return {
      data: JSON.parse(rawText),
      model,
      provider: 'groq',
    };
  } catch {
    const err = new Error('Groq returned invalid JSON');
    err.code = 'AI_BAD_OUTPUT';
    throw err;
  }
}