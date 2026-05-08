import OpenAI from 'openai';
import { ModerationResult } from '../types/moderationCategories';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export const moderateMessage = async (content: string): Promise<ModerationResult> => {
  const start = Date.now();

  try {
    const response = await openai.moderations.create({
      model: 'omni-moderation-latest',
      input: content,
    });

    const result = response.results[0];

    const latency = Date.now() - start;

    console.info('[MODERATION]', {
      content,
      flagged: result.flagged,
      latency,
      scores: result.category_scores,
    });

    return {
      flagged: result.flagged,
      categories: result.categories,
      scores: result.category_scores,
    };
  } catch (error) {
    console.error('Moderation API Error:', error);

    // fail-open
    return {
      flagged: false,
      categories: {} as any,
      scores: {} as any,
    };
  }
};
