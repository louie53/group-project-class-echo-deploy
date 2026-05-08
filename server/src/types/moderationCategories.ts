import OpenAI from 'openai';

type ModerationCategories = OpenAI.Moderation['categories'];
type ModerationScores = OpenAI.Moderation['category_scores'];

export interface ModerationResult {
  flagged: boolean;
  categories: ModerationCategories;
  scores: ModerationScores;
}
