// Calls our /api/analyze serverless function from the browser.
// API keys never exist here — they stay on the server only.

function makeClientError(code, message) {
    const err = new Error(message);
    err.code = code;
    return err;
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
    return postAnalyzeApi({
      mode: 'analyze',
      text,
    });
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