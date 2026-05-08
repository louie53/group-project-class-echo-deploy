import OpenAI from 'openai';

type ModerationCategories = OpenAI.Moderation['categories'];
type ModerationScores = OpenAI.Moderation['category_scores'];
export type ModerationAction = 'allow' | 'warn' | 'block';

export interface ModerationResult {
  flagged: boolean;
  categories: ModerationCategories;
  scores: ModerationScores;
  action: ModerationAction;
  forced?: boolean; // whether user forced send (ignore warn)
}
