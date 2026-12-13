import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = resolve(__dirname, '..', '..');
const ignored = new Set(['.git', 'node_modules', 'dist', 'coverage', 'playwright-report', 'test-results']);
const extensions = 'mp3|wav|wave|ogg|oga|m4a|aac|flac|mid|midi|opus|aiff|wma';
const audioFile = new RegExp('\\.(' + extensions + ')$', 'i');
const audioReference = new RegExp('\\.(' + extensions + ')\\b', 'i');
const textFile = /\.(?:[cm]?[jt]sx?|html?|css|json|ya?ml|svg|webmanifest)$/i;
const webAudio = /\b(?:\w*AudioContext|\w*AudioNode|AudioParam|AudioBuffer(?:SourceNode)?|OscillatorNode|GainNode|BiquadFilterNode|ConvolverNode|DynamicsCompressorNode|WaveShaperNode|StereoPannerNode|AnalyserNode|AudioScheduledSourceNode|PeriodicWave|AudioWorklet(?:Node)?|createOscillator|createPeriodicWave|createBufferSource|createConvolver|createDynamicsCompressor|createWaveShaper|createStereoPanner|createAnalyser|audioSession)\b/;
const audioLibrary = /howler|(?:^|[/@-])tone(?:\.js|$)|sound|audio|speech|pizzicato|wavesurfer|meyda|standardized-audio-context/i;
const prohibited = [
  /\b(?:speechSynthesis|SpeechSynthesisUtterance|(?:webkit)?SpeechRecognition|HTMLAudioElement|HTMLMediaElement)\b/i,
  /\bnew\s+(?:(?:window|globalThis)\s*\.\s*)?Audio\s*\(/,
  /<\s*audio\b|createElement\s*\(\s*['\x60"]audio['\x60"]/i,
  /data:audio\//i,
  /(?:from\s*|import\s*\(\s*|require\s*\(\s*)['\x60"](?:howler|tone(?:\.js)?|pizzicato|wavesurfer(?:\.js)?|@tonejs\/[^'"]+|standardized-audio-context)(?:\/|['\x60"])/i,
  audioReference,
];

function projectFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const file = join(dir, entry.name);
    if (entry.isDirectory()) return ignored.has(entry.name) ? [] : projectFiles(file);
    return entry.isFile() ? [file] : [];
  });
}

describe('BGM音声ポリシー', () => {
  const files = projectFiles(root);

  it('Web Audio APIの使用はsrc/audio内に限定し、外部音声API・ファイルを参照しない', () => {
    const hits: string[] = [];
    for (const file of files) {
      const path = relative(root, file).replaceAll('\\', '/');
      if (!textFile.test(path) || path === 'src/engine/sound-policy.test.ts') continue;
      const text = readFileSync(file, 'utf8');
      const rules = path.startsWith('src/audio/') ? prohibited : [...prohibited, webAudio];
      for (const rule of rules) if (rule.test(text)) hits.push(path + ': ' + rule);
    }
    expect(hits).toEqual([]);
  });

  it('音声ファイルを置かず、Workboxの対象にも追加しない', () => {
    expect(files.filter((file) => audioFile.test(file))).toEqual([]);
    const config = readFileSync(join(root, 'vite.config.ts'), 'utf8');
    const patterns = config.match(/globPatterns\s*:\s*\[([^\]]*)\]/)?.[1];
    expect(patterns).toBeDefined();
    expect(patterns).not.toMatch(new RegExp('(?:[.,{\\s])(?:' + extensions + ')(?:[,}\\x60\\x27"\\s]|$)', 'i'));
  });

  it('外部音声ライブラリに依存しない', () => {
    const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
    const names = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies, ...pkg.optionalDependencies, ...pkg.peerDependencies });
    expect(names.filter((name) => audioLibrary.test(name))).toEqual([]);
  });
});
