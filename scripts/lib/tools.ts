// data:* スクリプト共通の補助（重複判定用の正規化、リングの読み書き）
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { ringFileName } from './data';
import type { RingData } from '../../src/types';

/** 重複候補の判定キー。大文字小文字・アクセント・ハイフン/空白/記号・先頭の冠詞の違いを無視する */
export function dupKey(headword: string): string {
  return headword
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/^(a|an|the)\s+/, '')
    .replace(/[^a-z0-9]/g, '');
}

export function ringPath(root: string, levelId: string, ring: number): string {
  return path.join(root, 'data/words', levelId, ringFileName(ring));
}

export function readRing(file: string): RingData {
  return JSON.parse(readFileSync(file, 'utf-8')) as RingData;
}

export function writeText(file: string, text: string): void {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, text);
}

export { existsSync };
