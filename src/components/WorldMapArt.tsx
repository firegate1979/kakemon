import type { WorldMapLayout } from '../layout/worldMap';
import { Mountain, Pine, WorldMapLandmark } from './WorldMapLandmarks';

const COAST_WIDE = 'M14 193Q4 126 63 96l56-5 35-43 69 16 65-41 68 27 52-18 69 29 76-34 76 25 62-18 45 49 90 2 27 57 59 41-24 65 24 66-31 38 17 74-42 43 18 53-66 39-67-10-47 42-65-17-82 40-73-34-58 17-48-29-85 28-52-41-83 6-36-51-66-14 6-52-70-49 25-64-25-33Z';
const COAST_TALL = 'M87 19 280 18l93 28 160-18 138 9 43-17 126 30 59 57-29 52 78 44-34 71 51 41-29 59 43 72-35 45 12 57-72 24-45 48-127-15-82 29-85-14-112 22-74-20-124-14-5-37-91-53 14-69-60-47 32-43-33-55 45-58-12-43 59-46-54-53Z';
const RIVER_WIDE = 'M927 637Q838 564 787 448T694 361Q628 372 617 322T540 250Q474 241 450 192T350 159Q282 164 262 114L240 35';
const RIVER_TALL = 'M660 635Q612 589 622 560T521 513Q442 494 522 455T496 389Q443 356 480 336T495 269Q455 228 530 212T539 145Q487 98 539 22';

function Compass({ x, y, size }: { x: number; y: number; size: number }) {
  return <g transform={`translate(${x} ${y}) scale(${size})`}>
    <circle r="44" fill="#173b64" opacity=".31" />
    <circle r="43" fill="none" stroke="#fff1b9" strokeWidth="1.6" />
    <circle r="34" fill="none" stroke="#fff1b9" strokeDasharray="2 5" strokeWidth="1.4" />
    <path d="m-24-24 24 11 24-11-11 24 11 24L0 13l-24 11 11-24Z" fill="#7ecfd1" opacity=".78" />
    <path d="M0-39 8-8l31 8L8 8 0 39-8 8-39 0l31-8Z" fill="#ffe6a2" stroke="#315079" strokeWidth="1.4" />
    <path d="M0-39V0L-8-8ZM39 0H0l8-8ZM0 39V0l8 8ZM-39 0H0l-8 8Z" fill="#c88d56" />
    <circle r="3" fill="#fff8d0" />
    <text y="-49" textAnchor="middle" fill="#fff0ba" fontSize="13" fontWeight="bold">N</text>
  </g>;
}

function Cloud({ x, y, size, opacity }: { x: number; y: number; size: number; opacity: number }) {
  return <g transform={`translate(${x} ${y}) scale(${size})`} opacity={opacity}>
    <path d="M-92 6q-1-12 30-16 9-20 39-13 19-31 57-8 30-14 48 11 27 5 27 15-9 15-72 17-92 11-129-6Z" fill="#e6f4ff" />
    <path d="M-91 4q13-10 46-8 11-15 40-13 20-14 40-8 27-4 45 9 11 1 21 10-12 10-66 11-95 11-126-1Z" fill="#fcfbff" />
    <path d="M-46 18q44 1 79-5m-64 14 33-2m47-11 17-2" stroke="#d6ebf9" strokeWidth="3" fill="none" strokeLinecap="round" />
  </g>;
}

function Ship({ x, y }: { x: number; y: number }) {
  return <g transform={`translate(${x} ${y}) rotate(-9)`} strokeLinejoin="round">
    <path d="M-30 10q17 5 31 0t29-2m-47 9q10 3 22 0" fill="none" stroke="#b6f4f3" strokeWidth="2" strokeLinecap="round" />
    <path d="M-21 1h43L13 11h-23Z" fill="#c47958" stroke="#365b77" strokeWidth="2" />
    <path d="M0 2v-34l13 4-13 5" fill="#f6a9a1" stroke="#426383" strokeWidth="2" />
    <path d="M-3-25-20-4h17Zm7 5L18-4H4Z" fill="#fff1cb" stroke="#739fb0" strokeWidth="1.4" />
  </g>;
}

function Mainland({ portrait, width, height }: { portrait: boolean; width: number; height: number }) {
  const coast = portrait ? COAST_TALL : COAST_WIDE;
  const river = portrait ? RIVER_TALL : RIVER_WIDE;
  const ranges = portrait
    ? [[.37,.19],[.55,.2],[.51,.42],[.51,.6],[.78,.86],[.42,.83]]
    : [[.3,.23],[.6,.2],[.34,.41],[.69,.44],[.38,.72],[.67,.73],[.94,.77]];
  return <>
    <g transform={`scale(${width / 992} ${height / 650})`}>
      <defs><clipPath id="world-mainland"><path d={coast} /></clipPath></defs>
      <path d={coast} fill="none" stroke="#9bc9cb" strokeWidth="28" strokeLinejoin="round" opacity=".52" />
      <path d={coast} fill="#746e9d" stroke="#6c78a1" strokeWidth="5" strokeLinejoin="round" transform="translate(0 11)" />
      <path d={coast} fill="url(#world-land)" stroke="#f7e0b0" strokeWidth="6" strokeLinejoin="round" />
      <g clipPath="url(#world-mainland)">
        <path d="M0 128Q212-28 473 92T1010 15V-20H-10Z" fill="#e0c1c1" opacity=".82" />
        <path d="M-20 490q180-129 360-69t341 1q216-90 335 7v249H-20Z" fill="#9cb4b9" opacity=".75" />
        <path d="M657 650q-165-129 31-191 150-42 353 19v204Z" fill="#ada5ca" opacity=".7" />
        <path d="M-10 350q230-130 380-65t365-14q142-33 269 37M-10 362q237-131 382-67t365-13q142-33 269 38M-10 374q228-128 382-69t365-12q142-33 269 38M-30 495q179-136 355-58 116 51 255 10m61 115q153-89 373-33m-357 45q146-76 357-33" stroke="#587f76" opacity=".25" fill="none" strokeWidth="1.7" />
        <path d={river} stroke="#e6ead2" strokeWidth="21" fill="none" />
        <path d={river} stroke="#70babe" strokeWidth="13" fill="none" />
        <path d={river} stroke="#a9e2d8" strokeWidth="4" fill="none" />
        <path d="M0 0H992V650H0Z" fill="url(#world-land-detail)" />
      </g>
    </g>
    {ranges.map(([x,y], i) => <g key={x} opacity=".66" transform={`translate(${x*width} ${y*height})`}>
      <Mountain x={-32} y={4} size={.62} snow={i > 3} /><Mountain x={6} y={0} size={.84} snow={i > 3} /><Mountain x={36} y={9} size={.48} snow={i > 3} />
      {i < 4 && <><Pine x={-36} y={14} size={.41} /><Pine x={39} y={19} size={.46} /></>}
    </g>)}
  </>;
}

export function WorldMapArt({ layout, continent, portrait, open, templeOpen }: { layout: WorldMapLayout; continent: boolean; portrait: boolean; open: ReadonlySet<number>; templeOpen?: boolean }) {
  const { width, height, nodes, routes, temple } = layout;
  const [compassX, compassY] = portrait
    ? (continent ? [.91, .916] : [.50, .075])
    : (continent ? [.054, .89] : [.91, .883]);
  const clouds = portrait
    ? [[.04,.16,.66], [.94,.25,.58], [.01,.52,.7], [.96,.68,.58], [.05,.91,.65], [.96,.97,.69]]
    : [[.055,.1,.83], [.93,.13,1], [.04,.48,.65], [.96,.58,.68], [.02,.91,.83], [.48,.97,.72], [.99,.9,1]];
  return <svg className="world-map-art" viewBox={`0 0 ${width} ${height}`} aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="world-sea" x2=".78" y2="1" gradientUnits="objectBoundingBox">
        <stop stopColor={continent ? '#818db8' : '#215a9a'} /><stop offset=".49" stopColor={continent ? '#98bac9' : '#218fb5'} /><stop offset="1" stopColor={continent ? '#696da4' : '#237eaa'} />
      </linearGradient>
      <radialGradient id="world-light" cx=".2" cy=".07" r=".84"><stop stopColor="#aafcf0" stopOpacity=".52" /><stop offset="1" stopColor="#7af5e5" stopOpacity="0" /></radialGradient>
      <linearGradient id="world-land" x2=".8" y2="1"><stop stopColor="#d4c9a0" /><stop offset=".52" stopColor="#a1c293" /><stop offset="1" stopColor="#7d9bad" /></linearGradient>
      <linearGradient id="world-mist" x2="0" y2="1"><stop stopColor="#c5a7ee" stopOpacity=".64" /><stop offset="1" stopColor="#694891" stopOpacity=".88" /></linearGradient>
      <pattern id="world-waves" width="176" height="104" patternUnits="userSpaceOnUse">
        <path d="M10 26q9-5 18 0t18 0M23 35q9-5 18 0m74-24q7-3 14 0t14 0m-39 71q8-5 16 0t16 0m-59-40 8 0m-21 25q10-5 20 0" fill="none" stroke="#d6f9ef" strokeWidth="1.4" opacity=".41" strokeLinecap="round" />
        <path d="M88 10v10m-5-5h10m65 44v12m-6-6h12m-139 17v6m-3-3h6" stroke="#d5ffff" opacity=".73" fill="none" strokeLinecap="round" />
        <circle cx="51" cy="63" r="1.4" fill="#e5ffeb" opacity=".69" /><circle cx="138" cy="40" r="1.1" fill="#e5ffeb" opacity=".67" />
      </pattern>
      <pattern id="world-land-detail" width="116" height="79" patternUnits="userSpaceOnUse">
        <path d="m10 43 5-10 5 10m-11 5 6-11 6 11m58-23 9-13 9 13m-49 38 3-5 3 5m7-1 3-6 3 6" stroke="#4e716e" opacity=".3" fill="none" strokeWidth="1.4" strokeLinecap="round" />
        <circle cx="44" cy="24" r="1.5" fill="#f5f0ca" /><circle cx="102" cy="53" r="1.2" fill="#f5f0ca" />
      </pattern>
    </defs>

    <rect width={width} height={height} fill="url(#world-sea)" />
    <rect width={width} height={height} fill="url(#world-light)" />
    <rect width={width} height={height} fill="url(#world-waves)" opacity={continent ? .62 : 1} />
    {continent && <Mainland portrait={portrait} width={width} height={height} />}
    {clouds.map(([x,y,size]) => <Cloud key={y} x={x*width} y={y*height} size={size} opacity={continent ? .65 : .55} />)}

    {routes.map(({ from, to, path }) => {
      const traveled = open.has(from) && open.has(to);
      return <g key={to} data-route={`${from}-${to}`} data-traveled={traveled}>
        <path d={path} fill="none" stroke={continent ? '#5d6482' : '#326484'} strokeWidth={traveled ? 8 : 5} opacity={traveled ? .33 : .23} />
        <path d={path} fill="none" stroke={traveled ? '#fff4b2' : continent ? '#694d88' : '#cab3eb'}
          opacity={traveled ? 1 : .85} strokeWidth={traveled ? 4.6 : 3.4} strokeDasharray={continent ? '3 10' : '1 10'} strokeLinecap="round" />
      </g>;
    })}
    {!continent && <Ship x={width * (portrait ? .52 : .58)} y={height * (portrait ? .27 : .34)} />}
    <Compass x={width * compassX} y={height * compassY} size={portrait ? .55 : .88} />
    {nodes.map(({ dan, x, y }) => <WorldMapLandmark key={dan} dan={dan} x={x} y={y} locked={!open.has(dan)} />)}
    {temple && <>
      <path d={`M${nodes.at(-1)!.x} ${nodes.at(-1)!.y} Q${temple.x - 55} ${temple.y - 38} ${temple.x} ${temple.y}`}
        fill="none" stroke={templeOpen ? '#fff4ad' : '#64487c'} strokeWidth="5" strokeDasharray="3 10" strokeLinecap="round" />
      <g transform={`translate(${temple.x} ${temple.y - 15})`}>
        <circle r="40" fill={templeOpen ? '#fff2a0' : '#e1bd83'} opacity=".72" />
        {templeOpen && <g fill="none" strokeWidth="3">
          <path d="M-42 6a42 42 0 0 1 84 0" stroke="#ffc3cb" />
          <path d="M-38 6a38 38 0 0 1 76 0" stroke="#fff8a8" />
          <path d="M-34 6a34 34 0 0 1 68 0" stroke="#b0f4fa" />
        </g>}
        <path d="M-41 26h82v7h-82zM-34 18h68v8h-68zM-27-2h54v20h-54zM-37-2 0-30 37-2z" fill="#ffce60" stroke="#634372" strokeWidth="3" strokeLinejoin="round" />
        <path d="M-5 18V3h10v15" fill={templeOpen ? '#fff8b2' : '#664a73'} stroke="#634372" strokeWidth="2" />
        <path d="m-10-31-2-13 6 5 6-7 6 7 6-5-2 13z" fill="#fff18b" stroke="#634372" strokeWidth="2" />
        {!templeOpen && <Cloud x={0} y={17} size={.42} opacity={.63} />}
      </g>
    </>}
    <path d={`M10 23V10h14m${width-48} 0h14v13M10 ${height-23}v13h14m${width-48} 0h14v-13`}
      fill="none" stroke="#ffeabb" strokeWidth="2" strokeLinecap="round" opacity=".76" />
  </svg>;
}
