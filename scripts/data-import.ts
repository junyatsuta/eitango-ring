// TSV の単語データを検証して data/words/<level>/ring-NNN.json に変換する。
//   npm run data:import -- <levelId> <ring> <file.tsv> [--title ジャンル名] [--force] [--dry]
// エラーがあれば何も書かず、行番号つきで報告する（該当行だけ直して再実行する）。
import { existsSync, readFileSync } from 'node:fs';
import { loadSource, ringFileName, validateData } from './lib/data';
import { formatTsv, lintRing, lintWord, parseTsv, ringToJson } from './lib/tsv';
import { ringPath, writeText } from './lib/tools';

const args = process.argv.slice(2);
const flag = (n: string) => args.includes(n);
const titleIdx = args.indexOf('--title');
const title = titleIdx >= 0 ? args[titleIdx + 1] : null;
const pos = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--title');
const [levelId, ringStr, tsvFile] = pos;
if (!levelId || !/^\d+$/.test(ringStr ?? '') || !tsvFile) {
  console.error(
    '使い方: npm run data:import -- <levelId> <ring> <file.tsv> [--title 名] [--force] [--dry]',
  );
  process.exit(1);
}
const ring = Number(ringStr);
const root = process.cwd();
const out = ringPath(root, levelId, ring);
const rel = `data/words/${levelId}/${ringFileName(ring)}`;
if (existsSync(out) && !flag('--force')) {
  console.error(`${rel} は既にあります（上書きするなら --force）`);
  process.exit(1);
}

const { words, lines, issues } = parseTsv(readFileSync(tsvFile, 'utf-8'), levelId);
const errs: string[] = issues
  .filter((i) => i.level === 'error')
  .map((i) => `${tsvFile}:${i.line}: ${i.message}`);
const warns: string[] = [];
words.forEach((w, i) => {
  const r = lintWord(w);
  errs.push(...r.errors.map((m) => `${tsvFile}:${lines[i]}: ${w.headword}: ${m}`));
  warns.push(...r.warnings.map((m) => `${tsvFile}:${lines[i]}: ${w.headword}: ${m}`));
});
errs.push(...lintRing(words).errors.map((m) => `${tsvFile}: ${m}`));

// 既存データとあわせて検証（id 重複・同レベル内の見出し語重複・語義重複の疑い）
const data = { levelId, ring, title: title ?? null, words };
if (errs.length === 0) {
  const src = loadSource(root);
  src.rings = src.rings.filter((r) => r.file !== rel);
  src.rings.push({ file: rel, json: data });
  const v = validateData(src);
  const mine = (m: { file: string; message: string }) =>
    m.file === rel || m.message.includes(`${levelId}:`);
  errs.push(...v.errors.filter(mine).map((e) => `${e.file}: ${e.message}`));
  warns.push(...v.warnings.filter((x) => x.file === rel).map((e) => `${e.file}: ${e.message}`));
}

for (const w of warns) console.log(`警告 ${w}`);
if (errs.length > 0) {
  for (const e of errs) console.log(`エラー ${e}`);
  console.log(`変換できません（エラー ${errs.length} 件）。該当行を直して再実行してください`);
  process.exit(1);
}
if (flag('--dry')) {
  console.log(`OK（dry-run）: ${words.length} 語 / 警告 ${warns.length} 件`);
} else {
  writeText(out, ringToJson(data));
  const ph = words.filter((w) => w.kind === 'phrase').length;
  console.log(
    `${rel} を作成: ${words.length} 語（単語 ${words.length - ph} / 熟語 ${ph}）/ 警告 ${warns.length} 件`,
  );
}
void formatTsv;
