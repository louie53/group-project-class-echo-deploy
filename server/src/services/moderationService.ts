import OpenAI from 'openai';
import { ModerationResult, ModerationAction } from '../types/moderationCategories';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

const getAction = (scores: any): ModerationAction => {
  if (scores['harassment/threatening'] > 0.9) return 'block';
  if (scores.harassment > 0.6) return 'warn';
  return 'allow';
};

export const moderateMessage = async (content: string): Promise<ModerationResult> => {
  const start = Date.now();

  try {
    const response = await openai.moderations.create({
      model: 'omni-moderation-latest',
      input: content,
    });

    const result = response.results[0];

    const action = getAction(result.category_scores);

    const latency = Date.now() - start;

    console.info('[MODERATION]', {
      content,
      action,
      flagged: result.flagged,
      latency,
      scores: result.category_scores,
    });

    return {
      flagged: result.flagged,
      categories: result.categories,
      scores: result.category_scores,
      action,
    };
  } catch (error) {
    console.error('Moderation API Error:', error);

    return {
      flagged: false,
      categories: {} as any,
      scores: {} as any,
      action: 'allow',
    };
  }
};
