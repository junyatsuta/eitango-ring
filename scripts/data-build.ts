// 単語データを検証して public/data へ出力する: npm run data:build
import path from 'node:path';
import { loadSource, report, validateData, writeOutput } from './lib/data';

const result = validateData(loadSource(process.cwd()));
if (!report(result)) {
  console.error('エラーがあるため出力を中止しました');
  process.exit(1);
}
writeOutput(result, path.join(process.cwd(), 'public/data'));
console.log('public/data に出力しました');
