/**
 * キャラクター別アクティブスキル（バトル中の 仲間アイコン タップ発動）の定義と計算。
 *
 * - ロール（4系統）ごとに 異なる 効果を持つ:
 *   - atk ⚔: ぜんたいアタック（次の正解で 敵全員に 答えぶん ＋ ついげきダメージ）
 *   - hp  ❤: みんなで かいふく（その場で 味方げんきを 回復）
 *   - def 🛡: てっぺきバリア（次の 敵の 攻撃を 防ぐ）
 *   - sp  ✨: パワーチャージ（次の正解が 連続ヒット ＋1〜＋3）
 * - ★が高いほど 必要ゲージが少なく（5 → 4 → 3）、効果も強い。ぬしは ★3 相当。
 * - 完全無音。出題・おぼえ度には一切さわらない。
 */
import { isBossId, rarityOf, rolesOf, type RoleKind } from '../data/monsters';
import { BASE_UNIT, monsterPower, scaled } from './scale';

export type SkillKind = RoleKind | 'kuku';
export type SkillTier = 1 | 2 | 3 | 4 | 5;

export interface ActiveSkillDef {
  kind: SkillKind;
  tier: SkillTier;
  name: string;
  /** 満タンになる 一発正解の 回数（★1:5 / ★2:4 / ★3・ぬし・★4:3） */
  maxGauge: number;
  /** instant: その場で即発動（❤・🛡） / arm: 構えて 次の正解で発動（⚔・✨） */
  timing: 'instant' | 'arm';
  /** ぜんたいアタックの おまけダメージ（5のしま基準・★2以上で付く） */
  aoeBonus: number;
  /** みんなで かいふくの 回復量（5のしま基準） */
  healAmount: number;
  /** てっぺきバリアで 完全防御する 回数 */
  barrierHits: number;
  /** てっぺきバリアで 半減防御する 追加回数（★2 は 1回完全＋1回半減） */
  barrierHalfHits: number;
  /** パワーチャージの 追加ヒット数（+1〜+3） */
  extraHits: number;
  hitBonus: number;
}

const MYTH_SKILL_NAMES: Readonly<Record<string, string>> = {
  honootori: 'にじいろ ほのおの まい',
  shionami: 'うみの めぐみ',
  morinushi: 'おおもりの たて',
  akebono: 'ひかりと やみの らせん',
  kukunokami: '九九の まもり',
  goukarei: 'ごうかの とけい',
  tokikage: 'かげの ときわたり',
  tsukishiro: 'つきの しずく',
  takeougi: 'たけの おうぎだて',
  shinjuou: 'しんじゅの いやしなみ',
  karyutei: 'ようがんの りゅうせん',
  hyogakuin: 'ひょうがの けっしょう',
  seirakuou: 'ほしくずの だいりゅうせい',
  kasamori: 'ほうしの にじまつり',
};

export const SKILL_NAME: Readonly<Record<SkillKind, string>> = {
  atk: 'ぜんたいアタック',
  hp: 'みんなで かいふく',
  def: 'てっぺきバリア',
  sp: 'パワーチャージ',
  kuku: '九九の まもり',
};

/** バトル画面の仲間スキル満タン時バッジ（ボックスからはみ出さない短い表記）。 */
export const SKILL_BADGE_LABEL: Readonly<Record<SkillKind, string>> = {
  atk: '⚔ぜんたい！',
  hp: '❤かいふく！',
  def: '🛡バリア！',
  sp: '✨れんぞく！',
  kuku: '🌟まもり！',
};

export const SKILL_MAX_GAUGE: Readonly<Record<SkillTier, number>> = { 1: 5, 2: 4, 3: 3, 4: 3, 5: 3 };
export const SKILL_AOE_BONUS: Readonly<Record<SkillTier, number>> = { 1: 0, 2: 5, 3: 10, 4: 20, 5: 30 };
export const SKILL_HEAL: Readonly<Record<SkillTier, number>> = { 1: 30, 2: 45, 3: 60, 4: 80, 5: 110 };
export const SKILL_BARRIER: Readonly<Record<SkillTier, { hits: number; half: number }>> = {
  1: { hits: 1, half: 0 },
  2: { hits: 1, half: 1 },
  3: { hits: 2, half: 0 },
  4: { hits: 3, half: 0 },
  5: { hits: 4, half: 0 },
};
export const SKILL_EXTRA_HITS: Readonly<Record<SkillTier, number>> = { 1: 1, 2: 2, 3: 2, 4: 3, 5: 4 };

/** そのモンスターの スキルの強さ段階（★1〜★4。ぬしは ★3 相当）。 */
export function skillTierOf(id: string): SkillTier {
  if (isBossId(id)) return 3;
  return rarityOf(id);
}

/** そのモンスターが持つ アクティブスキル。あいぼう・未知ID は null。 */
export function skillOf(id: string): ActiveSkillDef | null {
  const roles = rolesOf(id);
  if (roles.length === 0) return null;
  const kind = id === 'kukunokami' ? 'kuku' : roles[0].kind;
  const tier = skillTierOf(id);
  const barrier = SKILL_BARRIER[tier];
  const boost = monsterPower(id);
  return {
    kind,
    tier,
    name: MYTH_SKILL_NAMES[id] ?? SKILL_NAME[kind],
    maxGauge: SKILL_MAX_GAUGE[tier],
    timing: kind === 'atk' || kind === 'sp' ? 'arm' : 'instant',
    aoeBonus: kind === 'atk' ? Math.round((SKILL_AOE_BONUS[tier] + 5) * boost) - 5 : 0,
    healAmount: kind === 'kuku' ? 70 : kind === 'hp' ? Math.round(SKILL_HEAL[tier] * boost) : 0,
    barrierHits: kind === 'kuku' ? 2 : kind === 'def' ? barrier.hits : 0,
    barrierHalfHits: kind === 'def' ? barrier.half + (tier < 4 && boost > 1 ? 1 : 0) : 0,
    extraHits: kind === 'sp' ? SKILL_EXTRA_HITS[tier] : 0,
    hitBonus: kind === 'sp' ? (tier === 5 ? 16 : tier === 4 ? 12 : Math.round(20 * (boost - 1))) : 0,
  };
}

/** 島の「つよさの たんい」に合わせた かいふく量。 */
export function skillHealValue(skill: ActiveSkillDef, unit: number = BASE_UNIT): number {
  return scaled(skill.healAmount, unit);
}

/** 島の「つよさの たんい」に合わせた ぜんたいアタックのおまけダメージ。 */
export function skillAoeBonusValue(skill: ActiveSkillDef, unit: number = BASE_UNIT): number {
  return skill.aoeBonus > 0 ? scaled(skill.aoeBonus, unit) : 0;
}

/** 子ども向けの わかりやすい ひとこと説明。 */
export function skillShortDesc(skill: ActiveSkillDef, unit: number = BASE_UNIT): string {
  switch (skill.kind) {
    case 'atk': {
      const bonus = skillAoeBonusValue(skill, unit);
      return bonus > 0 ? `つぎの せいかいで てき ぜんいんに こうげき（+${bonus}）` : 'つぎの せいかいで てき ぜんいんに こうげき！';
    }
    case 'hp':
      return `みんなの げんきを +${skillHealValue(skill, unit)} かいふく！`;
    case 'kuku':
      return `げんき +${skillHealValue(skill, unit)} と バリア ${skill.barrierHits}かい！`;
    case 'def':
      return skill.barrierHalfHits > 0
        ? `こうげきを ${skill.barrierHits}かい ふせぎ、そのあと ${skill.barrierHalfHits}かい はんぶん！`
        : `つぎの こうげきを ${skill.barrierHits}かい ぜんぶ ふせぐ！`;
    case 'sp':
      return `つぎの せいかいが +${skill.extraHits}ヒット れんぞく！${skill.hitBonus > 0 ? ` おまけ +${scaled(skill.hitBonus, unit)}` : ''}`;
  }
}

/** スキルゲージが たまる目安。 */
export function skillChargeText(skill: ActiveSkillDef): string {
  return `いっぱつ ${skill.maxGauge}かい で OK`;
}
