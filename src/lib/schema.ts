// 単語データの JSON スキーマ（zod）。scripts/ の検証と src/types.ts の型の両方で使う。
import { z } from 'zod';

export const MAX_RING_SIZE = 100;
export const MAX_SENSES = 3;

const text = z.string().trim().min(1);

export const senseSchema = z.strictObject({
  pos: text,
  meaning: text,
  example: text,
  exampleJa: text,
});

export const wordSchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*:[a-z0-9]+(-[a-z0-9]+)*$/, {
    message: 'id は <levelId>:<slug> の形式にしてください',
  }),
  headword: text,
  kind: z.enum(['word', 'phrase']),
  ipa: text.nullable(),
  senses: z.array(senseSchema).min(1).max(MAX_SENSES),
  note: text.nullable(),
});

export const ringFileSchema = z.strictObject({
  levelId: text,
  ring: z.number().int().positive(),
  title: text.nullable(),
  words: z.array(wordSchema).min(1).max(MAX_RING_SIZE),
});

export const groupDefSchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  name: text,
  /** 画面での表示順（1 から） */
  displayOrder: z.number().int().positive(),
});

export const levelDefSchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  name: text,
  /** 重複ルールの優先順（難易度順）。画面では「オススメの学習順」として表示する */
  order: z.number().int().positive(),
  /** 画面での表示グループ（groups の id） */
  group: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  targetWords: z.number().int().positive(),
  description: z.string(),
});

export const levelsFileSchema = z.strictObject({
  groups: z.array(groupDefSchema).min(1),
  levels: z.array(levelDefSchema).min(1),
  genres: z.array(text),
});

/** ジャンル別レベルの levelId（リングに title としてジャンル名を持つ） */
export const GENRE_LEVEL_ID = 'genre';
