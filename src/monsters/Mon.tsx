import type { CSSProperties, ReactNode } from 'react';
import type { Equipment } from '../engine/shop';
import { EquipmentArt } from './EquipmentArt';
import { MONS } from '../data/monsters';
import {
  Chikutan,
  Goennya,
  Gokakun,
  Gotchi,
  Hanago,
  Happan,
  Hitoden,
  Homurao,
  Homuri,
  Koinobon,
  Mikazukin,
  Moripan,
  Nijipega,
  Ryusei,
  Sakukon,
  Shizupi,
  Shizuryu,
  Tebukuron,
  Tentogo,
} from './art';
import { BuiltBoss, BuiltMon } from './builder';
import { Daijuoh, Gurenoh, Sunraio, Tsukikagerou, Uzumaking } from './legends';
import { AWAKENED_ART } from './awakenedArt';
import { SHINWA_ART } from './shinwaArt';
import { BOSS_SPECS, CONTINENT_SPECIAL_SPECS, MON_SPECS, viewOf } from './specs';

interface MonProps {
  id: string;
  size?: number;
  equipment?: Equipment;
  shiny?: boolean;
  /** まだ出会っていない子（黒いシルエット） */
  silhouette?: boolean;
  /** 左右反転 */
  flip?: boolean;
  /** その場で ふわふわ うごく */
  bob?: boolean;
  /** ぬしの ほうせき（光っている数 or 1こずつ） */
  gems?: number | boolean[];
  /** ★3 スーパーレアの にじのオーラ（足もとの光の輪）／★4 でんせつの おうごんの オーラを 出す */
  aura?: boolean;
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
  koinobon: () => <Koinobon />,
  sakukon: () => <Sakukon />,
  gokakun: () => <Gokakun />,
  goennya: () => <Goennya />,
  ryusei: () => <Ryusei />,
  nijipega: () => <Nijipega />,
  mikazukin: () => <Mikazukin />,
  gotchi: (gems) => <Gotchi gems={gems} />,
  // ★4 でんせつ
  gurenoh: () => <Gurenoh />,
  uzumaking: () => <Uzumaking />,
  daijuoh: () => <Daijuoh />,
  sunraio: () => <Sunraio />,
  tsukikagerou: () => <Tsukikagerou />,
};

/** 絵を かく: 手がき（art.tsx）→ モンビルダー → ぬしビルダー の じゅんに さがす。 */
function drawMon(id: string, gems?: number | boolean[]): ReactNode {
  const special = SHINWA_ART[id] ?? AWAKENED_ART[id];
  if (special) return special();
  const hand = ART[id];
  if (hand) return hand(gems);
  const continental = CONTINENT_SPECIAL_SPECS[id];
  if (continental) return (
    <>
      <path d="M120 14 L220 83 L200 195 L120 222 L40 195 L20 83 Z" fill="none" stroke={"var(--c)"} strokeWidth={MONS[id].rarity === 5 ? 8 : 4} />
      <g transform="translate(20 18)"><BuiltMon spec={continental} /></g>
    </>
  );
  const spec = MON_SPECS[id];
  if (spec) return <BuiltMon spec={spec} />;
  const boss = BOSS_SPECS[id];
  if (boss) return <BuiltBoss spec={boss} gems={gems} />;
  return null;
}

export function Mon({ id, size = 200, shiny = false, silhouette = false, flip = false, bob = false, gems, aura = false, equipment, className, style }: MonProps) {
  const def = MONS[id];
  const pal = shiny ? def.shiny : def.palette;
  const view = viewOf(id);
  const vars = { '--a': pal.a, '--b': pal.b, '--c': pal.c, '--d': pal.d, '--o': pal.o } as CSSProperties;
  const showAura = !silhouette && (def.rarity === 5 || (aura && (def.rarity ?? 0) >= 3));
  const legend = showAura && def.rarity === 4;
  const myth = showAura && def.rarity === 5;
  const cls = [
    'mon',
    bob ? 'mon-bob' : '',
    silhouette ? 'mon-silhouette' : '',
    shiny && !silhouette ? 'mon-shiny' : '',
    showAura ? 'mon-aura' : '',
    legend ? 'mon-aura-legend' : '',
    myth ? 'mon-aura-myth' : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <div className={cls} style={{ width: size, height: size, ...style }}>
      {(legend || myth) && <span className="mon-aura-rays" aria-hidden="true" />}
      {showAura && <span className="mon-aura-ring" aria-hidden="true" />}
      {(legend || myth) && (
        <span className="mon-aura-sparks" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
          {myth && <><i /><i /></>}
        </span>
      )}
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
        <g className="mon-body">
          {equipment && !silhouette && <EquipmentArt equipment={equipment} partnerId={id} behind />}
          {drawMon(id, gems)}
          {equipment && !silhouette && <EquipmentArt equipment={equipment} partnerId={id} />}
        </g>
      </svg>
    </div>
  );
}
