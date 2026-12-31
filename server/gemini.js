import { GoogleGenAI } from '@google/genai';

// Calls Google Gemini directly via @google/genai. Never logs prompts or API keys.

const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';

function withTimeout(promise, timeoutMs) {
  let timerId;
  const timeoutPromise = new Promise((_, reject) => {
    timerId = setTimeout(() => {
      const err = new Error('Gemini request timed out');
      err.code = 'AI_TIMEOUT';
      reject(err);
    }, timeoutMs);
  });

  return Promise.race([promise, timeoutPromise]).finally(() => {
    clearTimeout(timerId);
  });
}

function stripJsonFences(text) {
  const trimmed = (text || '').trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  return fenced ? fenced[1].trim() : trimmed;
}

export function hasGeminiKey() {
  const key = (process.env.GEMINI_API_KEY || '').trim();
  return Boolean(key && key !== 'your_gemini_key_here');
}

export async function callGeminiJson({
  systemInstruction,
  userPrompt,
  responseJsonSchema,
  timeoutMs = 15000,
}) {
  if (!hasGeminiKey()) {
    const err = new Error('Gemini API key is not configured');
    err.code = 'NO_KEY';
    throw err;
  }

  const apiKey = process.env.GEMINI_API_KEY.trim();
  const model = (process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL).trim();
  const ai = new GoogleGenAI({ apiKey });

  const response = await withTimeout(
    ai.models.generateContent({
      model,
      contents: userPrompt,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseJsonSchema,
      },
    }),
    timeoutMs
  );

  const rawText = typeof response?.text === 'string' ? stripJsonFences(response.text) : '';
  if (!rawText) {
    const err = new Error('Gemini returned an empty response');
    err.code = 'AI_BAD_OUTPUT';
    throw err;
  }

  try {
    return {
      data: JSON.parse(rawText),
      model,
      provider: 'gemini',
    };
  } catch {
    const err = new Error('Gemini returned invalid JSON');
    err.code = 'AI_BAD_OUTPUT';
    throw err;
  }
}