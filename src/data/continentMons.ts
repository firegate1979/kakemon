import type { MonDef, Palette } from './monsters';

const palette = ([a, b, c, d, o]: readonly string[]): Palette => ({ a, b, c, d, o });

export const CONTINENT_MONS = {
  11: { type: 'ほのお', bossId: 'enzunk', legendId: 'zoroen', kiwamiId: 'goukarei',
    palette: palette(["#f46b43","#fff0cc","#ffce61","#b22942","#522333"]), shiny: palette(["#b75597","#ffedf9","#ffd898","#7b3269","#44213d"]),
    bossName: 'エンヅンク', legendName: 'ゾロエン', kiwamiName: 'ゴウカレイ', kiwamiRole: 'atk', kiwamiSupport: 'def',
    wild: [
      ['hibotan', 'ヒボタン', '小さな ひばなで みちを てらす。', 'atk'],
      ['akaren', 'アカレン', 'あつい かぜの なかでも へっちゃら。', 'hp'],
      ['suminon', 'スミノン', 'あったかい すみを だいて ねむる。', 'def'],
      ['homuring', 'ホムリング', 'ひの わを くぐって あそぶ。', 'sp'],
      ['akabera', 'アカベラ', 'あかい みみで ひの おとを きく。', 'atk'],
      ['akagiki', 'アカギキ', 'いわを やいて すみかを つくる。', 'def'],
      ['kitsuen', 'キツエン', 'ふたつの かえんを つれて はしる。', 'atk'],
      ['reppika', 'レッピカ', 'ひばなを そらまで とばす。', 'hp'],
    ],
  },
  12: { type: 'やみ', bossId: 'tokicchi', legendId: 'yoruguru', kiwamiId: 'tokikage',
    palette: palette(["#8171c9","#f0e7ff","#8eeadc","#4b3982","#292045"]), shiny: palette(["#559ac1","#e6ffff","#fbcd6f","#364b83","#233252"]),
    bossName: 'トキッチ', legendName: 'ヨルグル', kiwamiName: 'トキカゲ', kiwamiRole: 'sp', kiwamiSupport: 'atk',
    wild: [
      ['kagetiku', 'カゲチク', 'チクタクと かげが のびる。', 'atk'],
      ['nemuzuki', 'ネムヅキ', 'まよなかまで ひるねを する。', 'hp'],
      ['kurokoma', 'クロコマ', 'くるくる まわって とけいを まもる。', 'def'],
      ['tokihane', 'トキハネ', 'まいばん おなじ じこくに とぶ。', 'sp'],
      ['kagetsubo', 'カゲツボ', 'つぼの なかに よるを あつめる。', 'atk'],
      ['kurobari', 'クロバリ', 'とけいの はりを みがく。', 'def'],
      ['mawarin', 'マワリン', 'はぐるまを まわして みちを ひらく。', 'atk'],
      ['yomigane', 'ヨミガネ', 'まよなかに かねを ならす。', 'hp'],
    ],
  },
  15: { type: 'ひかり', bossId: 'mochicchi', legendId: 'mangekko', kiwamiId: 'tsukishiro',
    palette: palette(["#f6ca69","#fff7dc","#b9deff","#d78954","#503057"]), shiny: palette(["#829cec","#f4f2ff","#d5f9ff","#7456ae","#342d61"]),
    bossName: 'モチッチ', legendName: 'マンゲッコ', kiwamiName: 'ツキシロ', kiwamiRole: 'hp', kiwamiSupport: 'sp',
    wild: [
      ['tsukumo', 'ツクモ', 'つきの ひかりで ほっぺが ひかる。', 'atk'],
      ['susupii', 'ススピー', 'すすきの あいだを とびまわる。', 'hp'],
      ['mochirin', 'モチリン', 'まんまるの もちに そっくり。', 'def'],
      ['hikarimo', 'ヒカリモ', 'つきみの よるに ぴょんと はねる。', 'sp'],
      ['ginmimi', 'ギンミミ', 'ぎんいろの みみで ほしの おとを きく。', 'atk'],
      ['komochi', 'コモチ', 'あたたかい もちを ともだちに あげる。', 'def'],
      ['tsukibue', 'ツキブエ', 'つきを みあげて ふえを ふく。', 'atk'],
      ['ginhane', 'ギンハネ', 'はねを ひろげて つきの みちを つくる。', 'hp'],
    ],
  },
  13: { type: 'くさ', bossId: 'takecchi', legendId: 'sasarion', kiwamiId: 'takeougi',
    palette: palette(["#78ad45","#fbf7d0","#c9e996","#477330","#253820"]), shiny: palette(["#e3aa54","#fff7da","#ffe295","#a85d36","#573324"]),
    bossName: 'タケッチ', legendName: 'ササリオン', kiwamiName: 'タケオウギ', kiwamiRole: 'def', kiwamiSupport: 'atk',
    wild: [
      ['sasanoko', 'ササノコ', 'たけのこを さがして つちを ほる。', 'atk'],
      ['fushimaru', 'フシマル', 'たけの ふしで ひとやすみ。', 'hp'],
      ['taketate', 'タケタテ', 'たけの たてで なかまを まもる。', 'def'],
      ['sasabue', 'ササブエ', 'ささの はっぱで かぜを よぶ。', 'sp'],
      ['taketobi', 'タケトビ', 'たけから たけへ とびうつる。', 'atk'],
      ['fushigame', 'フシガメ', 'かたい たけの こうらを せおう。', 'def'],
      ['sasajishi', 'ササジシ', 'ささを ゆらして ひとっとび。', 'atk'],
      ['takeryu', 'タケリュウ', 'そらまで のびる たけを そだてる。', 'hp'],
    ],
  },
  14: { type: 'みず', bossId: 'kaicchi', legendId: 'kairuka', kiwamiId: 'shinjuou',
    palette: palette(["#56bebb","#f3fcff","#f6caff","#4579b1","#233755"]), shiny: palette(["#b578d9","#fff4ff","#c5fbf7","#7560b5","#45305f"]),
    bossName: 'カイッチ', legendName: 'カイルカ', kiwamiName: 'シンジュオウ', kiwamiRole: 'hp', kiwamiSupport: 'def',
    wild: [
      ['awamite', 'アワミテ', 'あわの なかに しんじゅを かくす。', 'atk'],
      ['hamakoro', 'ハマコロ', 'なみと いっしょに ころころ。', 'hp'],
      ['kaimori', 'カイモリ', 'かいがらの ふたで みを まもる。', 'def'],
      ['nijikai', 'ニジカイ', 'ひらくと なないろに ひかる。', 'sp'],
      ['minamoa', 'ミナモア', 'みずの うえを すべって あそぶ。', 'atk'],
      ['shinjugame', 'シンジュガメ', 'しんじゅを こうらで あたためる。', 'def'],
      ['kaikujira', 'カイクジラ', 'なみを ふきあげて にじを かける。', 'atk'],
      ['pearuka', 'パールカ', 'うみの そこまで ともだちを はこぶ。', 'hp'],
    ],
  },
  16: { type: 'くさ', bossId: 'kasacchi', legendId: 'kinokaiser', kiwamiId: 'kasamori',
    palette: palette(["#cf7969","#fff1ce","#f8bc70","#7e4c6c","#4a2940"]), shiny: palette(["#7a9eeb","#f6f5ff","#c4f1c5","#624c98","#312b5a"]),
    bossName: 'カサッチ', legendName: 'キノカイザー', kiwamiName: 'カサモリ', kiwamiRole: 'sp', kiwamiSupport: 'hp',
    wild: [
      ['hoshipoko', 'ホシポコ', 'ほうしを ほしみたいに とばす。', 'atk'],
      ['kasakoron', 'カサコロン', 'きのこの かさで あまやどり。', 'hp'],
      ['kinototte', 'キノトッテ', 'みっちり ならんで かぜを ふせぐ。', 'def'],
      ['fuwadake', 'フワダケ', 'ふわふわの ほうしで そらを まう。', 'sp'],
      ['benikasa', 'ベニカサ', 'あかい かさが もりの めじるし。', 'atk'],
      ['mushikasa', 'ムシカサ', 'ちいさな むしに かさを かす。', 'def'],
      ['kasabane', 'カサバネ', 'かさを はねにして こずえを とぶ。', 'atk'],
      ['dakegoron', 'ダケゴロン', 'おおきな かさに なかまを あつめる。', 'hp'],
    ],
  },
  18: { type: 'ほのお', bossId: 'ryucchi', legendId: 'yoganryu', kiwamiId: 'karyutei',
    bossName: 'リュッチ', legendName: 'ヨウガリュウ', kiwamiName: 'カリュウテイ', kiwamiRole: 'atk', kiwamiSupport: 'sp',
    palette: { a: '#e96534', b: '#fff2cc', c: '#ffb947', d: '#ad2943', o: '#4d2035' },
    shiny: { a: '#655cd3', b: '#f2eaff', c: '#6af0ea', d: '#c65ff3', o: '#24204c' },
    wild: [
      ['hinotama', 'ヒノタマ', 'あたたかい たまを ころがす。', 'atk'],
      ['pukaryu', 'プカリュウ', 'ゆげに のって ひるねする。', 'hp'],
      ['urokoro', 'ウロコロ', 'うろこを まるめて みを まもる。', 'def'],
      ['magutobi', 'マグトビ', 'ようがんの うえを はねて すすむ。', 'atk'],
      ['hibarion', 'ヒバリオン', 'かざんの うたを うたう。', 'sp'],
      ['iwayoro', 'イワヨロ', 'かたい うろこは いわの よろい。', 'def'],
      ['enryuga', 'エンリュガ', 'ひの つばさで けむりを はらう。', 'atk'],
      ['tamaryu', 'タマリュウ', 'りゅうの たまを たいせつに まもる。', 'hp'],
    ],
  },
  17: { type: 'みず', bossId: 'yukicchi', legendId: 'koyuruka', kiwamiId: 'hyogakuin',
    bossName: 'ユキッチ', legendName: 'コユルカ', kiwamiName: 'ヒョウガクイ', kiwamiRole: 'def', kiwamiSupport: 'hp',
    palette: { a: '#66b4ed', b: '#f4ffff', c: '#65e0ec', d: '#3f76b9', o: '#213c67' },
    shiny: { a: '#b788e1', b: '#fff4fd', c: '#ffc4e0', d: '#7e58bf', o: '#422551' },
    wild: [
      ['yukupo', 'ユクポ', 'ゆきの かけらで あそぶ。', 'atk'],
      ['shiroron', 'シロロン', 'こおりの うえで まるくなる。', 'hp'],
      ['tsururun', 'ツルルン', 'つららが とけない ように みはる。', 'def'],
      ['hyotobi', 'ヒョウトビ', 'こおりを けって とびあがる。', 'atk'],
      ['sekka', 'セッカ', 'ゆきの けっしょうを ならべる。', 'sp'],
      ['shimoteto', 'シモテト', 'しもの たてで なかまを まもる。', 'def'],
      ['ginfubuki', 'ギンフブキ', 'はねを ふると こなゆきが まう。', 'atk'],
      ['reigyo', 'レイギョ', 'こおった みずうみを すいすい およぐ。', 'hp'],
    ],
  },
  19: { type: 'やみ', bossId: 'yorucchi', legendId: 'seitenra', kiwamiId: 'seirakuou',
    bossName: 'ヨルッチ', legendName: 'セイテンラ', kiwamiName: 'セイラクオウ', kiwamiRole: 'sp', kiwamiSupport: 'def',
    palette: { a: '#7665cf', b: '#f0e7ff', c: '#f8cc74', d: '#a782ea', o: '#291c4e' },
    shiny: { a: '#348f95', b: '#e2fff6', c: '#fca9d8', d: '#65dfba', o: '#183c46' },
    wild: [
      ['yorupiko', 'ヨルピコ', 'ながれぼしを みると ぴょんと はねる。', 'atk'],
      ['hoshimofu', 'ホシモフ', 'ほしの ひかりを あつめて ねむる。', 'hp'],
      ['kageishi', 'カゲイシ', 'よるの いわに かくれるのが とくい。', 'def'],
      ['sorakoma', 'ソラコマ', 'よぞらを こまの ように まわる。', 'atk'],
      ['suiseon', 'スイセオン', 'すいせいの しっぽに のって とぶ。', 'sp'],
      ['ruritate', 'ルリタテ', 'るりいろの いしを たてに する。', 'def'],
      ['meteoha', 'メテオハ', 'りゅうせいを おって やまを こえる。', 'atk'],
      ['yomihoshi', 'ヨミホシ', 'くらい よぞらでも ほしの みちが わかる。', 'hp'],
    ],
  },
} as const;

export const CONTINENT_ORDER = [11, 12, 15, 13, 14, 16, 18, 17, 19] as const;
export const CONTINENT_ENTRIES = CONTINENT_ORDER.map((dan) => [dan, CONTINENT_MONS[dan]] as const);
export const CONTINENT_ISLANDS = CONTINENT_ENTRIES.map(([, island]) => island);

const rarity = [1, 1, 1, 2, 2, 2, 3, 3] as const;
const nextWild = [3, 4, 5, 6, 6, 7] as const;
const islands = CONTINENT_ISLANDS;

export const CONTINENT_ROSTER = Object.fromEntries(Object.entries(CONTINENT_MONS).map(([dan, island]) => [Number(dan), {
  wildIds: island.wild.map(([id]) => id), bossId: island.bossId,
}]));

export const CONTINENT_EVOLUTIONS = Object.fromEntries(islands.flatMap((island) => island.wild.map(([id], i) =>
  [id, i < nextWild.length ? island.wild[nextWild[i]][0] : island.legendId],
)));

export const CONTINENT_DEFS: Record<string, MonDef> = Object.fromEntries(islands.flatMap((island) => {
  const { type, palette, shiny } = island;
  const def = (id: string, name: string, desc: string, extra: Pick<MonDef, 'kind' | 'rarity' | 'roles'>): [string, MonDef] =>
    [id, { id, name, desc, type, palette, shiny, ...extra }];
  return [
    ...island.wild.map(([id, name, desc, kind], i) => def(id, name, desc, {
      kind: 'wild', rarity: rarity[i], roles: [{ kind, level: rarity[i] }, ...(rarity[i] === 3 ? [{ kind: 'sp' as const, level: 1 as const }] : [])],
    })),
    def(island.bossId, island.bossName, '9この ほうせきで しまを まもる。', {
      kind: 'boss', roles: (['atk', 'hp', 'def', 'sp'] as const).map((kind) => ({ kind, level: 1 })),
    }),
    def(island.legendId, island.legendName, 'しまに つたわる でんせつの かけモン。', {
      kind: 'legend', rarity: 4, roles: [{ kind: 'atk', level: 4 }, { kind: 'def', level: 3 }],
    }),
    def(island.kiwamiId, island.kiwamiName, 'しまの わざを きわめた かけモン。', {
      kind: 'myth', rarity: 5, roles: [{ kind: island.kiwamiRole, level: 5 }, { kind: island.kiwamiSupport, level: 4 }],
    }),
  ];
}));
