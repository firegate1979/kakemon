import type { CSSProperties, ReactNode } from 'react';
import { MONS } from '../data/monsters';
import { Chikutan, Gotchi, Hanago, Happan, Hitoden, Homurao, Homuri, Moripan, Shizupi, Shizuryu, Tebukuron, Tentogo } from './art';

interface MonProps {
  id: string;
  size?: number;
  shiny?: boolean;
  /** まだ出会っていない子（黒いシルエット） */
  silhouette?: boolean;
  /** 左右反転 */
  flip?: boolean;
  /** その場で ふわふわ うごく */
  bob?: boolean;
  /** ゴッチの ほうせき（光っている数 or 1こずつ） */
  gems?: number | boolean[];
  className?: string;
  style?: CSSProperties;
}

const ART: Record<string, (gems?: number | boolean[]) => ReactNode> = {
  homuri: () => <Homuri />,
  homurao: () => <Homurao />,
  shizupi: () => <Shizupi />,
  shizuryu: () => <Shizuryu />,
  happan: () => <Happan />,
  moripan: () => <Moripan />,
  hitoden: () => <Hitoden />,
  tebukuron: () => <Tebukuron />,
  hanago: () => <Hanago />,
  chikutan: () => <Chikutan />,
  tentogo: () => <Tentogo />,
  gotchi: (gems) => <Gotchi gems={gems} />,
};

const VIEW: Record<string, number> = { gotchi: 240 };

export function Mon({ id, size = 200, shiny = false, silhouette = false, flip = false, bob = false, gems, className, style }: MonProps) {
  const def = MONS[id];
  const pal = shiny ? def.shiny : def.palette;
  const view = VIEW[id] ?? 200;
  const vars = { '--a': pal.a, '--b': pal.b, '--c': pal.c, '--d': pal.d, '--o': pal.o } as CSSProperties;
  const cls = ['mon', bob ? 'mon-bob' : '', silhouette ? 'mon-silhouette' : '', shiny && !silhouette ? 'mon-shiny' : '', className ?? '']
    .filter(Boolean)
    .join(' ');
  return (
    <div className={cls} style={{ width: size, height: size, ...style }}>
      <svg
        viewBox={`0 0 ${view} ${view}`}
        width={size}
        height={size}
        overflow="visible"
        style={{ ...vars, transform: flip ? 'scaleX(-1)' : undefined }}
        role="img"
        aria-label={silhouette ? '？？？' : def.name}
      >
        <ellipse className="mon-shadow" cx={view / 2} cy={view * 0.955} rx={view * 0.3} ry={view * 0.045} fill="#000" opacity={0.18} />
        <g className="mon-body">{ART[id](gems)}</g>
      </svg>
    </div>
  );
}
