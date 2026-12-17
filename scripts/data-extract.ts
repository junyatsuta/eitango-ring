// 既存リングを AI レビュー用の簡潔な TSV で出力する（JSON 全文を渡さないため）。
//   npm run data:extract -- <levelId> <ring> [--out file.tsv]
// --out を付けるとファイルに保存し、語数だけ表示する。
import { readRing, ringPath, writeText } from './lib/tools';
import { formatTsv } from './lib/tsv';

const args = process.argv.slice(2);
const outIdx = args.indexOf('--out');
const pos = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--out');
const [levelId, ringStr] = pos;
if (!levelId || !/^\d+$/.test(ringStr ?? '')) {
  console.error('使い方: npm run data:extract -- <levelId> <ring> [--out file.tsv]');
  process.exit(1);
}
const ring = readRing(ringPath(process.cwd(), levelId, Number(ringStr)));
const tsv = formatTsv(ring.words);
if (outIdx >= 0) {
  const dest = args[outIdx + 1] ?? '';
  writeText(dest, tsv);
  console.log(`${dest} に ${ring.words.length} 語を保存しました`);
} else {
  process.stdout.write(tsv);
}
