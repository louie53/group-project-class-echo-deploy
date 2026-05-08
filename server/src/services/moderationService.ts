import OpenAI from 'openai';
import { ModerationResult, ModerationAction } from '../types/moderationCategories';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

const getAction = (scores: any, flagged: boolean): ModerationAction => {
  const {
    harassment,
    hate,
    violence,
    sexual,
    ['self-harm']: selfHarm,
    ['sexual/minors']: sexualMinors,
    ['harassment/threatening']: harassmentThreat,
    ['hate/threatening']: hateThreat,
  } = scores;

  // BLOCK
  if (
    selfHarm > 0.4 ||
    harassmentThreat > 0.7 ||
    hateThreat > 0.7 ||
    violence > 0.85 ||
    sexualMinors > 0.4 ||
    sexual > 0.9
  ) {
    return 'block';
  }

  // WARN
  if (
    harassment > 0.5 ||
    hate > 0.5 ||
    violence > 0.5 ||
    selfHarm > 0.2 ||
    sexual > 0.4 ||
    (flagged && (harassment > 0.3 || sexual > 0.3))
  ) {
    return 'warn';
  }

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

    const action = getAction(result.category_scores, result.flagged);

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
