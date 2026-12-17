// 校閲で直した語だけを既存リングに反映する（id は変えない）。
//   npm run data:patch -- <levelId> <ring> <fix.tsv>
// fix.tsv は中間形式で、直す語（見出し語が一致する語）だけを書く。語義は丸ごと置き換わる。
// 見出し行だけで語義行が無い場合は ipa / note だけを差し替える。
import { readFileSync } from 'node:fs';
import { dupKey, readRing, ringPath, writeText } from './lib/tools';
import { lintWord, parseTsv, ringToJson } from './lib/tsv';

const [levelId, ringStr, fixFile] = process.argv.slice(2);
if (!levelId || !/^\d+$/.test(ringStr ?? '') || !fixFile) {
  console.error('使い方: npm run data:patch -- <levelId> <ring> <fix.tsv>');
  process.exit(1);
}
const file = ringPath(process.cwd(), levelId, Number(ringStr));
const ring = readRing(file);
const { words: fixes, lines, issues } = parseTsv(readFileSync(fixFile, 'utf-8'), levelId);
const errs = issues
  .filter((i) => i.level === 'error')
  .map((i) => `${fixFile}:${i.line}: ${i.message}`);
let changed = 0;
fixes.forEach((f, i) => {
  const idx = ring.words.findIndex((w) => dupKey(w.headword) === dupKey(f.headword));
  if (idx < 0) {
    errs.push(`${fixFile}:${lines[i]}: リングに見出し語がありません: ${f.headword}`);
    return;
  }
  const old = ring.words[idx]!;
  const next = {
    ...old,
    ipa: f.ipa,
    note: f.note,
    senses: f.senses.length > 0 ? f.senses : old.senses,
  };
  if (f.headword !== old.headword) next.headword = f.headword; // 表記の修正（id は据え置き）
  const r = lintWord(next);
  if (r.errors.length > 0)
    errs.push(...r.errors.map((m) => `${fixFile}:${lines[i]}: ${f.headword}: ${m}`));
  else {
    ring.words[idx] = next;
    changed++;
  }
});
if (errs.length > 0) {
  for (const e of errs) console.log(`エラー ${e}`);
  console.log('修正を反映していません。該当行を直して再実行してください');
  process.exit(1);
}
writeText(file, ringToJson(ring));
console.log(`${changed} 語を更新しました`);
