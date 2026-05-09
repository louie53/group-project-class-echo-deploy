import character1 from '../assets/focus-room/character_1.png';
import character2 from '../assets/focus-room/character_2.png';
import character3 from '../assets/focus-room/character_3.png';
import character4 from '../assets/focus-room/character_4.png';
import character5 from '../assets/focus-room/character_5.png';
import character6 from '../assets/focus-room/character_6.png';
import character7 from '../assets/focus-room/character_7.png';
import character8 from '../assets/focus-room/character_8.png';
import character9 from '../assets/focus-room/character_9.png';
import character10 from '../assets/focus-room/character_10.png';
import character11 from '../assets/focus-room/character_11.png';

/**
 * Per-character sprite config. Each character can have its own scale and
 * offset values so artists can tweak per asset without touching code.
 *
 * - scale: sprite width as % of background image width
 * - offsetX / offsetY: sprite anchor offset from seat center (% of bg image)
 * - bubbleOffsetX / bubbleOffsetY: bubble offset from sprite center (% of bg)
 */
export interface CharacterSprite {
  id: string;
  src: string;
  scale: number;
  offsetX: number;
  offsetY: number;
  bubbleOffsetX: number;
  bubbleOffsetY: number;
}

const DEFAULT_PARAMS = {
  scale: 5,
  offsetX: 0,
  offsetY: 0,
  bubbleOffsetX: 0,
  bubbleOffsetY: -4,
};

export const CHARACTER_SPRITES: CharacterSprite[] = [
  { id: 'character_1', src: character1, ...DEFAULT_PARAMS, offsetY: 0.25 },
  { id: 'character_2', src: character2, ...DEFAULT_PARAMS },
  { id: 'character_3', src: character3, ...DEFAULT_PARAMS },
  { id: 'character_4', src: character4, ...DEFAULT_PARAMS, offsetY: -0.5, scale: 5.5 },
  { id: 'character_5', src: character5, ...DEFAULT_PARAMS, offsetY: -0.5, scale: 4.5 },
  { id: 'character_6', src: character6, ...DEFAULT_PARAMS },
  { id: 'character_7', src: character7, ...DEFAULT_PARAMS },
  { id: 'character_8', src: character8, ...DEFAULT_PARAMS, offsetY: 0.5 },
  { id: 'character_9', src: character9, ...DEFAULT_PARAMS, scale: 4.5 },
  { id: 'character_10', src: character10, ...DEFAULT_PARAMS },
  { id: 'character_11', src: character11, ...DEFAULT_PARAMS, scale: 4.2 },
];

export const DEFAULT_CHARACTER_ID = CHARACTER_SPRITES[0].id;

export const findCharacterSprite = (id: string | undefined): CharacterSprite =>
  CHARACTER_SPRITES.find((s) => s.id === id) ?? CHARACTER_SPRITES[0];

export const resolveCharacterSpriteSrc = (id: string | undefined): string | undefined =>
  CHARACTER_SPRITES.find((s) => s.id === id)?.src;
