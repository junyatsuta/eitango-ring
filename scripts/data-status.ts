// レベル別の進捗を1表で表示する（目標語数に対する割合・次に作るリング番号）。
import { loadSource, validateData } from './lib/data';

const data = validateData(loadSource(process.cwd()));
const rows = [...data.levels]
  .sort((a, b) => a.order - b.order)
  .map((lv) => {
    const rings = data.rings.filter((r) => r.data.levelId === lv.id).map((r) => r.data);
    const words = rings.reduce((s, r) => s + r.words.length, 0);
    const phrases = rings.reduce(
      (s, r) => s + r.words.filter((w) => w.kind === 'phrase').length,
      0,
    );
    const last = rings.reduce((m, r) => Math.max(m, r.ring), 0);
    const lastLen = rings.find((r) => r.ring === last)?.words.length ?? 0;
    return `${lv.order}\t${lv.id}\t${lv.group}\t${rings.length}\t${words}\t${phrases}\t${lv.targetWords}\t${Math.round((words / lv.targetWords) * 100)}%\t${lastLen < 100 && lastLen > 0 ? `r${last}(${lastLen}語)を補充` : `r${last + 1}`}`;
  });
console.log(
  ['order', 'level', 'group', 'rings', 'words', 'phrases', 'target', '達成', '次'].join('\t'),
);
console.log(rows.join('\n'));
const total = data.rings.reduce((s, r) => s + r.data.words.length, 0);
console.log(`合計 ${total} 語 / エラー ${data.errors.length} / 警告 ${data.warnings.length}`);
