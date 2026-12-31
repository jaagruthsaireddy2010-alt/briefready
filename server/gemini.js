import { callGeminiJson, hasGeminiKey } from './gemini.js';
import { callGroqJson, hasGroqKey } from './groq.js';
import {
  ANALYZE_JSON_SCHEMA,
  VERIFY_CHECK_JSON_SCHEMA,
  REPLY_JSON_SCHEMA,
  analyzeResponseZod,
  verifyCheckResponseZod,
  replyResponseZod,
} from './schemas.js';
import {
  ANALYZE_SYSTEM_PROMPT,
  buildAnalyzeUserPrompt,
  VERIFY_SYSTEM_PROMPT,
  buildVerifyUserPrompt,
  REPLY_SYSTEM_PROMPT,
  buildReplyUserPrompt,
} from './prompts.js';
import {
  verifyAnalysis,
  verifyPoint,
  applySecondOpinion,
} from '../shared/verify.js';
import { getSentenceAt } from '../shared/normalize.js';
import { runBasicMode } from '../shared/basicMode.js';

// Chooses provider, enforces retry/fallback rules, runs V1-V6, and falls back to Basic mode.

function makeAppError(code, status, message) {
  const err = new Error(message);
  err.code = code;
  err.httpStatus = status;
  return err;
}

function isTimeoutError(err) {
  return err?.code === 'AI_TIMEOUT';
}

function isRateLimitError(err) {
  if (err?.status === 429) return true;
  const msg = String(err?.message || '');
  return /\b429\b|rate.?limit|quota|resource_exhausted/i.test(msg);
}

function isServerError(err) {
  if (typeof err?.status === 'number' && err.status >= 500 && err.status < 600) {
    return true;
  }
  const msg = String(err?.message || '');
  return /\b50[0234]\b|internal error|overloaded|service unavailable/i.test(msg);
}

function isRetryableGeminiError(err) {
  if (isRateLimitError(err) || isTimeoutError(err)) return false;
  return err?.code === 'AI_BAD_OUTPUT' || isServerError(err);
}

function validateWithZod(zodSchema, rawData) {
  const parsed = zodSchema.safeParse(rawData);
  if (!parsed.success) {
    const err = new Error('AI response did not match the required JSON format');
    err.code = 'AI_BAD_OUTPUT';
    throw err;
  }
  return parsed.data;
}

// Runs Gemini (with 1 retry on bad output or 5xx only), then falls back to Groq.
async function runWithFallback({
  systemInstruction,
  userPrompt,
  schemaName,
  jsonSchema,
  zodSchema,
}) {
  const geminiReady = hasGeminiKey();
  const groqReady = hasGroqKey();

  if (!geminiReady && !groqReady) {
    throw makeAppError(
      'CONFIG_ERROR',
      500,
      'AI is not configured on the server. Add GEMINI_API_KEY and/or GROQ_API_KEY in your environment variables.'
    );
  }

  let lastError = null;
  const notes = [];

  // 1. Primary provider: Google Gemini
  if (geminiReady) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const res = await callGeminiJson({
          systemInstruction,
          userPrompt,
          responseJsonSchema: jsonSchema,
          timeoutMs: 15000,
        });
        const validated = validateWithZod(zodSchema, res.data);
        return {
          data: validated,
          provider: 'gemini',
          model: res.model,
          notes,
        };
      } catch (err) {
        lastError = err;
        if (attempt === 1 && isRetryableGeminiError(err)) {
          continue;
        }
        break;
      }
    }

    if (groqReady) {
      notes.push('Primary AI (Gemini) was unavailable, so backup AI (Groq) ran.');
    }
  } else if (groqReady) {
    notes.push('Gemini key is not set, so backup AI (Groq) ran.');
  }

  // 2. Backup provider: Groq (no retry on 429 or timeout)
  if (groqReady) {
    try {
      const res = await callGroqJson({
        systemInstruction,
        userPrompt,
        schemaName,
        schema: jsonSchema,
        timeoutMs: 15000,
      });
      const validated = validateWithZod(zodSchema, res.data);
      return {
        data: validated,
        provider: 'groq',
        model: res.model,
        notes,
      };
    } catch (err) {
      lastError = err;
    }
  }

  if (isTimeoutError(lastError)) {
    throw makeAppError(
      'AI_TIMEOUT',
      504,
      'The AI took too long to respond. Please try again in a moment.'
    );
  }
  if (lastError?.code === 'AI_BAD_OUTPUT') {
    throw makeAppError(
      'AI_BAD_OUTPUT',
      502,
      'The AI returned an unexpected response format. Please try again.'
    );
  }
  throw makeAppError(
    'AI_UNAVAILABLE',
    503,
    'AI providers are temporarily unavailable or at their free limit. Please try again shortly.'
  );
}

// V6: Independent second-opinion check using Groq (only when Gemini did the extraction).
async function runSecondOpinionCheck(points, sourceText) {
  const confirmedPoints = points.filter(
    (p) =>
      p.status === 'confirmed' &&
      Array.isArray(p.evidence) &&
      p.evidence.length > 0
  );

  if (confirmedPoints.length === 0) {
    return { points, checkedBy: 'rules-only', note: null };
  }

  if (!hasGroqKey()) {
    return {
      points,
      checkedBy: 'rules-only',
      note: 'Checked by rules only (second-opinion AI key is not set).',
    };
  }

  const itemsToCheck = confirmedPoints.map((p) => {
    const quotes = p.evidence.map((ev) => ev.quote);
    const sentences = p.evidence.map((ev) =>
      getSentenceAt(sourceText, ev.start, ev.end)
    );
    return {
      id: p.id,
      statement: p.statement,
      quotes,
      sentences,
    };
  });

  try {
    const res = await callGroqJson({
      systemInstruction: VERIFY_SYSTEM_PROMPT,
      userPrompt: buildVerifyUserPrompt(itemsToCheck),
      schemaName: 'briefready_v6_verify',
      schema: VERIFY_CHECK_JSON_SCHEMA,
      timeoutMs: 10000,
    });
    const parsed = validateWithZod(verifyCheckResponseZod, res.data);
    const checkedPoints = applySecondOpinion(points, parsed.results);
    return {
      points: checkedPoints,
      checkedBy: 'rules+groq',
      note: null,
    };
  } catch {
    return {
      points,
      checkedBy: 'rules-only',
      note: 'Checked by rules only (second-opinion AI was unavailable).',
    };
  }
}

export async function analyzeRequest(text) {
  // T9: If BOTH keys are missing, return clear CONFIG_ERROR instead of silently running Basic mode.
  if (!hasGeminiKey() && !hasGroqKey()) {
    throw makeAppError(
      'CONFIG_ERROR',
      500,
      'AI is not configured on the server. Add GEMINI_API_KEY and/or GROQ_API_KEY in your environment variables.'
    );
  }

  let aiResult;
  try {
    aiResult = await runWithFallback({
      systemInstruction: ANALYZE_SYSTEM_PROMPT,
      userPrompt: buildAnalyzeUserPrompt(text),
      schemaName: 'briefready_analyze',
      jsonSchema: ANALYZE_JSON_SCHEMA,
      zodSchema: analyzeResponseZod,
    });
  } catch (err) {
    // T9 & W9: If configured AI providers fail or hit quota, fall back cleanly to Basic mode.
    if (err?.code === 'CONFIG_ERROR') {
      throw err;
    }
    return runBasicMode(text, [
      'Both AI providers could not complete this request, so Basic mode ran instead.',
    ]);
  }

  const verified = verifyAnalysis(aiResult.data, text, 'request');
  let finalPoints = verified.points;
  let checkedBy = 'rules-only';
  const notes = [...aiResult.notes];

  if (aiResult.provider === 'gemini') {
    const v6 = await runSecondOpinionCheck(finalPoints, text);
    finalPoints = v6.points;
    checkedBy = v6.checkedBy;
    if (v6.note) notes.push(v6.note);
  } else {
    notes.push('Checked by rules only (backup provider ran extraction).');
  }

  return {
    points: finalPoints,
    rejected: verified.rejected,
    projectType: aiResult.data.projectType || 'Project request',
    detectedLanguage: aiResult.data.detectedLanguage || 'Unknown',
    mode: 'ai',
    provider: aiResult.provider,
    checkedBy,
    notes,
  };
}

export async function analyzeReply({
  originalText,
  replyText,
  replyNumber = 1,
  existingPoints = [],
}) {
  // In reply mode, if both providers fail, throw friendly error so current points stay safe.
  const aiResult = await runWithFallback({
    systemInstruction: REPLY_SYSTEM_PROMPT,
    userPrompt: buildReplyUserPrompt(originalText, replyText, existingPoints),
    schemaName: 'briefready_reply',
    jsonSchema: REPLY_JSON_SCHEMA,
    zodSchema: replyResponseZod,
  });

  const sourceLabel = `reply-${replyNumber}`;
  const pointById = new Map(existingPoints.map((p) => [p.id, p]));
  const verifiedChanges = [];
  let counter = 1;

  for (const rawChange of aiResult.data.changes) {
    const target = rawChange.targetId ? pointById.get(rawChange.targetId) : null;
    const changeType =
      (rawChange.type === 'resolve' || rawChange.type === 'conflict') && target
        ? rawChange.type
        : 'add';

    const rawPoint = {
      topic: target ? target.topic : rawChange.topic,
      kind: rawChange.kind,
      statement: rawChange.statement,
      status: changeType === 'conflict' ? 'unclear' : rawChange.status,
      quotes: rawChange.quotes,
      reason: rawChange.reason,
      question: rawChange.question,
      blocks: rawChange.blocks,
    };

    const newId = `${sourceLabel}-pt-${counter++}`;
    const vResult = verifyPoint(rawPoint, replyText, sourceLabel, newId);

    // Every reply change must be backed by a real quote in replyText.
    if (!vResult.accepted) {
      continue;
    }

    const newPoint = {
      ...vResult.point,
      isConflict: changeType === 'conflict',
    };

    const oldQuotes =
      target && Array.isArray(target.evidence)
        ? target.evidence.map((e) => e.quote)
        : [];

    const targetWasEditedByUser = Boolean(
      target && (target.edited || target.origin === 'user' || target.approvedByUser)
    );

    verifiedChanges.push({
      changeId: `${sourceLabel}-chg-${counter}`,
      type: changeType,
      targetId: target ? target.id : '',
      newPoint,
      oldStatement: target ? target.statement : '',
      oldQuotes,
      targetWasEditedByUser,
      evidence: newPoint.evidence,
    });
  }

  return {
    changes: verifiedChanges,
    provider: aiResult.provider,
    notes: aiResult.notes,
  };
}