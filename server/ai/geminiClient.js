import { GoogleGenAI } from '@google/genai';
import { getConfig } from '../config.js';
import { CHALLENGE_BUILDER_SCHEMA, MATCH_EVALUATION_SCHEMA } from './schemas.js';
import { buildChallengePrompt, buildMatchPrompt } from './prompts.js';
import { fallbackBuildChallenge, fallbackMatchProposal } from './fallbackMatcher.js';
import { mockBuildChallenge, mockMatchProposal } from './mockProvider.js';
import { computeCompositeScore, computeMatchInputHash } from '../domain/matching.js';

async function callGeminiWithRetry(prompt, schema, cfg) {
  if (!cfg.geminiApiKey) {
    throw new Error('GEMINI_API_KEY missing');
  }
  const ai = new GoogleGenAI({ apiKey: cfg.geminiApiKey });

  const attempt = async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const response = await ai.models.generateContent({
        model: cfg.geminiModel,
        contents: prompt,
        config: {
          temperature: 0.2,
          responseMimeType: 'application/json',
          responseJsonSchema: schema,
        },
      });
      return JSON.parse(response.text);
    } finally {
      clearTimeout(timer);
    }
  };

  try {
    return await attempt();
  } catch {
    return await attempt();
  }
}

export async function generateChallengeDraft({ promptText, sector }) {
  const cfg = getConfig();
  if (cfg.aiMode === 'mock') {
    return { draft: mockBuildChallenge({ promptText, sector }), mode: 'mock' };
  }
  if (cfg.aiMode === 'live') {
    try {
      const prompt = buildChallengePrompt({ promptText, sector });
      const draft = await callGeminiWithRetry(prompt, CHALLENGE_BUILDER_SCHEMA, cfg);
      return { draft, mode: 'live' };
    } catch {
      return { draft: fallbackBuildChallenge({ promptText, sector }), mode: 'fallback' };
    }
  }
  return { draft: fallbackBuildChallenge({ promptText, sector }), mode: 'fallback' };
}

export async function scoreProposalSuitability({ challenge, startup, proposal }) {
  const cfg = getConfig();
  const inputHash = computeMatchInputHash(challenge, startup, proposal);

  let raw;
  let mode = cfg.aiMode;

  if (cfg.aiMode === 'mock') {
    raw = mockMatchProposal({ challenge, startup, proposal });
    mode = 'mock';
  } else if (cfg.aiMode === 'live') {
    try {
      const prompt = buildMatchPrompt({ challenge, startup, proposal });
      raw = await callGeminiWithRetry(prompt, MATCH_EVALUATION_SCHEMA, cfg);
      mode = 'live';
    } catch {
      raw = fallbackMatchProposal({ challenge, startup, proposal });
      mode = 'fallback';
    }
  } else {
    raw = fallbackMatchProposal({ challenge, startup, proposal });
    mode = 'fallback';
  }

  const composite = computeCompositeScore(raw.subScores, cfg.aiWeights);
  return {
    subScores: raw.subScores,
    composite,
    rationale: raw.rationale,
    risks: raw.risks || [],
    clarifyingQuestions: raw.clarifyingQuestions || [],
    mode,
    inputHash,
    generatedAt: new Date().toISOString(),
  };
}
