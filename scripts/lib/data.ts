// 単語データ（data/）の読み込み・検証・検索・出力。data-check / data-find / data-build から使う。
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import {
  GENRE_LEVEL_ID,
  MAX_RING_SIZE,
  levelsFileSchema,
  ringFileSchema,
} from '../../src/lib/schema';
import type { DataIndex, GroupDef, LevelDef, LevelsFile, RingData, Word } from '../../src/types';

export type Issue = { file: string; message: string };

/** 読み込んだだけ（未検証）の元データ */
export type RawSource = {
  levels: unknown;
  rings: { file: string; json: unknown }[];
};

export type ValidationResult = {
  errors: Issue[];
  warnings: Issue[];
  /** スキーマを通ったデータ（errors があっても、通った分は入る） */
  levels: LevelDef[];
  groups: GroupDef[];
  genres: string[];
  rings: { file: string; data: RingData }[];
};

const LEVELS_FILE = 'data/levels.json';
const RING_FILE_RE = /^ring-(\d{3})\.json$/;

/** 見出し語から id の slug を作る（小文字化し、英数字以外を - に） */
export function slugify(headword: string): string {
  return headword
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** 重複判定用に見出し語を正規化する */
export function normalizeHeadword(headword: string): string {
  return headword.toLowerCase().replace(/\s+/g, ' ').trim();
}

export function ringFileName(ring: number): string {
  return `ring-${String(ring).padStart(3, '0')}.json`;
}

/** 意味（日本語）を比較用の語句に分ける。「〜を決める、決心する」→ ["を決める", "決心する"] */
export function meaningTerms(meaning: string): string[] {
  return meaning
    .replace(/[（(][^）)]*[）)]/g, '')
    .replace(/[〜～…\s]/g, '')
    .split(/[、,，;；・/／]/)
    .map((t) => t.replace(/^[をにがのとへで]/, ''))
    .filter((t) => t.length > 0);
}

function bigrams(s: string): string[] {
  if (s.length < 2) return [s];
  const out: string[] = [];
  for (let i = 0; i < s.length - 1; i++) out.push(s.slice(i, i + 2));
  return out;
}

function dice(a: string, b: string): number {
  const x = bigrams(a);
  const y = bigrams(b);
  const rest = [...y];
  let hit = 0;
  for (const g of x) {
    const i = rest.indexOf(g);
    if (i >= 0) {
      hit++;
      rest.splice(i, 1);
    }
  }
  return (2 * hit) / (x.length + y.length);
}

/** 2つの意味が「近い」（＝同じ語義とみなす）かどうか。完全ではないので警告用。 */
export function isCloseMeaning(a: string, b: string): boolean {
  for (const x of meaningTerms(a)) {
    for (const y of meaningTerms(b)) {
      if (x === y) return true;
      const [short, long] = x.length <= y.length ? [x, y] : [y, x];
      if (short.length >= 2 && short.length / long.length >= 0.5 && long.includes(short)) {
        return true;
      }
      if (short.length >= 3 && dice(x, y) >= 0.7) return true;
    }
  }
  return false;
}

/** リポジトリのルートから data/ を読み込む（検証はしない） */
export function loadSource(rootDir: string): RawSource {
  const read = (rel: string): unknown => {
    try {
      return JSON.parse(readFileSync(path.join(rootDir, rel), 'utf-8'));
    } catch (e) {
      throw new Error(`${rel} を読み込めません: ${e instanceof Error ? e.message : String(e)}`, {
        cause: e,
      });
    }
  };
  const levels = read(LEVELS_FILE);
  const rings: RawSource['rings'] = [];
  const wordsDir = path.join(rootDir, 'data/words');
  if (existsSync(wordsDir)) {
    for (const levelDir of readdirSync(wordsDir, { withFileTypes: true })) {
      if (!levelDir.isDirectory()) continue;
      for (const name of readdirSync(path.join(wordsDir, levelDir.name)).sort()) {
        if (!name.endsWith('.json')) continue;
        const rel = `data/words/${levelDir.name}/${name}`;
        rings.push({ file: rel, json: read(rel) });
      }
    }
  }
  return { levels, rings };
}

type Located = { word: Word; file: string; level: LevelDef; ring: number };

/** スキーマ・id・リングサイズ・重複ルールを検証する */
export function validateData(source: RawSource): ValidationResult {
  const errors: Issue[] = [];
  const warnings: Issue[] = [];
  const result: ValidationResult = {
    errors,
    warnings,
    levels: [],
    groups: [],
    genres: [],
    rings: [],
  };

  // --- levels.json ---
  const parsedLevels = levelsFileSchema.safeParse(source.levels);
  if (!parsedLevels.success) {
    for (const issue of parsedLevels.error.issues) {
      errors.push({ file: LEVELS_FILE, message: `${issue.path.join('.')}: ${issue.message}` });
    }
    return result;
  }
  const levelsFile: LevelsFile = parsedLevels.data;
  result.levels = [...levelsFile.levels].sort((a, b) => a.order - b.order);
  result.genres = levelsFile.genres;
  result.groups = [...levelsFile.groups].sort((a, b) => a.displayOrder - b.displayOrder);
  const groupIds = new Set<string>();
  const displayOrders = new Set<number>();
  for (const g of levelsFile.groups) {
    if (groupIds.has(g.id)) {
      errors.push({ file: LEVELS_FILE, message: `グループ id が重複しています: ${g.id}` });
    }
    if (displayOrders.has(g.displayOrder)) {
      errors.push({
        file: LEVELS_FILE,
        message: `グループの displayOrder が重複しています: ${g.displayOrder}`,
      });
    }
    groupIds.add(g.id);
    displayOrders.add(g.displayOrder);
  }
  const levelById = new Map<string, LevelDef>();
  const orders = new Set<number>();
  for (const level of levelsFile.levels) {
    if (levelById.has(level.id)) {
      errors.push({ file: LEVELS_FILE, message: `レベル id が重複しています: ${level.id}` });
    }
    if (orders.has(level.order)) {
      errors.push({ file: LEVELS_FILE, message: `order が重複しています: ${level.order}` });
    }
    if (!groupIds.has(level.group)) {
      errors.push({
        file: LEVELS_FILE,
        message: `レベル ${level.id} の group "${level.group}" が groups に定義されていません`,
      });
    }
    levelById.set(level.id, level);
    orders.add(level.order);
  }
  // order は 1〜レベル数 の連番（重複・欠番なし）
  for (let n = 1; n <= levelsFile.levels.length; n++) {
    if (!orders.has(n)) {
      errors.push({
        file: LEVELS_FILE,
        message: `order に欠番があります: ${n}（1〜${levelsFile.levels.length} にしてください）`,
      });
    }
  }
  for (const o of orders) {
    if (o > levelsFile.levels.length) {
      errors.push({
        file: LEVELS_FILE,
        message: `order が範囲外です: ${o}（1〜${levelsFile.levels.length}）`,
      });
    }
  }
  if (new Set(levelsFile.genres).size !== levelsFile.genres.length) {
    errors.push({ file: LEVELS_FILE, message: 'ジャンル名が重複しています' });
  }

  // --- 各リングファイル ---
  const located: Located[] = [];
  const ringsByLevel = new Map<string, { file: string; data: RingData }[]>();
  for (const { file, json } of source.rings) {
    const parsed = ringFileSchema.safeParse(json);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        errors.push({ file, message: `${issue.path.join('.')}: ${issue.message}` });
      }
      continue;
    }
    const data = parsed.data;
    const dirName = path.basename(path.dirname(file));
    const fileName = path.basename(file);
    const level = levelById.get(data.levelId);
    if (!level) {
      errors.push({ file, message: `levels.json に無い levelId です: ${data.levelId}` });
      continue;
    }
    if (dirName !== data.levelId) {
      errors.push({ file, message: `フォルダ名と levelId が一致しません: ${data.levelId}` });
    }
    if (!RING_FILE_RE.test(fileName) || fileName !== ringFileName(data.ring)) {
      errors.push({
        file,
        message: `ファイル名と ring が一致しません（ring=${data.ring} なら ${ringFileName(data.ring)}）`,
      });
    }
    if (data.levelId === GENRE_LEVEL_ID) {
      if (data.title === null) {
        errors.push({ file, message: 'ジャンル別のリングには title（ジャンル名）が必要です' });
      } else if (!levelsFile.genres.includes(data.title)) {
        errors.push({ file, message: `levels.json に無いジャンル名です: ${data.title}` });
      }
    } else if (data.title !== null) {
      errors.push({ file, message: 'ジャンル別以外のリングの title は null にしてください' });
    }
    for (const word of data.words) {
      const slug = slugify(word.headword);
      const expected = `${data.levelId}:${slug}`;
      const suffix = word.id.startsWith(`${expected}-`) ? word.id.slice(expected.length + 1) : null;
      if (slug === '') {
        errors.push({ file, message: `見出し語に英数字がありません: "${word.headword}"` });
      } else if (word.id !== expected && !(suffix !== null && /^([2-9]|[1-9]\d+)$/.test(suffix))) {
        errors.push({
          file,
          message: `id が見出し語と合いません: "${word.id}"（"${word.headword}" なら "${expected}"）`,
        });
      }
      if ((word.kind === 'word') === /\s/.test(word.headword.trim())) {
        warnings.push({
          file,
          message: `kind を確認してください: "${word.headword}" は ${word.kind} になっています`,
        });
      }
      located.push({ word, file, level, ring: data.ring });
    }
    result.rings.push({ file, data });
    const list = ringsByLevel.get(data.levelId) ?? [];
    list.push({ file, data });
    ringsByLevel.set(data.levelId, list);
  }

  // --- リング番号とリングサイズ ---
  for (const [levelId, list] of ringsByLevel) {
    list.sort((a, b) => a.data.ring - b.data.ring);
    const seen = new Map<number, string>();
    for (const { file, data } of list) {
      const prev = seen.get(data.ring);
      if (prev) errors.push({ file, message: `リング番号が ${prev} と重複しています` });
      seen.set(data.ring, file);
    }
    if (levelId === GENRE_LEVEL_ID) continue;
    list.forEach(({ file, data }, i) => {
      if (data.ring !== i + 1) {
        warnings.push({ file, message: `リング番号が連番になっていません（${i + 1} のはず）` });
      }
      if (i < list.length - 1 && data.words.length !== MAX_RING_SIZE) {
        warnings.push({
          file,
          message: `最後のリング以外は ${MAX_RING_SIZE} 語にしてください（現在 ${data.words.length} 語）`,
        });
      }
    });
  }

  // --- id の一意性 ---
  const byId = new Map<string, Located>();
  for (const item of located) {
    const prev = byId.get(item.word.id);
    if (prev) {
      errors.push({
        file: item.file,
        message: `id が重複しています: ${item.word.id}（${prev.file}）`,
      });
    } else {
      byId.set(item.word.id, item);
    }
  }

  // --- 見出し語の重複（レベル内はエラー、レベル間は語義が近ければ警告） ---
  const byHeadword = new Map<string, Located[]>();
  for (const item of located) {
    const key = normalizeHeadword(item.word.headword);
    const list = byHeadword.get(key) ?? [];
    list.push(item);
    byHeadword.set(key, list);
  }
  for (const list of byHeadword.values()) {
    if (list.length < 2) continue;
    list.sort((a, b) => a.level.order - b.level.order || a.ring - b.ring);
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const early = list[i]!;
        const late = list[j]!;
        if (early.level.id === late.level.id) {
          errors.push({
            file: late.file,
            message: `同じレベルに見出し語 "${late.word.headword}" が複数あります（${early.file}）。1エントリにまとめてください`,
          });
          continue;
        }
        for (const sense of late.word.senses) {
          const dup = early.word.senses.find((s) => isCloseMeaning(s.meaning, sense.meaning));
          if (dup) {
            warnings.push({
              file: late.file,
              message: `"${late.word.headword}" の語義「${sense.meaning}」は ${early.level.id}（${early.file}）の「${dup.meaning}」と重複の疑いがあります。後ろのレベル側から削除してください`,
            });
          }
        }
      }
    }
  }

  return result;
}

export type FindHit = {
  level: LevelDef;
  ring: number;
  file: string;
  word: Word;
};

/** 見出し語で全レベルを検索する（大文字小文字・空白の違いは無視。partial なら部分一致） */
export function findHeadword(data: ValidationResult, query: string, partial = false): FindHit[] {
  const q = normalizeHeadword(query);
  if (q === '') return [];
  const levelById = new Map(data.levels.map((l) => [l.id, l]));
  const hits: FindHit[] = [];
  for (const { file, data: ring } of data.rings) {
    const level = levelById.get(ring.levelId);
    if (!level) continue;
    for (const word of ring.words) {
      const h = normalizeHeadword(word.headword);
      if (partial ? h.includes(q) : h === q) hits.push({ level, ring: ring.ring, file, word });
    }
  }
  return hits.sort((a, b) => a.level.order - b.level.order || a.ring - b.ring);
}

/** public/data/index.json の内容を作る */
export function buildIndex(data: ValidationResult): DataIndex {
  return {
    groups: data.groups,
    levels: data.levels.map((level) => {
      const rings = data.rings
        .filter((r) => r.data.levelId === level.id)
        .sort((a, b) => a.data.ring - b.data.ring)
        .map((r) => ({ ring: r.data.ring, title: r.data.title, count: r.data.words.length }));
      return { ...level, totalWords: rings.reduce((sum, r) => sum + r.count, 0), rings };
    }),
  };
}

/**
 * 検証済みデータを outDir（public/data）へ出力する。
 * 開発サーバーの起動中でも配信が途切れないよう、フォルダは消さずに上書きし、不要になったファイルだけを消す。
 */
export function writeOutput(data: ValidationResult, outDir: string): void {
  const written = new Set<string>();
  const write = (rel: string, json: unknown) => {
    const file = path.join(outDir, rel);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, JSON.stringify(json));
    written.add(file);
  };
  write('index.json', buildIndex(data));
  for (const { data: ring } of data.rings) {
    write(path.join(ring.levelId, ringFileName(ring.ring)), ring);
  }
  const prune = (dir: string): boolean => {
    let empty = true;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory() ? prune(full) : !written.has(full)) {
        rmSync(full, { recursive: true, force: true });
      } else {
        empty = false;
      }
    }
    return empty;
  };
  prune(outDir);
}

/** 検証結果を表示する。エラーがあれば false を返す。 */
export function report(
  result: ValidationResult,
  log: (line: string) => void = console.log,
): boolean {
  for (const w of result.warnings) log(`警告 ${w.file}: ${w.message}`);
  for (const e of result.errors) log(`エラー ${e.file}: ${e.message}`);
  const words = result.rings.reduce((sum, r) => sum + r.data.words.length, 0);
  log(
    `リング ${result.rings.length} 個 / ${words} 語を確認しました（エラー ${result.errors.length} 件、警告 ${result.warnings.length} 件）`,
  );
  return result.errors.length === 0;
}
