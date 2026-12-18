// Amplify（Cognito + AppSync/DynamoDB）に保存する ProgressStore。
// Amplify のクライアントは最小のインターフェース（ModelApi）越しに使い、テストでは差し替える。
import type { Direction, WordRef } from '../../types';
import {
  normalizeDirection,
  type Clock,
  type FlaggedEntry,
  type ProgressStore,
  type RemovedEntry,
} from './ProgressStore';
import { advanceCheck, firstCheckAt } from './schedule';

type Result<T> = { data: T; nextToken?: string | null; errors?: readonly { message: string }[] };

/** Amplify の生成クライアントのうち、このストアが使う操作だけ */
export interface ModelApi<T> {
  list(args?: {
    filter?: Record<string, unknown>;
    nextToken?: string | null;
  }): Promise<Result<T[]>>;
  create(input: Omit<T, 'id'>): Promise<Result<unknown>>;
  update(input: Partial<T> & { id: string }): Promise<Result<unknown>>;
  delete(input: { id: string }): Promise<Result<unknown>>;
}

// DynamoDB の行。direction は日→英モード追加前の行には無い（null = 英→日）
type Row<T extends { direction: Direction }> = Omit<T, 'direction'> & {
  id: string;
  direction?: string | null;
};
type RemovedRow = Row<RemovedEntry>;
type FlaggedRow = Row<FlaggedEntry>;

export type AmplifyModels = {
  RemovedWord: ModelApi<RemovedRow>;
  FlaggedWord: ModelApi<FlaggedRow>;
};

/** API のエラー（errors 配列）を例外にする */
function check<T extends Result<unknown>>(res: T): T {
  if (res.errors && res.errors.length > 0) {
    throw new Error(res.errors.map((e) => e.message).join(' / '));
  }
  return res;
}

async function listAll<T>(api: ModelApi<T>, wordId?: string): Promise<T[]> {
  const out: T[] = [];
  let nextToken: string | null | undefined;
  do {
    const res = check(
      await api.list({
        ...(wordId ? { filter: { wordId: { eq: wordId } } } : {}),
        nextToken,
      }),
    );
    out.push(...res.data);
    nextToken = res.nextToken;
  } while (nextToken);
  return out;
}

/** 同じ単語・同じ方向の行だけを取得する */
async function listSame<T extends { direction?: string | null }>(
  api: ModelApi<T>,
  wordId: string,
  direction: Direction,
): Promise<T[]> {
  const rows = await listAll(api, wordId);
  return rows.filter((r) => normalizeDirection(r.direction) === direction);
}

function refFields(ref: WordRef): WordRef {
  return { wordId: ref.wordId, levelId: ref.levelId, ring: ref.ring };
}

/** 行から id を除き、direction を補った記録にする */
function toEntry<T extends { direction: Direction }>(row: Row<T>): T {
  const rest: Partial<Row<T>> = { ...row };
  delete rest.id;
  return { ...rest, direction: normalizeDirection(row.direction) } as unknown as T;
}

export class AmplifyProgressStore implements ProgressStore {
  private readonly clock: Clock;

  constructor(
    private readonly models: AmplifyModels,
    options: { clock?: Clock } = {},
  ) {
    this.clock = options.clock ?? (() => new Date());
  }

  async listRemoved(): Promise<RemovedEntry[]> {
    const rows = await listAll(this.models.RemovedWord);
    return rows.map((r) => toEntry<RemovedEntry>(r));
  }

  async listFlagged(): Promise<FlaggedEntry[]> {
    const rows = await listAll(this.models.FlaggedWord);
    return rows.map((r) => toEntry<FlaggedEntry>(r));
  }

  async remove(ref: WordRef, direction: Direction): Promise<void> {
    const now = this.clock();
    // 同じ単語・同じ方向を二重に持たないよう、既存の記録を先に消す
    await this.deleteRemoved(ref.wordId, direction);
    await this.deleteFlagged(ref.wordId, direction);
    check(
      await this.models.RemovedWord.create({
        ...refFields(ref),
        direction,
        removedAt: now.toISOString(),
        checkStage: 0,
        nextCheckAt: firstCheckAt(now),
      }),
    );
  }

  async restore(wordId: string, direction: Direction): Promise<void> {
    await this.deleteRemoved(wordId, direction);
  }

  async recordCheck(wordId: string, direction: Direction, remembered: boolean): Promise<void> {
    if (!remembered) return this.restore(wordId, direction);
    const rows = await listSame(this.models.RemovedWord, wordId, direction);
    const now = this.clock();
    for (const row of rows) {
      check(
        await this.models.RemovedWord.update({
          id: row.id,
          ...advanceCheck(row.checkStage, now),
        }),
      );
    }
  }

  async setFlag(ref: WordRef, direction: Direction, flagged: boolean): Promise<void> {
    const existing = await listSame(this.models.FlaggedWord, ref.wordId, direction);
    if (!flagged) {
      await this.deleteFlagged(ref.wordId, direction, existing);
      return;
    }
    if (existing.length > 0) return;
    check(
      await this.models.FlaggedWord.create({
        ...refFields(ref),
        direction,
        flaggedAt: this.clock().toISOString(),
      }),
    );
  }

  /** 他の端末での変更は、タブに戻ってきたときに読み直して反映する */
  subscribe(cb: () => void): () => void {
    const onVisible = () => {
      if (document.visibilityState === 'visible') cb();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }

  private async deleteRemoved(wordId: string, direction: Direction): Promise<void> {
    for (const row of await listSame(this.models.RemovedWord, wordId, direction)) {
      check(await this.models.RemovedWord.delete({ id: row.id }));
    }
  }

  private async deleteFlagged(
    wordId: string,
    direction: Direction,
    rows?: FlaggedRow[],
  ): Promise<void> {
    for (const row of rows ?? (await listSame(this.models.FlaggedWord, wordId, direction))) {
      check(await this.models.FlaggedWord.delete({ id: row.id }));
    }
  }
}
