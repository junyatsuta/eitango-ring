// 既存リングの機械的チェック（変換時と同じ検証を JSON に対して行う）。正常なら1行だけ出力する。
//   npm run data:lint -- <levelId> [ring]   （ring 省略でレベル全体）
import { readdirSync } from 'node:fs';
import path from 'node:path';
import { readRing } from './lib/tools';
import { lintRing, lintWord } from './lib/tsv';

const [levelId, ringStr] = process.argv.slice(2);
if (!levelId) {
  console.error('使い方: npm run data:lint -- <levelId> [ring]');
  process.exit(1);
}
const dir = path.join(process.cwd(), 'data/words', levelId);
const files = readdirSync(dir)
  .filter((f) => /^ring-\d{3}\.json$/.test(f))
  .filter((f) => !ringStr || f === `ring-${ringStr.padStart(3, '0')}.json`);
let e = 0;
let w = 0;
let n = 0;
for (const f of files) {
  const ring = readRing(path.join(dir, f));
  n += ring.words.length;
  for (const m of lintRing(ring.words).errors) {
    e++;
    console.log(`エラー ${f}: ${m}`);
  }
  for (const word of ring.words) {
    const r = lintWord(word);
    for (const m of r.errors) {
      e++;
      console.log(`エラー ${f} ${word.headword}: ${m}`);
    }
    for (const m of r.warnings) {
      w++;
      console.log(`警告 ${f} ${word.headword}: ${m}`);
    }
  }
}
console.log(`${levelId}: ${files.length} リング / ${n} 語 / エラー ${e} / 警告 ${w}`);
process.exit(e > 0 ? 1 : 0);
