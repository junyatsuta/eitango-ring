// Amplify（Cognito + AppSync/DynamoDB）に保存する ProgressStore。
// Amplify のクライアントは最小のインターフェース（ModelApi）越しに使い、テストでは差し替える。
import type { WordRef } from '../../types';
import type { Clock, FlaggedEntry, ProgressStore, RemovedEntry } from './ProgressStore';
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

type RemovedRow = RemovedEntry & { id: string };
type FlaggedRow = FlaggedEntry & { id: string };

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

function refFields(ref: WordRef): WordRef {
  return { wordId: ref.wordId, levelId: ref.levelId, ring: ref.ring };
}

function stripId<T extends { id: string }>(row: T): Omit<T, 'id'> {
  const rest: Partial<T> = { ...row };
  delete rest.id;
  return rest as Omit<T, 'id'>;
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
    return rows.map(stripId);
  }

  async listFlagged(): Promise<FlaggedEntry[]> {
    const rows = await listAll(this.models.FlaggedWord);
    return rows.map(stripId);
  }

  async remove(ref: WordRef): Promise<void> {
    const now = this.clock();
    // 同じ wordId を二重に持たないよう、既存の記録を先に消す
    await this.deleteRemoved(ref.wordId);
    await this.deleteFlagged(ref.wordId);
    check(
      await this.models.RemovedWord.create({
        ...refFields(ref),
        removedAt: now.toISOString(),
        checkStage: 0,
        nextCheckAt: firstCheckAt(now),
      }),
    );
  }

  async restore(wordId: string): Promise<void> {
    await this.deleteRemoved(wordId);
  }

  async recordCheck(wordId: string, remembered: boolean): Promise<void> {
    if (!remembered) return this.restore(wordId);
    const rows = await listAll(this.models.RemovedWord, wordId);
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

  async setFlag(ref: WordRef, flagged: boolean): Promise<void> {
    const existing = await listAll(this.models.FlaggedWord, ref.wordId);
    if (!flagged) {
      await this.deleteFlagged(ref.wordId, existing);
      return;
    }
    if (existing.length > 0) return;
    check(
      await this.models.FlaggedWord.create({
        ...refFields(ref),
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

  private async deleteRemoved(wordId: string): Promise<void> {
    for (const row of await listAll(this.models.RemovedWord, wordId)) {
      check(await this.models.RemovedWord.delete({ id: row.id }));
    }
  }

  private async deleteFlagged(wordId: string, rows?: FlaggedRow[]): Promise<void> {
    for (const row of rows ?? (await listAll(this.models.FlaggedWord, wordId))) {
      check(await this.models.FlaggedWord.delete({ id: row.id }));
    }
  }
}
