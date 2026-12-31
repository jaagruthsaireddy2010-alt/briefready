import { z } from 'zod';
import {
  TOPIC_IDS,
  POINT_KINDS,
  AI_POINT_STATUSES,
  BLOCKS_VALUES,
} from '../shared/topics.js';

// One schema design that works on BOTH Gemini responseJsonSchema and Groq strict mode.
// Every object has additionalProperties: false and lists all keys in required.
// Empty values use "" instead of null so Gemini and Groq stay compatible.

export const ANALYZE_JSON_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['projectType', 'detectedLanguage', 'points', 'coverage'],
  properties: {
    projectType: { type: 'string' },
    detectedLanguage: { type: 'string' },
    points: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: [
          'topic',
          'kind',
          'statement',
          'status',
          'quotes',
          'reason',
          'question',
          'blocks',
        ],
        properties: {
          topic: { type: 'string', enum: TOPIC_IDS },
          kind: { type: 'string', enum: POINT_KINDS },
          statement: { type: 'string' },
          status: { type: 'string', enum: AI_POINT_STATUSES },
          quotes: {
            type: 'array',
            items: { type: 'string' },
          },
          reason: { type: 'string' },
          question: { type: 'string' },
          blocks: { type: 'string', enum: BLOCKS_VALUES },
        },
      },
    },
    coverage: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['topic', 'applicable', 'whyNotApplicable', 'question', 'blocks'],
        properties: {
          topic: { type: 'string', enum: TOPIC_IDS },
          applicable: { type: 'boolean' },
          whyNotApplicable: { type: 'string' },
          question: { type: 'string' },
          blocks: { type: 'string', enum: BLOCKS_VALUES },
        },
      },
    },
  },
};

export const VERIFY_CHECK_JSON_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['results'],
  properties: {
    results: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['id', 'supported', 'reason'],
        properties: {
          id: { type: 'string' },
          supported: { type: 'boolean' },
          reason: { type: 'string' },
        },
      },
    },
  },
};

export const REPLY_JSON_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['changes'],
  properties: {
    changes: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: [
          'type',
          'targetId',
          'topic',
          'kind',
          'statement',
          'status',
          'quotes',
          'reason',
          'question',
          'blocks',
        ],
        properties: {
          type: { type: 'string', enum: ['resolve', 'add', 'conflict'] },
          targetId: { type: 'string' },
          topic: { type: 'string', enum: TOPIC_IDS },
          kind: { type: 'string', enum: POINT_KINDS },
          statement: { type: 'string' },
          status: { type: 'string', enum: AI_POINT_STATUSES },
          quotes: {
            type: 'array',
            items: { type: 'string' },
          },
          reason: { type: 'string' },
          question: { type: 'string' },
          blocks: { type: 'string', enum: BLOCKS_VALUES },
        },
      },
    },
  },
};

// Zod validators check AI output safely in code before we trust it.

const topicEnum = z.enum(TOPIC_IDS);
const kindEnum = z.enum(POINT_KINDS);
const aiStatusEnum = z.enum(AI_POINT_STATUSES);
const blocksEnum = z.enum(BLOCKS_VALUES);

export const aiPointZod = z.object({
  topic: topicEnum,
  kind: kindEnum,
  statement: z.string().min(1),
  status: aiStatusEnum,
  quotes: z.array(z.string()),
  reason: z.string(),
  question: z.string(),
  blocks: blocksEnum,
});

export const coverageItemZod = z.object({
  topic: topicEnum,
  applicable: z.boolean(),
  whyNotApplicable: z.string(),
  question: z.string(),
  blocks: blocksEnum,
});

export const analyzeResponseZod = z.object({
  projectType: z.string(),
  detectedLanguage: z.string(),
  points: z.array(aiPointZod),
  coverage: z.array(coverageItemZod),
});

export const verifyCheckResponseZod = z.object({
  results: z.array(
    z.object({
      id: z.string().min(1),
      supported: z.boolean(),
      reason: z.string(),
    })
  ),
});

export const replyChangeZod = z.object({
  type: z.enum(['resolve', 'add', 'conflict']),
  targetId: z.string(),
  topic: topicEnum,
  kind: kindEnum,
  statement: z.string().min(1),
  status: aiStatusEnum,
  quotes: z.array(z.string()),
  reason: z.string(),
  question: z.string(),
  blocks: blocksEnum,
});

export const replyResponseZod = z.object({
  changes: z.array(replyChangeZod),
});