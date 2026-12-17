// 単語データの中間形式（TSV）と JSON の相互変換、機械的な検証。
//
// 中間形式（1語 = 見出し行 + 語義行）:
//   headword<TAB>ipa<TAB>note<TAB>kind        ← ipa / note / kind は省略・"-"・空で null / 自動
//   ><TAB>pos<TAB>meaning<TAB>example<TAB>exampleJa   ← 語義行（1〜3行）
// 空行と # 始まりの行は無視。id・slug・kind（空白があれば phrase）・JSON 構造は機械的に作る。
import { MAX_RING_SIZE, MAX_SENSES } from '../../src/lib/schema';
import type { RingData, Word } from '../../src/types';
import { slugify } from './data';

/** 品詞の略号 → 正式表記。略号なしの日本語表記もそのまま使える */
export const POS_ABBR: Record<string, string> = {
  n: '名詞',
  v: '動詞',
  adj: '形容詞',
  adv: '副詞',
  prep: '前置詞',
  conj: '接続詞',
  pron: '代名詞',
  aux: '助動詞',
  int: '間投詞',
  vp: '動詞句',
  np: '名詞句',
  adjp: '形容詞句',
  advp: '副詞句',
  prepp: '前置詞句',
  idm: '慣用句',
};
export const POS_LIST = new Set(Object.values(POS_ABBR));

export type LineIssue = { line: number; message: string; level: 'error' | 'warning' };

const nullable = (s: string | undefined): string | null => {
  const t = (s ?? '').trim();
  return t === '' || t === '-' ? null : t;
};

/** TSV を Word の配列にする。id は levelId と見出し語から作る（衝突したら -2, -3…） */
export function parseTsv(
  text: string,
  levelId: string,
): { words: Word[]; lines: number[]; issues: LineIssue[] } {
  const issues: LineIssue[] = [];
  const words: Word[] = [];
  const lines: number[] = [];
  const ids = new Map<string, number>();
  let cur: Word | null = null;
  text.split(/\r?\n/).forEach((raw, i) => {
    const no = i + 1;
    if (raw.trim() === '' || raw.startsWith('#')) return;
    const cols = raw.split('\t');
    const col = (n: number): string => cols[n] ?? '';
    if (col(0) === '>') {
      if (!cur) {
        issues.push({ line: no, level: 'error', message: '語義行の前に見出し行がありません' });
        return;
      }
      if (cols.length !== 5) {
        issues.push({
          line: no,
          level: 'error',
          message: `語義行は ">⇥pos⇥meaning⇥example⇥exampleJa" の5列にしてください（現在 ${cols.length} 列）`,
        });
        return;
      }
      const pos = POS_ABBR[col(1).trim()] ?? col(1).trim();
      cur.senses.push({
        pos,
        meaning: col(2).trim(),
        example: col(3).trim(),
        exampleJa: col(4).trim(),
      });
      return;
    }
    if (cols.length > 4) {
      issues.push({
        line: no,
        level: 'error',
        message: `見出し行の列が多すぎます（${cols.length} 列）`,
      });
      return;
    }
    const headword = col(0).trim();
    const explicit = nullable(cols[3]);
    let kind: 'word' | 'phrase' = /\s/.test(headword) ? 'phrase' : 'word';
    if (explicit) {
      if (explicit === 'w' || explicit === 'word') kind = 'word';
      else if (explicit === 'p' || explicit === 'phrase') kind = 'phrase';
      else issues.push({ line: no, level: 'error', message: `kind が不正です: ${explicit}` });
    }
    const slug = slugify(headword);
    const base = `${levelId}:${slug}`;
    const n = (ids.get(base) ?? 0) + 1;
    ids.set(base, n);
    cur = {
      id: n === 1 ? base : `${base}-${n}`,
      headword,
      kind,
      ipa: nullable(cols[1]),
      senses: [],
      note: nullable(cols[2]),
    };
    words.push(cur);
    lines.push(no);
  });
  return { words, lines, issues };
}

/** Word の配列を TSV にする（AI 校閲用の簡潔な表示にも使う） */
export function formatTsv(words: Word[]): string {
  const out: string[] = [];
  for (const w of words) {
    const tail = w.note ? [w.ipa ?? '-', w.note] : w.ipa ? [w.ipa] : [];
    out.push([w.headword, ...tail].join('\t'));
    for (const s of w.senses) out.push(['>', s.pos, s.meaning, s.example, s.exampleJa].join('\t'));
  }
  return out.join('\n') + '\n';
}

/** 既存ファイル（prettier 整形済み）と同じ体裁の JSON 文字列 */
export function ringToJson(ring: RingData): string {
  return JSON.stringify(ring, null, 2) + '\n';
}

const PLACEHOLDERS = new Set([
  'a',
  'b',
  "one's",
  'oneself',
  'someone',
  'something',
  'somebody',
  'sb',
  'sth',
  "someone's",
]);

function commonPrefix(a: string, b: string): number {
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return i;
}

/** 例文に見出し語（活用形を含む）が入っているか。不規則変化は拾えないので警告扱い */
export function exampleHasHeadword(headword: string, example: string): boolean {
  const ex = example
    .toLowerCase()
    .replace(/[’]/g, "'")
    .split(/[^a-z0-9'À-ɏ-]+/)
    .flatMap((t) => (t.includes('-') ? [t, ...t.split('-')] : [t]))
    .filter(Boolean);
  const tokens = headword
    .toLowerCase()
    .replace(/[’]/g, "'")
    .split(/[\s/]+/)
    .map((t) => t.replace(/^[(（…〜~]+|[)）…〜~,.!?]+$/g, ''))
    .filter((t) => t !== '' && !PLACEHOLDERS.has(t));
  return tokens.every((h) => {
    const hs = h.includes('-') ? [h, ...h.split('-')] : [h];
    return hs.some((hh) =>
      ex.some((t) => {
        if (t === hh) return true;
        if (t === `${hh}s` || t === `${hh}es`) return true;
        if (hh.endsWith('y') && t.startsWith(`${hh.slice(0, -1)}i`)) return true;
        if (hh.length <= 3) return false;
        const cp = commonPrefix(hh, t);
        return cp >= hh.length - 2 && cp >= 3;
      }),
    );
  });
}

/** 機械的に判定できる項目の検証。errors は修正必須、warnings は AI/人の確認用 */
export function lintWord(w: Word): { errors: string[]; warnings: string[] } {
  const errors: string[] = [];
  const warnings: string[] = [];
  // eslint-disable-next-line no-control-regex, no-irregular-whitespace
  const bad = /[�\u0000-\u0008\u000B\u000C\u000E-\u001F​-‍﻿]/;
  const wide = /～/;
  const fields: string[] = [w.headword, w.ipa ?? '', w.note ?? ''];
  if (slugify(w.headword) === '') errors.push('見出し語に英数字がありません');
  if (w.kind === 'word' && w.ipa === null) errors.push('単語（word）に ipa がありません');
  if (w.ipa !== null) {
    if (!/^\/.+\/$/.test(w.ipa)) errors.push(`ipa は /…/ で囲んでください: ${w.ipa}`);
    if (/[ɛg]/.test(w.ipa)) errors.push(`ipa に使えない文字（ɛ / ASCII の g）があります: ${w.ipa}`);
  }
  if (w.senses.length < 1 || w.senses.length > MAX_SENSES) {
    errors.push(`語義は1〜${MAX_SENSES}個にしてください（現在 ${w.senses.length}）`);
  }
  if (w.headword !== w.headword.trim() || /\s{2,}/.test(w.headword)) {
    errors.push('見出し語の空白が不正です');
  }
  w.senses.forEach((s, i) => {
    const tag = `語義${i + 1}`;
    for (const [k, v] of Object.entries(s)) {
      if (v.trim() === '') errors.push(`${tag}: ${k} が空です`);
      fields.push(v);
    }
    if (!POS_LIST.has(s.pos)) errors.push(`${tag}: 品詞が不正です: ${s.pos}`);
    const n = s.example.split(/\s+/).filter(Boolean).length;
    if (n < 6 || n > 18) errors.push(`${tag}: 例文が ${n} 語です（6〜18語）`);
    else if (n < 8) warnings.push(`${tag}: 例文が ${n} 語です（8〜18語が目安）`);
    if (/[ぁ-んァ-ン一-龥]/.test(s.example)) errors.push(`${tag}: 例文に日本語が混じっています`);
    if (!/[ぁ-んァ-ン一-龥]/.test(s.exampleJa)) errors.push(`${tag}: 和訳に日本語がありません`);
    if (/\([^)]*[ぁ-んァ-ン一-龥]/.test(s.meaning))
      errors.push(`${tag}: 意味に半角かっこ内の日本語があります`);
    if (!exampleHasHeadword(w.headword, s.example)) {
      warnings.push(`${tag}: 例文に見出し語が見当たりません（不規則変化なら可）`);
    }
  });
  if (w.note && /\([^)]*[ぁ-んァ-ン一-龥]/.test(w.note))
    errors.push('note に半角かっこ内の日本語があります');
  if (fields.some((f) => bad.test(f)))
    errors.push('不正な文字（制御文字・ゼロ幅文字など）があります');
  if (fields.some((f) => wide.test(f))) errors.push('全角チルダ「～」は「〜」にしてください');
  return { errors, warnings };
}

/** リング単位の検証（語数・見出し語の重複・id の重複） */
export function lintRing(words: Word[]): { errors: string[]; warnings: string[] } {
  const errors: string[] = [];
  if (words.length < 1 || words.length > MAX_RING_SIZE) {
    errors.push(`語数は1〜${MAX_RING_SIZE}にしてください（現在 ${words.length}）`);
  }
  const seen = new Set<string>();
  for (const w of words) {
    const k = w.headword.toLowerCase().replace(/\s+/g, ' ');
    if (seen.has(k)) errors.push(`見出し語が重複しています: ${w.headword}`);
    seen.add(k);
  }
  return { errors, warnings: [] };
}
