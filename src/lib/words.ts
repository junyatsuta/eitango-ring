// 単語データ（public/data/**）の取得とキャッシュ。必要な分だけ取得する。
import type { DataIndex, RingData, Word } from '../types';

const cache = new Map<string, Promise<unknown>>();

type Tracked<T> = Promise<T> & { status?: 'fulfilled' | 'rejected'; value?: T; reason?: unknown };

function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  let p = cache.get(key) as Tracked<T> | undefined;
  if (!p) {
    const created: Tracked<T> = load();
    // React の use() は status / value を見て、取得済みなら待たずに値を返す（「読み込み中」のちらつき防止）
    created.then(
      (value) => {
        created.status = 'fulfilled';
        created.value = value;
      },
      (reason: unknown) => {
        created.status = 'rejected';
        created.reason = reason;
      },
    );
    p = created;
    cache.set(key, p);
  }
  return p;
}

async function fetchJson<T>(path: string): Promise<T> {
  const res = await fetch(`${import.meta.env.BASE_URL}data/${path}`);
  if (!res.ok) throw new Error(`単語データを取得できませんでした（${path}: ${res.status}）`);
  return (await res.json()) as T;
}

export function ringPath(levelId: string, ring: number): string {
  return `${levelId}/ring-${String(ring).padStart(3, '0')}.json`;
}

/**
 * 取得済みなら値を返し、取得中なら Suspense に待ってもらう（失敗は ErrorBoundary へ）。
 * 渡すのは、このファイルの load 関数が返すキャッシュ済みの Promise に限る。
 */
export function useLoaded<T>(promise: Promise<T>): T {
  const tracked = promise as Tracked<T>;
  if (tracked.status === 'fulfilled') return tracked.value as T;
  if (tracked.status === 'rejected') throw tracked.reason;
  throw promise;
}

/** レベル・リング一覧と語数 */
export function loadIndex(): Promise<DataIndex> {
  return cached('index', () => fetchJson<DataIndex>('index.json'));
}

/** リング1つ分の単語データ */
export function loadRing(levelId: string, ring: number): Promise<RingData> {
  const path = ringPath(levelId, ring);
  return cached(path, () => fetchJson<RingData>(path));
}

export type RingKey = { levelId: string; ring: number };

/** 複数リングをまとめて取得し、単語 id → 単語 の対応表にする（一覧画面・抜き打ちチェック用） */
export function loadWordMap(keys: readonly RingKey[]): Promise<Map<string, Word>> {
  const paths = [...new Set(keys.map((k) => ringPath(k.levelId, k.ring)))].sort();
  return cached(`map:${paths.join('|')}`, async () => {
    // 1つでも取得できなければ失敗として扱う（ErrorBoundary の「もう一度読み込む」で取り直す）。
    // 一部だけで続けると、抜き打ちチェックの単語が黙って抜け落ちてしまう
    const rings = await Promise.all(
      paths.map((path) => cached(path, () => fetchJson<RingData>(path))),
    );
    const map = new Map<string, Word>();
    for (const ring of rings) for (const w of ring.words) map.set(w.id, w);
    return map;
  });
}

/** キャッシュを捨てる（再読み込み・テスト用） */
export function clearWordCache(): void {
  cache.clear();
}

export function ringLabel(ring: { ring: number; title: string | null }): string {
  return ring.title ?? `リング${ring.ring}`;
}
