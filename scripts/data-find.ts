// 見出し語が既存データにあるか検索する（重複回避用）
//   npm run data:find -- "take care of" fine
//   npm run data:find -- --partial care
import { findHeadword, loadSource, validateData } from './lib/data';

const args = process.argv.slice(2);
const partial = args.includes('--partial');
const queries = args.filter((a) => !a.startsWith('--'));
if (queries.length === 0) {
  console.error('使い方: npm run data:find -- [--partial] "<headword>" ["<headword>" ...]');
  process.exit(1);
}

const data = validateData(loadSource(process.cwd()));
for (const query of queries) {
  const hits = findHeadword(data, query, partial);
  if (hits.length === 0) {
    console.log(`"${query}": 見つかりません`);
    continue;
  }
  console.log(`"${query}": ${hits.length} 件`);
  for (const hit of hits) {
    console.log(
      `  [${hit.level.order}] ${hit.level.id} ring ${hit.ring}  ${hit.word.headword}  (${hit.word.id})`,
    );
    for (const sense of hit.word.senses) console.log(`      ${sense.pos}: ${sense.meaning}`);
  }
}
