import { Type } from '@google/genai';

export const CHALLENGE_BUILDER_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING },
    problem: { type: Type.STRING },
    sector: { type: Type.STRING },
    budgetMax: { type: Type.INTEGER },
    durationWeeks: { type: Type.INTEGER },
    kpis: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          unit: { type: Type.STRING },
          baseline: { type: Type.NUMBER },
          target: { type: Type.NUMBER },
          direction: { type: Type.STRING },
        },
        required: ['name', 'unit', 'baseline', 'target', 'direction'],
      },
    },
    suggestedEligibility: {
      type: Type.OBJECT,
      properties: {
        requiredCertifications: { type: Type.ARRAY, items: { type: Type.STRING } },
        minYearsOperation: { type: Type.INTEGER },
        minTurnover: { type: Type.INTEGER },
        dpiitWaivesExperience: { type: Type.BOOLEAN },
        dpiitWaivesTurnover: { type: Type.BOOLEAN },
      },
      required: ['requiredCertifications', 'minYearsOperation', 'minTurnover', 'dpiitWaivesExperience', 'dpiitWaivesTurnover'],
    },
    suggestedMilestones: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          amount: { type: Type.INTEGER },
          dueWeek: { type: Type.INTEGER },
        },
        required: ['name', 'amount', 'dueWeek'],
      },
    },
  },
  required: ['title', 'problem', 'sector', 'budgetMax', 'durationWeeks', 'kpis', 'suggestedEligibility', 'suggestedMilestones'],
};

export const MATCH_EVALUATION_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    subScores: {
      type: Type.OBJECT,
      properties: {
        capability: { type: Type.NUMBER },
        relevance: { type: Type.NUMBER },
        innovation: { type: Type.NUMBER },
        suitability: { type: Type.NUMBER },
      },
      required: ['capability', 'relevance', 'innovation', 'suitability'],
    },
    rationale: {
      type: Type.OBJECT,
      properties: {
        capability: { type: Type.STRING },
        relevance: { type: Type.STRING },
        innovation: { type: Type.STRING },
        suitability: { type: Type.STRING },
      },
      required: ['capability', 'relevance', 'innovation', 'suitability'],
    },
    risks: { type: Type.ARRAY, items: { type: Type.STRING } },
    clarifyingQuestions: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
  required: ['subScores', 'rationale', 'risks', 'clarifyingQuestions'],
};
