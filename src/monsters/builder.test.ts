import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BOSS_IDS, evolvesTo, ISLAND_MONS, LEGEND_IDS, MYTH_IDS, typeOf, MONS, PARTNER_KEYS, partnerMonId, rarityOf, ROLE_KINDS, rolesOf, WILD_IDS, ZUKAN_TOTAL } from '../data/monsters';
import { homeDanOf, PLAYABLE_DANS, stageOf } from '../data/stages';
import { CONTINENT_MONS } from '../data/continentMons';
import { KIWAMI_RECIPES } from '../engine/kiwami';
import { SHOP_ITEMS } from '../engine/shop';
import { Mon } from './Mon';
import { bellyLayout, BODIES, BODY_KINDS, crestLayout, maneLayout, orbitLayout, silhouetteKey, slotClashes, slotsOf, specProblems, tailLayout, VIEW_MAX, VIEW_MIN } from './parts';
import { BOSS_SPECS, CONTINENT_SPECIAL_SPECS, hasArt, HAND_DRAWN_IDS, MON_SPECS, viewOf } from './specs';

/** モンビルダーで つくる しま（5のしまは 手がき）。 */
const BUILT_DANS = [1, 2, 10, 3, 4, 6, 7, 8, 9];
const render = (id: string, shiny = false) => renderToStaticMarkup(createElement(Mon, { id, size: 120, shiny, gems: 9 }));

describe('モンビルダー: 全員に 絵が ある（2A）', () => {
  it('ずかんの 200ぴき ぜんいんに 絵が ある（手がき か ビルダー）', () => {
    const all = Object.keys(MONS);
    expect(new Set(all.map((id) => MONS[id].name)).size).toBe(all.length);
    for (const id of all) expect(hasArt(id), id).toBe(true);
    // 設計図は かならず 図鑑の だれかの もの（あまりが ない）
    for (const id of [...Object.keys(MON_SPECS), ...Object.keys(BOSS_SPECS), ...HAND_DRAWN_IDS]) expect(MONS[id], id).toBeDefined();
    expect(WILD_IDS.length + BOSS_IDS.length + LEGEND_IDS.length + MYTH_IDS.length + 1).toBe(ZUKAN_TOTAL);
    expect(ZUKAN_TOTAL).toBe(200);
    // ★4・★5 は 専用の 絵（240×240・ぬしと 同じ 大きさ）
    for (const id of [...LEGEND_IDS, ...MYTH_IDS]) {
      expect([...HAND_DRAWN_IDS, ...Object.keys(CONTINENT_SPECIAL_SPECS)], id).toContain(id);
      expect(viewOf(id), id).toBe(240);
    }
    // ビルダーで つくる やせいと ぬし
    expect(Object.keys(MON_SPECS)).toHaveLength(135);
    expect(Object.keys(BOSS_SPECS)).toHaveLength(18);
    for (const dan of BUILT_DANS) {
      for (const id of ISLAND_MONS[dan].wildIds) expect(MON_SPECS[id], id).toBeDefined();
      expect(BOSS_SPECS[ISLAND_MONS[dan].bossId]).toBeDefined();
    }
  });

  it('全員の 絵には ちがう 形の 組み合わせが ある', () => {
    const shapes = Object.keys(MONS).map((id) => {
      const body = render(id).split('class="mon-body"')[1];
      return [...body.matchAll(/<(?:path|ellipse|circle|polygon|rect)\b[^>]*>/g)]
        .map(([shape]) => shape.replace(/ (?:fill|stroke|class)="[^"]*"/g, ''));
    });
    for (const [i, left] of shapes.entries()) {
      const a = new Set(left);
      for (const right of shapes.slice(0, i)) {
        const b = new Set(right);
        const distance = [...a].filter((shape) => !b.has(shape)).length + [...b].filter((shape) => !a.has(shape)).length;
        expect(distance).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it('たいりくの しまには 8ひきの やせい・ぬし・でんせつ・きわみが そろう', () => {
    for (const { dan, base, target } of KIWAMI_RECIPES) {
      const stage = stageOf(dan);
      const island = CONTINENT_MONS[dan as keyof typeof CONTINENT_MONS];
      expect(stage.bossId).toBe(island.bossId);
      expect(stage.wildIds.map(rarityOf)).toEqual([1, 1, 1, 2, 2, 2, 3, 3]);
      const specs = [...stage.wildIds.map((id) => MON_SPECS[id]), CONTINENT_SPECIAL_SPECS[base]];
      expect(new Set(specs.slice(0, 8).map((spec) => spec.body)).size).toBe(8);
      for (const spec of specs) {
        expect(spec.motif).toMatchObject({ on: 'bundle', count: dan });
        expect(specProblems(spec)).toEqual([]);
      }
      expect(BOSS_SPECS[island.bossId].crown.count).toBe(dan);
      expect([rarityOf(base), rarityOf(target)]).toEqual([4, 5]);
      for (const id of stage.wildIds) {
        const next = evolvesTo(id)!;
        expect(rarityOf(next)).toBe(rarityOf(id) + 1);
        expect(typeOf(next)).toBe(stage.type);
      }
      expect(stage.wildIds.filter((id) => rarityOf(id) === 3).map(evolvesTo)).toEqual([base, base]);
    }
  });

  it('全員の しんかに ループが ない', () => {
    const kiwami = new Map<string, string>(KIWAMI_RECIPES.map(({ base, target }) => [base, target]));
    for (const id of Object.keys(MONS)) {
      const seen = new Set<string>();
      for (let next: string | null = id; next !== null; next = kiwami.get(next) ?? evolvesTo(next)) {
        expect(MONS[next], next).toBeDefined();
        expect(seen.has(next), id).toBe(false);
        seen.add(next);
      }
    }
  });

  it('全員 こわれずに 絵に なる（NaN・undefined が 入らない。いろちがいも）', () => {
    for (const id of Object.keys(MONS)) {
      for (const shiny of [false, true]) {
        const svg = render(id, shiny);
        expect(svg, id).toContain('<svg');
        expect(svg, id).not.toMatch(/NaN|undefined|Infinity/);
        // かいた 部品が ちゃんと ある
        expect(svg.length, id).toBeGreaterThan(600);
        expect(svg, id).toContain(`viewBox="0 0 ${viewOf(id)} ${viewOf(id)}"`);
      }
    }
  });

  it('3系統の あいぼうの 第3形態で 30品の そうびが 描ける', () => {
    for (const key of PARTNER_KEYS) {
      const id = partnerMonId(key, 3);
      expect(HAND_DRAWN_IDS).toContain(id);
      expect(viewOf(id)).toBe(200);
      expect(MONS[id].kind).toBe('partner');
      for (const item of SHOP_ITEMS) {
        const svg = renderToStaticMarkup(createElement(Mon, { id, equipment: { [item.slot]: item.id } }));
        expect(svg).toContain(`data-equipment="${item.id}"`);
        expect(svg).not.toMatch(/NaN|undefined|Infinity/);
      }
    }
  });

  it('いろちがいは CSS変数 5色（--a --b --c --d --o）を 入れかえるだけ（絵は 同じ）', () => {
    for (const id of [...Object.keys(MON_SPECS), ...Object.keys(BOSS_SPECS)]) {
      const def = MONS[id];
      for (const pal of [def.palette, def.shiny]) {
        for (const key of ['a', 'b', 'c', 'd', 'o'] as const) expect(pal[key], `${id}.${key}`).toMatch(/^#[0-9a-f]{6}$/i);
      }
      expect(def.shiny, id).not.toEqual(def.palette);
      const strip = (svg: string) => svg.replace(/style="[^"]*"/g, '').replace(/class="[^"]*"/g, '');
      expect(strip(render(id, true))).toBe(strip(render(id, false)));
      for (const v of ['var(--a)', 'var(--b)', 'var(--o)']) expect(render(id), id).toContain(v);
    }
  });
});

describe('モンビルダー: なまえ・かぶり チェック（2A）', () => {
  it('なまえは かぶらない・6文字まで・ひとことが ある', () => {
    const names = Object.values(MONS).map((m) => m.name);
    expect(new Set(names).size).toBe(names.length);
    for (const m of Object.values(MONS)) {
      expect([...m.name].length, m.name).toBeLessThanOrEqual(6);
      expect([...m.name].length, m.name).toBeGreaterThanOrEqual(2);
      expect(m.desc.length, m.id).toBeGreaterThan(0);
      expect(m.id).toBe(Object.keys(MONS).find((k) => MONS[k] === m));
    }
  });

  it('設計図は 土台に 合っている（パーツの 場所が かぶらない）', () => {
    for (const [id, spec] of Object.entries(MON_SPECS)) {
      expect(specProblems(spec), id).toEqual([]);
      expect(slotClashes(spec), id).toEqual([]);
      expect(new Set(slotsOf(spec)).size, id).toBe(slotsOf(spec).length);
      expect(BODY_KINDS, id).toContain(spec.body);
    }
    // かぶりは ちゃんと 見つかる（チェックが はたらいている）
    expect(slotClashes({ body: 'maru', motif: { on: 'crest', kind: 'tsuno', count: 1 }, extras: ['kanmuri'] })).toEqual(['top']);
    expect(specProblems({ body: 'yoko', motif: { on: 'orbit', kind: 'awa', count: 2 } })).toContain('orbit-on-wide-body');
    expect(specProblems({ body: 'shizuku', motif: { on: 'crest', kind: 'toge', count: 3 } })).toContain('crest-too-many');
    expect(specProblems({ body: 'maru', motif: { on: 'mane', kind: 'hanabira', count: 5 }, ears: 'neko' })).toContain('slot-clash:ears');
  });

  it('見た目の 骨組み（土台 × モチーフ）は 135ひき ぜんぶ ちがう。同じ しまの 中では 土台も かぶらない', () => {
    const keys = Object.values(MON_SPECS).map(silhouetteKey);
    expect(new Set(keys).size).toBe(keys.length);
    for (const dan of BUILT_DANS) {
      const bodies = ISLAND_MONS[dan].wildIds.map((id) => MON_SPECS[id].body);
      expect(new Set(bodies).size, `${dan}のしま`).toBe(bodies.length);
    }
    // 土台は ぜんぶ つかわれている
    expect(new Set(Object.values(MON_SPECS).map((s) => s.body)).size).toBe(BODY_KINDS.length);
    // ぬしも かんむり・つの・しっぽの 組み合わせが ちがう
    const bossKeys = Object.values(BOSS_SPECS).map((b) => `${b.crown.kind}|${b.horns}|${b.tail}`);
    expect(new Set(bossKeys).size).toBe(bossKeys.length);
  });

  it('数字モチーフは その しまの だんの 数（1のしま = 1こ、10のしま = 10こ）', () => {
    for (const dan of BUILT_DANS) {
      for (const id of ISLAND_MONS[dan].wildIds) expect(MON_SPECS[id].motif.count, id).toBe(dan);
      expect(BOSS_SPECS[ISLAND_MONS[dan].bossId].crown.count).toBe(dan);
    }
  });

  it('ならべた 部品は 絵の わくから はみ出さない', () => {
    const inside = (v: number, id: string) => {
      expect(Number.isFinite(v), id).toBe(true);
      expect(v, id).toBeGreaterThanOrEqual(VIEW_MIN);
      expect(v, id).toBeLessThanOrEqual(VIEW_MAX);
    };
    for (const [id, spec] of Object.entries(MON_SPECS)) {
      const m = spec.motif;
      const pts =
        m.on === 'crest'
          ? crestLayout(spec.body, m.kind, m.count)
          : m.on === 'belly'
            ? bellyLayout(spec.body, m.count)
            : m.on === 'orbit'
              ? orbitLayout(spec.body, m.count)
              : m.on === 'tail'
                ? tailLayout(spec.body, m.kind, m.count)
                : m.on === 'mane'
                  ? maneLayout(spec.body, m.count)
                  : [];
      if (m.on === 'crest' || m.on === 'belly' || m.on === 'orbit' || m.on === 'tail' || m.on === 'mane') expect(pts, id).toHaveLength(m.count);
      for (const p of pts) {
        inside(p.x, id);
        inside(p.y, id);
      }
    }
    // つなぎ目は 200×200 の 中
    for (const kind of BODY_KINDS) {
      const a = BODIES[kind];
      for (const [x, y] of [a.mouth, a.tail, a.shine, ...a.ears, ...a.arms]) {
        inside(x, kind);
        inside(y, kind);
      }
    }
  });
});

describe('ビルダー 9しまの かけモン（2C / Phase 3）', () => {
  it('どの しまも やせい 7ひき（★1 3・★2 2・★3 2）＋ ぬし 1ぴき', () => {
    for (const dan of BUILT_DANS) {
      const wild = ISLAND_MONS[dan].wildIds;
      expect(wild).toHaveLength(7);
      expect(wild.filter((id) => rarityOf(id) === 1), `${dan}`).toHaveLength(3);
      expect(wild.filter((id) => rarityOf(id) === 2), `${dan}`).toHaveLength(2);
      expect(wild.filter((id) => rarityOf(id) === 3), `${dan}`).toHaveLength(2);
      for (const id of wild) expect(MONS[id].kind).toBe('wild');
      expect(MONS[ISLAND_MONS[dan].bossId].kind).toBe('boss');
    }
    expect(BUILT_DANS.reduce((n, dan) => n + ISLAND_MONS[dan].wildIds.length + 1, 0)).toBe(72);
  });

  it('どの しまにも 4つの ロール（⚔❤🛡✨）が そろう', () => {
    for (const dan of PLAYABLE_DANS) {
      const kinds = new Set(stageOf(dan).wildIds.flatMap((id) => rolesOf(id).map((r) => r.kind)));
      expect([...kinds].sort(), `${dan}のしま`).toEqual([...ROLE_KINDS].sort());
      // ★1 だけでも ⚔❤🛡 が そろう（さいしょから くみあわせを えらべる）
      const first = new Set(
        stageOf(dan)
          .wildIds.filter((id) => rarityOf(id) === 1)
          .flatMap((id) => rolesOf(id).map((r) => r.kind)),
      );
      for (const k of ['atk', 'hp', 'def'] as const) expect(first.has(k), `${dan}のしま ${k}`).toBe(true);
    }
  });

  it('ロールの つよさは レア度どおり（★1・★2 は 1つ、★3 は 2つ、ぬしは 4つ ぜんぶ）', () => {
    for (const dan of BUILT_DANS) {
      for (const id of ISLAND_MONS[dan].wildIds) {
        const roles = rolesOf(id);
        const rarity = rarityOf(id);
        expect(roles, id).toHaveLength(rarity === 3 ? 2 : 1);
        expect(roles[0].level, id).toBe(rarity);
        if (rarity === 3) expect(roles[1].level, id).toBe(1);
        expect(new Set(roles.map((r) => r.kind)).size, id).toBe(roles.length);
      }
      const boss = rolesOf(ISLAND_MONS[dan].bossId);
      expect(boss.map((r) => r.kind).sort()).toEqual([...ROLE_KINDS].sort());
      expect(boss.every((r) => r.level === 1)).toBe(true);
    }
  });

  it('がったい しんか: ★1 → ★2 → ★3 と 同じ しまの 中で つながる（★3 は 同じ ぞくせいの ★4 でんせつへ）', () => {
    for (const dan of BUILT_DANS) {
      const wild = ISLAND_MONS[dan].wildIds;
      for (const id of wild) {
        const to = evolvesTo(id);
        if (rarityOf(id) === 3) {
          expect(typeOf(to!), id).toBe(MONS[id].type);
          expect(rarityOf(to!), id).toBe(4);
          expect(homeDanOf(to!), id).toBeNull();
          continue;
        }
        expect(to, id).not.toBeNull();
        expect(wild, id).toContain(to);
        expect(rarityOf(to!), id).toBe(rarityOf(id) + 1);
        expect(homeDanOf(to!)).toBe(dan);
      }
      // ★2・★3 は どれも だれかの しんか先（がったいで かならず 手に 入る）
      for (const id of wild.filter((x) => rarityOf(x) >= 2)) expect(wild.some((from) => evolvesTo(from) === id), id).toBe(true);
    }
  });

  it('しまの ぞくせいの 子が いちばん 多い', () => {
    for (const dan of BUILT_DANS) {
      const s = stageOf(dan);
      const same = s.wildIds.filter((id) => MONS[id].type === s.type).length;
      expect(same, `${dan}のしま`).toBeGreaterThanOrEqual(4);
      expect(MONS[s.bossId!].type).toBe(s.type);
    }
  });
});
