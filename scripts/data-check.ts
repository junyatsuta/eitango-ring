// 単語データの検証のみ行う: npm run data:check
import { loadSource, report, validateData } from './lib/data';

const ok = report(validateData(loadSource(process.cwd())));
process.exit(ok ? 0 : 1);
