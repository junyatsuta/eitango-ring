import type { z } from 'zod';
import type {
  groupDefSchema,
  levelDefSchema,
  levelsFileSchema,
  ringFileSchema,
  senseSchema,
  wordSchema,
} from './lib/schema';

/** 語義（意味・例文） */
export type Sense = z.infer<typeof senseSchema>;
/** 単語（熟語も1語として数える） */
export type Word = z.infer<typeof wordSchema>;
/** リング1つ分のデータ（data/words/<levelId>/ring-XXX.json） */
export type RingData = z.infer<typeof ringFileSchema>;
/** 表示グループ定義 */
export type GroupDef = z.infer<typeof groupDefSchema>;
/** レベル定義 */
export type LevelDef = z.infer<typeof levelDefSchema>;
/** data/levels.json */
export type LevelsFile = z.infer<typeof levelsFileSchema>;

/** public/data/index.json のリング情報 */
export type RingIndex = {
  ring: number;
  title: string | null;
  /** そのリングの総語数 */
  count: number;
};

/** public/data/index.json のレベル情報 */
export type LevelIndex = LevelDef & {
  /** そのレベルの総語数 */
  totalWords: number;
  rings: RingIndex[];
};

/** public/data/index.json */
export type DataIndex = {
  /** 表示順（displayOrder）に並べたグループ */
  groups: GroupDef[];
  /** 重複ルールの優先順（order）に並べたレベル */
  levels: LevelIndex[];
};

/** 単語の所在（学習状態の記録に使う） */
export type WordRef = { wordId: string; levelId: string; ring: number };

/**
 * 学習の方向。en-ja = 英→日（英単語を見て意味を思い出す）、ja-en = 日→英。
 * 外した単語・あやしい印は方向ごとに別々に記録する。
 */
export type Direction = 'en-ja' | 'ja-en';
