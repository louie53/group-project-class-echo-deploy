import OpenAI from 'openai';
import { ModerationResult, ModerationAction } from '../types/moderationCategories';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

type ModerationScores = ModerationResult['scores'];
type ModerationCategories = ModerationResult['categories'];

const getAction = (scores: ModerationScores, flagged: boolean): ModerationAction => {
  const harassment = scores.harassment ?? 0;
  const hate = scores.hate ?? 0;
  const violence = scores.violence ?? 0;
  const sexual = scores.sexual ?? 0;
  const selfHarm = scores['self-harm'] ?? 0;
  const sexualMinors = scores['sexual/minors'] ?? 0;
  const harassmentThreat = scores['harassment/threatening'] ?? 0;
  const hateThreat = scores['hate/threatening'] ?? 0;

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

    const scores = result.category_scores as unknown as ModerationScores;
    const categories = result.categories as unknown as ModerationCategories;

    const action = getAction(scores, result.flagged);
    const latency = Date.now() - start;

    console.info('[MODERATION]', {
      content,
      action,
      flagged: result.flagged,
      latency,
      scores,
    });

    return {
      flagged: result.flagged,
      categories,
      scores,
      action,
    };
  } catch (error) {
    console.error('Moderation API Error:', error);

    return {
      flagged: false,
      categories: {} as ModerationCategories,
      scores: {} as ModerationScores,
      action: 'allow',
    };
  }
};
