// 候補語を既存データに対して一括で重複チェックする（重複・要確認だけを出力）。
//   npm run data:dup -- <levelId> <candidates.txt | ->
// candidates: 1行1語（TSV でもよい。先頭列を見出し語として使う。# 始まりは無視）。
import { readFileSync } from 'node:fs';
import { loadSource, validateData } from './lib/data';
import { dupKey } from './lib/tools';

const [levelId, file] = process.argv.slice(2);
if (!levelId || !file) {
  console.error('使い方: npm run data:dup -- <levelId> <candidates.txt | ->');
  process.exit(1);
}
const text = readFileSync(file === '-' ? 0 : file, 'utf-8');
const cands = text
  .split(/\r?\n/)
  .filter((l) => l.trim() !== '' && !l.startsWith('#') && !l.startsWith('>'))
  .map((l) => (l.split('\t')[0] ?? '').trim());

const data = validateData(loadSource(process.cwd()));
const me = data.levels.find((l) => l.id === levelId);
if (!me) {
  console.error(`未知の levelId: ${levelId}`);
  process.exit(1);
}
const byKey = new Map<
  string,
  { lv: string; order: number; ring: number; hw: string; meanings: string }[]
>();
for (const { data: r } of data.rings) {
  const lv = data.levels.find((l) => l.id === r.levelId);
  if (!lv) continue;
  for (const w of r.words) {
    const k = dupKey(w.headword);
    const list = byKey.get(k) ?? [];
    list.push({
      lv: lv.id,
      order: lv.order,
      ring: r.ring,
      hw: w.headword,
      meanings: w.senses.map((s) => s.meaning).join('; '),
    });
    byKey.set(k, list);
  }
}

const seen = new Map<string, string>();
let clean = 0;
for (const c of cands) {
  const k = dupKey(c);
  const prev = seen.get(k);
  seen.set(k, c);
  const hits = (byKey.get(k) ?? []).filter((h) => h.lv !== levelId || true);
  const lines: string[] = [];
  if (prev) lines.push(`  候補内で重複: ${prev}`);
  for (const h of hits) {
    const kind =
      h.order <= me.order ? (h.hw.toLowerCase() === c.toLowerCase() ? 'DUP' : 'DUP~') : 'LATER';
    lines.push(`  ${kind} ${h.lv} r${h.ring} "${h.hw}" 〈${h.meanings}〉`);
  }
  if (lines.length === 0) clean++;
  else console.log(`${c}\n${lines.join('\n')}`);
}
console.log(
  `候補 ${cands.length} 語: 重複なし ${clean} / 要確認 ${cands.length - clean}` +
    '（DUP=同じ見出し語が同レベル以前に有り、DUP~=表記ゆれ、LATER=後のレベルに有り→後ろ側を削除）',
);
