import { CONTINENT_ORDER, FIRST_ISLAND_ORDER } from '../data/stages';

const ARCHIPELAGO_LANDSCAPE = [[136, 132], [382, 106], [636, 132], [865, 159], [756, 329], [500, 307], [234, 326], [139, 516], [442, 505], [762, 521]];
const CONTINENT_LANDSCAPE = [[170, 155], [474, 111], [773, 143], [828, 336], [519, 318], [211, 347], [244, 538], [548, 523], [760, 508]];
const ARCHIPELAGO_PORTRAIT = [[129, 99], [385, 104], [388, 254], [137, 250], [123, 399], [375, 404], [386, 553], [143, 550], [134, 699], [378, 703]];
const CONTINENT_PORTRAIT = [[139, 108], [366, 103], [384, 252], [144, 257], [127, 406], [373, 401], [382, 550], [136, 555], [130, 709]];

// Buttons and illustrations share the same anchors. Portrait has its own
// coastline and anchors so it keeps the full map at a readable size.
export const MAP_HIT = { width: 204, top: 90, bottom: 58 } as const;

export function worldMapLayout(continent: boolean, portrait: boolean, stageHeight: number) {
  const width = portrait ? 512 : 992;
  const height = stageHeight - (portrait ? 133 : 118);
  const coordinates = portrait
    ? (continent ? CONTINENT_PORTRAIT : ARCHIPELAGO_PORTRAIT)
    : (continent ? CONTINENT_LANDSCAPE : ARCHIPELAGO_LANDSCAPE);
  const order = continent ? CONTINENT_ORDER : FIRST_ISLAND_ORDER;
  const nodes = order.map((dan, i) => {
    const [x, y] = coordinates[i];
    return { dan, x, y: y * height / (portrait ? 767 : 650) };
  });
  const routes = nodes.slice(1).map((to, i) => {
    const from = nodes[i];
    const midX = (from.x + to.x) / 2;
    const midY = (from.y + to.y) / 2;
    const controls = Math.abs(to.x - from.x) > Math.abs(to.y - from.y)
      ? `${midX},${from.y} ${midX},${to.y}`
      : `${from.x},${midY} ${to.x},${midY}`;
    return { from: from.dan, to: to.dan, path: `M${from.x},${from.y} C${controls} ${to.x},${to.y}` };
  });
  const temple = continent ? { x: portrait ? 365 : 898, y: (portrait ? 709 / 767 : 574 / 650) * height } : null;
  return { width, height, nodes, routes, temple };
}

export type WorldMapLayout = ReturnType<typeof worldMapLayout>;
