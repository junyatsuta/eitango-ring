import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { dupKey } from './tools';
import { exampleHasHeadword, formatTsv, lintRing, lintWord, parseTsv, ringToJson } from './tsv';
import type { RingData } from '../../src/types';

const SAMPLE = [
  '# コメント',
  'take care of\t-\t〜の世話をする。\tp',
  '>\tvp\t〜の世話をする\tShe takes care of her little brother after school.\t彼女は放課後、弟の世話をしている。',
  ">\tvp\t〜を処理する\tDon't worry, I'll take care of the bill tonight.\t心配しないで、会計は私がやるよ。",
  '',
  'fine\t/faɪn/',
  '>\tadj\t元気な、晴れた\tI am fine, thank you, and how are you today?\t元気です、ありがとう。あなたは今日どう？',
  'fine\t/faɪn/',
  '>\tn\t罰金\tHe paid a heavy fine for parking in the wrong place.\t彼は駐車違反で高い罰金を払った。',
].join('\n');

describe('parseTsv', () => {
  it('複数語義・熟語・略号・id 衝突を処理する', () => {
    const { words, issues } = parseTsv(SAMPLE, 'hs1');
    expect(issues).toEqual([]);
    expect(words.map((w) => w.id)).toEqual(['hs1:take-care-of', 'hs1:fine', 'hs1:fine-2']);
    expect(words[0]).toMatchObject({ kind: 'phrase', ipa: null, note: '〜の世話をする。' });
    expect(words[0]?.senses).toHaveLength(2);
    expect(words[0]?.senses[0]?.pos).toBe('動詞句');
    expect(words[1]).toMatchObject({ kind: 'word', ipa: '/faɪn/', note: null });
  });

  it('語義行の列数不正と見出し前の語義行を行番号つきで報告する', () => {
    const { issues } = parseTsv('>\tn\tx\ty\nfoo\t/fuː/\n>\tn\ta\tb', 'hs1');
    expect(issues.map((i) => i.line)).toEqual([1, 3]);
  });

  it('TSV → Word → TSV が往復で変わらない', () => {
    const { words } = parseTsv(SAMPLE, 'hs1');
    const again = parseTsv(formatTsv(words), 'hs1').words;
    expect(again).toEqual(words);
  });
});

describe('既存データとの互換', () => {
  it('既存リングを TSV 経由で変換しても JSON が一致する', () => {
    for (const f of ['data/words/drama/ring-008.json', 'data/words/hs1/ring-001.json']) {
      const raw = readFileSync(f, 'utf-8');
      const ring = JSON.parse(raw) as RingData;
      const back = parseTsv(formatTsv(ring.words), ring.levelId).words;
      expect(ringToJson({ ...ring, words: back })).toBe(raw);
    }
  });
});

describe('lintWord', () => {
  const ok = parseTsv(SAMPLE, 'hs1').words[1]!;
  it('正常な語はエラーなし', () => expect(lintWord(ok).errors).toEqual([]));
  it('不正を検出する', () => {
    const bad = {
      ...ok,
      ipa: null,
      note: '～です',
      senses: [{ pos: 'なにか', meaning: '', example: 'Too short.', exampleJa: 'English only' }],
    };
    const e = lintWord(bad).errors.join('|');
    for (const k of [
      'ipa がありません',
      '空です',
      '品詞が不正',
      '例文が 2 語',
      '和訳に日本語',
      '全角チルダ',
    ]) {
      expect(e).toContain(k);
    }
  });
  it('ring 内の見出し語重複と語数超過を検出する', () => {
    expect(lintRing([ok, { ...ok, id: 'hs1:x' }]).errors.join()).toContain('重複');
    expect(lintRing([]).errors).not.toEqual([]);
  });
});

describe('exampleHasHeadword', () => {
  it.each([
    ['take care of', 'She takes care of him.', true],
    ['carry', 'They carried the box.', true],
    ['fry', 'Dad fried an egg for me.', true],
    ['give A a ride', 'Can you give me a ride home?', true],
    ['hot dog', 'He ate two hot dogs.', true],
    ['go', 'She went home.', false],
  ])('%s / %s', (h, ex, want) => expect(exampleHasHeadword(h, ex)).toBe(want));
});

describe('dupKey', () => {
  it('表記ゆれを同一視する', () => {
    expect(dupKey('a fall guy')).toBe(dupKey('fall guy'));
    expect(dupKey('fiancé')).toBe(dupKey('fiance'));
    expect(dupKey('light bulb')).toBe(dupKey('lightbulb'));
    expect(dupKey('game-changer')).toBe(dupKey('a game changer'));
    expect(dupKey('take care')).not.toBe(dupKey('take care of'));
  });
});

describe('一時ディレクトリでの入出力', () => {
  it('TSV ファイルを読める', () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'tsv-'));
    const f = path.join(dir, 'a.tsv');
    writeFileSync(f, SAMPLE);
    expect(parseTsv(readFileSync(f, 'utf-8'), 'hs1').words).toHaveLength(3);
  });
});
