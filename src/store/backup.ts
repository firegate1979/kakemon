/**
 * セーブの 書き出し／読み込み（JSON バックアップ）。純粋なロジックだけ（Vitest でテスト）。
 * 端末の こわれ・のりかえ・ブラウザの データ消去に そなえて、保護者が ファイルに とっておける。
 * 中身は セーブデータ だけ（個人情報は 入っていない）。どこにも 送信しない。
 */
import { mergeSave, type SaveData, type SavedData } from './saveData';

export const BACKUP_APP = 'kakemon';
export const BACKUP_FORMAT = 1;

export interface BackupFile {
  app: typeof BACKUP_APP;
  format: number;
  /** 書き出した日時（ISO 8601） */
  exportedAt: string;
  save: SaveData;
}

/** セーブを JSON の 文字列に する。 */
export function exportBackup(save: SaveData, now: Date = new Date()): string {
  const file: BackupFile = { app: BACKUP_APP, format: BACKUP_FORMAT, exportedAt: now.toISOString(), save };
  return JSON.stringify(file, null, 2);
}

/** バックアップの ファイル名（kakemon-save-20261212.json）。 */
export function backupFileName(now: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `kakemon-save-${now.getFullYear()}${p(now.getMonth() + 1)}${p(now.getDate())}.json`;
}

export type BackupError =
  /** JSON として 読めない */
  | 'not-json'
  /** かけモンの バックアップでは ない */
  | 'not-kakemon'
  /** あいぼうを えらぶ前の データ（読みこむ いみが ない） */
  | 'empty';

export type BackupResult = { ok: true; save: SaveData; exportedAt: string | null } | { ok: false; error: BackupError };

export const BACKUP_ERROR_TEXT: Record<BackupError, string> = {
  'not-json': 'ファイルを読めませんでした（JSON ではありません）。',
  'not-kakemon': 'かけモンのバックアップではないようです。',
  empty: 'あいぼうを選ぶ前のデータです。読み込めません。',
};

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * バックアップの 文字列を 読む。こわれた データでも アプリが とまらないよう、mergeSave で 形を そろえる。
 * むかしの かたち（だんごとに なる前）の セーブも そのまま 読める。
 */
export function parseBackup(text: string): BackupResult {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: 'not-json' };
  }
  if (!isObject(data)) return { ok: false, error: 'not-kakemon' };
  // 書き出した ファイル（{ app, save }）か、localStorage の なかみ（{ state: { save } }）の どちらでも 読める
  const state = isObject(data.state) ? data.state : null;
  const raw = data.app === BACKUP_APP && isObject(data.save) ? data.save : state && isObject(state.save) ? state.save : null;
  if (!raw) return { ok: false, error: 'not-kakemon' };
  const save = mergeSave(raw as SavedData);
  if (save.partner !== 'fire' && save.partner !== 'water' && save.partner !== 'grass') return { ok: false, error: 'empty' };
  return { ok: true, save, exportedAt: typeof data.exportedAt === 'string' ? data.exportedAt : null };
}
