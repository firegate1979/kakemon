import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * 「完全無音」の約束を守るための見張りテスト。
 * 音に関わるAPI・ライブラリ・ファイルが1行でも入ったら失敗する。
 */
const ROOT = resolve(__dirname, '..', '..');
const SELF = 'no-sound.test.ts';

const FORBIDDEN = [
  /howler/i,
  /AudioContext/i,
  /speechSynthesis/i,
  /SpeechSynthesisUtterance/i,
  /SpeechRecognition/i,
  /new\s+Audio\s*\(/,
  /<\s*audio\b/i,
  /HTMLAudioElement/,
  /HTMLMediaElement/,
  /tone\.js|from\s+['"]tone['"]/i,
  /\.(mp3|wav|ogg|m4a|aac|flac)\b/i,
];

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

describe('完全無音', () => {
  const files = [
    ...walk(join(ROOT, 'src')),
    ...walk(join(ROOT, 'public')),
    join(ROOT, 'index.html'),
    join(ROOT, 'vite.config.ts'),
  ].filter((p) => !p.endsWith(SELF));

  it('ソースに音声API・音声ファイルへの参照がない', () => {
    const hits: string[] = [];
    for (const file of files) {
      if (/\.(png|ico|webp|jpg)$/i.test(file)) continue;
      const text = readFileSync(file, 'utf8');
      for (const re of FORBIDDEN) {
        if (re.test(text)) hits.push(`${file}: ${re}`);
      }
    }
    expect(hits).toEqual([]);
  });

  it('音声ファイルが置かれていない', () => {
    expect(files.filter((p) => /\.(mp3|wav|ogg|m4a|aac|flac|mid|midi)$/i.test(p))).toEqual([]);
  });

  it('依存関係に音声ライブラリがない', () => {
    const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
    };
    const names = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies });
    expect(names.filter((n) => /howler|tone|sound|audio|speech|pizzicato|wavesurfer/i.test(n))).toEqual([]);
  });
});
