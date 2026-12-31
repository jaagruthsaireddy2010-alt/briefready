// Calls our /api/analyze serverless function from the browser.
// Caches identical successful AI analysis results in memory so repeat clicks cost 0 quota (fixes W14).

const analyzeCache = new Map();
const MAX_CACHE_ENTRIES = 25;

function makeClientError(code, message) {
  const err = new Error(message);
  err.code = code;
  return err;
}

function cloneData(data) {
  return JSON.parse(JSON.stringify(data));
}

async function postAnalyzeApi(payload) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw makeClientError(
      'OFFLINE',
      'You appear to be offline. Check your internet connection and click Retry.'
    );
  }

  let response;
  try {
    response = await fetch('/api/analyze', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
  } catch {
    throw makeClientError(
      'NETWORK_ERROR',
      'Could not reach the server. Check your connection and click Retry.'
    );
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    throw makeClientError(
      'BAD_RESPONSE',
      'The server sent an unreadable response. Please try again.'
    );
  }

  if (!response.ok) {
    const code = data?.error?.code || `HTTP_${response.status}`;
    const message =
      data?.error?.message ||
      'Something went wrong while analysing the request. Please try again.';
    throw makeClientError(code, message);
  }

  return data;
}

export async function analyzeProjectRequest(text) {
  const cacheKey = typeof text === 'string' ? text.trim() : '';

  if (cacheKey && analyzeCache.has(cacheKey)) {
    return {
      ...cloneData(analyzeCache.get(cacheKey)),
      fromCache: true,
    };
  }

  const data = await postAnalyzeApi({
    mode: 'analyze',
    text,
  });

  // Only cache AI results (never cache Basic mode so Retry can use AI when it recovers)
  if (cacheKey && data?.mode === 'ai') {
    if (analyzeCache.size >= MAX_CACHE_ENTRIES) {
      const oldestKey = analyzeCache.keys().next().value;
      analyzeCache.delete(oldestKey);
    }
    analyzeCache.set(cacheKey, cloneData(data));
  }

  return {
    ...data,
    fromCache: false,
  };
}

export async function analyzeClientReply({
  originalText,
  replyText,
  replyNumber,
  points,
}) {
  return postAnalyzeApi({
    mode: 'reply',
    originalText,
    replyText,
    replyNumber,
    points,
  });
}