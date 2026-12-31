import { analyzeRequest, analyzeReply } from '../server/ai.js';
import { checkRateLimit } from '../server/rateLimit.js';

// Single serverless function for BriefReady.
// Handles mode: "analyze" and mode: "reply".
// Privacy rule: never log pasted client text or API keys.

const MAX_INPUT_LENGTH = 6000;
const MIN_ANALYZE_LENGTH = 15;
const MIN_REPLY_LENGTH = 3;

function hasReadableText(text) {
  return /[\p{L}\p{N}]/u.test(text || '');
}

function sendError(res, status, code, message) {
  return res.status(status).json({
    error: { code, message },
  });
}

function parseBody(rawBody) {
  if (!rawBody) return null;
  if (typeof rawBody === 'object') return rawBody;
  if (typeof rawBody === 'string') {
    try {
      return JSON.parse(rawBody);
    } catch {
      return null;
    }
  }
  return null;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return sendError(
      res,
      405,
      'BAD_METHOD',
      'Only POST requests are allowed on /api/analyze.'
    );
  }

  // Best-effort rate limit: 10 requests per minute per IP (fixes W12)
  const rate = checkRateLimit(req);
  if (!rate.allowed) {
    res.setHeader('Retry-After', String(rate.retryAfterSeconds));
    return sendError(
      res,
      429,
      'RATE_LIMITED',
      `Too many requests. Please wait ${rate.retryAfterSeconds} seconds and try again.`
    );
  }

  const body = parseBody(req.body);
  if (!body || typeof body !== 'object') {
    return sendError(
      res,
      400,
      'EMPTY_INPUT',
      'Request body is missing or not valid JSON.'
    );
  }

  const mode = body.mode;
  if (mode !== 'analyze' && mode !== 'reply') {
    return sendError(
      res,
      400,
      'INVALID_MODE',
      'Mode must be either "analyze" or "reply".'
    );
  }

  try {
    if (mode === 'analyze') {
      const text = typeof body.text === 'string' ? body.text : '';
      const trimmed = text.trim();

      if (trimmed.length === 0) {
        return sendError(
          res,
          400,
          'EMPTY_INPUT',
          'Please paste a client project request first.'
        );
      }

      if (!hasReadableText(trimmed)) {
        return sendError(
          res,
          400,
          'TOO_SHORT',
          'Please paste a project request with words, not only emojis or symbols.'
        );
      }

      if (trimmed.length < MIN_ANALYZE_LENGTH) {
        return sendError(
          res,
          400,
          'TOO_SHORT',
          'Your request is too short (under 15 characters). Please paste a little more detail.'
        );
      }

      if (text.length > MAX_INPUT_LENGTH) {
        return sendError(
          res,
          413,
          'TOO_LONG',
          'Your request is over 6,000 characters. Please shorten it and try again.'
        );
      }

      const result = await analyzeRequest(text);
      return res.status(200).json(result);
    }

    // mode === 'reply'
    const originalText = typeof body.originalText === 'string' ? body.originalText : '';
    const replyText = typeof body.replyText === 'string' ? body.replyText : '';
    const trimmedReply = replyText.trim();
    const replyNumber =
      typeof body.replyNumber === 'number' && body.replyNumber >= 1
        ? Math.floor(body.replyNumber)
        : 1;
    const existingPoints = Array.isArray(body.points) ? body.points : [];

    if (trimmedReply.length === 0) {
      return sendError(
        res,
        400,
        'EMPTY_INPUT',
        'Please paste the client reply first.'
      );
    }

    if (!hasReadableText(trimmedReply) || trimmedReply.length < MIN_REPLY_LENGTH) {
      return sendError(
        res,
        400,
        'TOO_SHORT',
        'The reply is too short. Please paste the client message with words.'
      );
    }

    if (replyText.length > MAX_INPUT_LENGTH) {
      return sendError(
        res,
        413,
        'TOO_LONG',
        'The client reply is over 6,000 characters. Please shorten it and try again.'
      );
    }

    const result = await analyzeReply({
      originalText,
      replyText,
      replyNumber,
      existingPoints,
    });

    return res.status(200).json(result);
  } catch (err) {
    const status = typeof err?.httpStatus === 'number' ? err.httpStatus : 500;
    const code = typeof err?.code === 'string' ? err.code : 'INTERNAL_ERROR';
    const message =
      err?.httpStatus && err?.message
        ? err.message
        : 'Something went wrong while analysing the request. Please try again.';

    return sendError(res, status, code, message);
  }
}