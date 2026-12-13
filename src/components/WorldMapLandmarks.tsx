import type { ReactNode } from 'react';

export function Pine({ x, y, size = 1, color = '#278161' }: { x: number; y: number; size?: number; color?: string }) {
  return <g transform={`translate(${x} ${y}) scale(${size})`}>
    <path d="M-3 0v-11h6V0" fill="#745344" />
    <path d="M0-45 11-27l-5-1 11 15-6-1 9 10Q0 4-20-4l9-10-6 1L-6-28l-5 1Z" fill={color} stroke="#205651" strokeWidth="1.6" strokeLinejoin="round" />
    <path d="M0-41-4-24l4-3-9 18 11-3" fill="none" stroke="#d2f9a5" opacity=".5" strokeWidth="2.4" />
  </g>;
}

export function Mountain({ x, y, size = 1, snow = false }: { x: number; y: number; size?: number; snow?: boolean }) {
  return <g transform={`translate(${x} ${y}) scale(${size})`} strokeLinejoin="round">
    <path d="M-36 0-10-44 3-58 13-48 39 0Q4 15-36 0Z" fill={snow ? '#93c5da' : '#8c839b'} stroke="#5c6386" strokeWidth="2" />
    <path d="M3-58 12-47 39 0 13 5 1-19 6-23Z" fill={snow ? '#579fbd' : '#655d7c'} />
    <path d="M-10-44 3-58l10 10 6 12-9-7-4 9-7-6-14 7Z" fill={snow ? '#f8ffff' : '#e8d9e8'} />
    <path d="M-21-9-11-24M17-15l11 12" stroke="#f4effb" strokeWidth="2" opacity=".53" />
  </g>;
}

function Volcano({ dragon = false }: { dragon?: boolean }) {
  return <g>
    <path d="M-66 1-41-26-23-57-13-64 13-62 24-52 40-21 63 2Q11 17-66 1Z" fill={dragon ? '#664179' : '#95506a'} stroke="#513454" strokeWidth="2.5" />
    <path d="m-22-55 14-5 15 5 12-5 11 31 20 23-30-10-14-25-9 17 7 30-21-5-5-23 4-21-19 18-15 6Z" fill="#fc6c54" />
    <path d="M-19-55q16 8 35-2M-9-51l-7 26 4 19M16-51l7 17 14 14" fill="none" stroke="#ffca63" strokeWidth="4" strokeLinecap="round" />
    {dragon
      ? <path d="M-8-62q-28-17 5-24 16-4 19-13l8 7 16-4-3 9 6 5-17 3-5 7-5-7q-19 5-14 15Z" fill="#debbf6" stroke="#744d99" strokeWidth="2" />
      : <g fill="#ffd9bc" opacity=".94"><path d="M-10-63q-14-6-7-15 4-6 12-4-4-14 12-14 13 1 13 10 17-1 15 10-4 10-23 9Z" /><path d="M-30-80l-4-8m7 3 2-7" stroke="#ffcf6d" strokeWidth="3" strokeLinecap="round" /></g>}
  </g>;
}

function Star({ x, y, r, fill = '#ffe47a' }: { x: number; y: number; r: number; fill?: string }) {
  return <path d="M0-12 3-4 12-4 5 2 8 11 0 6-8 11-5 2-12-4-3-4Z" transform={`translate(${x} ${y}) scale(${r})`} fill={fill} stroke="#976041" strokeWidth="1.3" strokeLinejoin="round" />;
}

const SHORE: Record<number, string> = {
  1: 'M-79-5Q-85-27-62-35-47-52-15-47 15-56 43-34 69-35 82-11 84 8 56 20 33 36-21 30-47 33-68 15-79-5Z',
  10: 'M-82 3Q-77-14-57-23-58-36-22-37 8-56 42-29 60-32 80-10L86 9 58 26 19 31-18 27-59 23Z',
  5: 'M-83 7Q-75-12-50-17-39-34-10-36 14-51 40-30 57-24 57-8L84 0 58 16 39 15Q13 38-19 29L-44 18Z',
  2: 'M-85-8Q-88-34-51-36-29-38-10-22L12-18Q42-38 69-23 99-7 75 15 54 32 24 24L2 13-32 17Q-70 29-85-8Z',
  3: 'M-80 13Q-91-1-70-19-69-38-32-33-8-51 22-39 45-45 56-24 86-20 82 6 80 26 41 29 20 35-5 26-43 40-80 13Z',
  4: 'M-84 0Q-78-22-61-29-35-52-6-37 18-47 54-27 83-22 84 0 78 21 56 25 25 42-16 26-48 37-84 0Z',
  6: 'M-82 9-76-15-58-19-43-37-10-41 20-32 50-38 67-23 85-17 82 10 58 26 7 33-35 27-64 30Z',
  7: 'M-82 0Q-94-22-61-34-35-33-28-43-10-53 9-41 35-54 48-32 78-37 83-13 100 7 74 22 57 38 29 28 5 42-16 30-48 41-62 22Z',
  8: 'M-86 7Q-82-22-52-23-34-47-4-31 27-46 49-23 82-22 86 2 79 23 45 26 21 43-9 28-49 40-86 7Z',
  9: 'M-82 4-72-17-48-31-44-43-12-45 10-38 33-43 58-32 65-15 83-5 76 17 44 29 20 26-13 33-58 25Z',
};

const ISLAND_FILL: Record<number, string> = { 1: '#8dce76', 10: '#d79485', 5: '#c9d985', 2: '#ffe5a0', 3: '#7abf7e', 4: '#94cf81', 6: '#caa9ac', 7: '#b9d991', 8: '#7edbca', 9: '#a0b886' };

const landmarks: Record<number, ReactNode> = {
  1: <>
    <path d="M-73-3q32-9 57-35 27-5 62 29l26 12q-70 22-145-6Z" fill="#5cab69" />
    <path d="M-69 5q30 4 46-3 42-17 62 8" fill="none" stroke="#e6da9d" strokeWidth="5" strokeLinecap="round" />
    <Pine x={-8} y={-15} size={1.63} /><Pine x={35} y={-9} size={.55} color="#549b66" />
    <path d="M-47-9l3-8 4 6m86 3 3-8 5 6" fill="none" stroke="#e8f49e" strokeWidth="2" />
  </>,
  10: <Volcano />,
  5: <>
    <path d="M-63 9q28-31 50-36l43 1 26 27-3 8-13-2q-17 20-32 15Z" fill="#6eaa78" />
    <path d="M-3-24 21-51 45-17 44-7 9-10Z" fill="#c7ae79" stroke="#8e7461" strokeWidth="2" />
    <path d="m21-51 4 38 20-4Z" fill="#e8d78e" />
    {[[0,-63,.85],[22,-79,1.18],[45,-62,.85],[-20,-45,.58],[64,-45,.58]].map(([x,y,r]) => <Star key={x} x={x} y={y} r={r} />)}
  </>,
  2: <>
    <path d="M-85-7q29 0 50-11 23 1 28 14-31 5-45 14-19-1-33-17Zm104 20q18-20 51-21l9 9q-17 19-46 18Z" fill="#f3c783" />
    <path d="M-10-9q13-6 30 1-23 9-13 25L-17 13Q-24 0-10-9Z" fill="#9eeede" />
    <g stroke="#97664d" strokeWidth="4" fill="none"><path d="M-50 0q3-21-10-38M49 9q-5-26 9-36" /></g>
    <g fill="#5cb76d" stroke="#327a64" strokeWidth="1.5"><path d="M-60-37q-21 0-22 13l19-8-1 11q9-7 8-14l14 4q0-12-18-6Z" /><path d="M58-27q-18-9-25 5l17-2-5 9q10-2 12-9l13 10q3-13-12-13Z" /></g>
  </>,
  3: <>
    <path d="M-69 4Q-32-25-7-15T69 1Q47 23 4 17Z" fill="#418d62" />
    <Pine x={-49} y={-1} size={.94} /><Pine x={-21} y={-13} size={1.32} color="#397b5f" />
    <Pine x={15} y={-3} size={1.38} color="#3c9b69" /><Pine x={45} y={0} size={1.04} />
    <path d="M-42 10q16-11 24-4 11 6 7 14" stroke="#dcd79e" strokeWidth="4" fill="none" />
  </>,
  4: <>
    <path d="M-64-6q15-31 45-24 13 13 30 4 31-9 47 8 13 26-19 36-16 5-33-6t-32-2Q-59 17-64-6Z" fill="#a0e8da" stroke="#5faeac" strokeWidth="2" />
    <path d="M-55-6q15-21 32-15 21 13 43 1 23-6 31 6 5 14-16 21-15 4-27-5t-36-1q-20 8-27-5Z" fill="#54b9ce" />
    <path d="M-35-10h16m29 9h19m1-13h11" fill="none" stroke="#d2fff2" strokeWidth="2" strokeLinecap="round" />
    <Pine x={-60} y={-12} size={.75} /><Pine x={54} y={-17} size={.72} />
    <path d="M-8-9q10 4 12-4l-5 1-4-3Z" fill="#fff5da" />
  </>,
  6: <>
    <path d="M-66 6-45-43-16-66 27-59 55-36 70 6 42 13 6 9-23 18Z" fill="#907b8e" stroke="#61526d" strokeWidth="2.5" />
    <path d="m-29 7-5-23 12-22 27-7 25 13 11 19-7 22Z" fill="#372c58" stroke="#c2a6ae" strokeWidth="6" />
    <path d="m-45-43 23 5 6-28m43 7-22 14m25 13 25-4m-89 20-20 5" fill="none" stroke="#6b5b76" strokeWidth="2" />
    <path d="M-9 3-14-12l7-10 8 9-5 16Zm29 5-5-17 7-8 6 13Z" fill="#fbc8fa" stroke="#b374d2" strokeWidth="2" />
  </>,
  7: <>
    <path d="M-57 2q11-29 51-29 22-1 50 23M-65 9Q-15-5 65 13" stroke="#e5f0a3" strokeWidth="7" strokeLinecap="round" fill="none" />
    <path d="M-39-16q35-63 75 0" stroke="#b570ab" strokeWidth="7" opacity=".7" fill="none" />
    <path d="M-34-19q32-50 65 0" stroke="#ffdb81" strokeWidth="4" fill="none" />
    {[-52,-36,-20,0,17,34,51].map((x, i) => <g key={x} transform={`translate(${x} ${i % 2 ? -4 : -14})`}><path d="M0 0v13m0-3 6-3" stroke="#528052" strokeWidth="2" /><path d="M0-4q-7-8-9 0-8 7 2 9Q0 14 5 5 16 3 8-4 5-11 0-4Z" fill={['#ec8496','#f8a978','#fbe675','#e9a8ef','#72b9eb','#fff5d1','#ff92b4'][i]} stroke="#aa7799" strokeWidth="1" /><circle r="2.6" fill="#fff6be" /></g>)}
  </>,
  8: <>
    <path d="M-65 2q21-27 62-21 34-5 60 14 15 26-42 20-68 18-80-13Z" fill="#399fb9" />
    {[0,1,2,3].map((i) => <g key={i} fill="none" strokeLinecap="round">
      <path d={`M${-28+i*8} 8q${-40+i*5}-19 ${-20+i*5}-36m${44-i*7} 35q${45-i*5}-21 ${29-i*6}-35`} stroke="#ba6fbc" strokeWidth="6" />
      <path d={`M${-32+i*19} 16h7`} stroke="#c6fff5" strokeWidth="2" />
    </g>)}
    <path d="M-15-20q-5-28 17-28 24 1 17 27l-5 12h-20Z" fill="#d99acc" stroke="#995695" strokeWidth="2" />
    <path d="M-5-31v2m13-2v2" stroke="#522c6f" strokeWidth="3" strokeLinecap="round" />
  </>,
  9: <>
    <Mountain x={-46} y={-4} size={.82} /><Mountain x={38} y={-6} size={.98} /><Mountain x={-12} y={6} size={1.19} />
    <path d="M-1 16q43-10 16-18T24-17" fill="none" stroke="#e9c08c" strokeWidth="6" />
    <path d="M23-12v-21m14 23v-23m-19-1q11 4 24 0m-21 8h18" stroke="#b65154" strokeWidth="3.5" strokeLinecap="round" />
  </>,
  11: <>
    <path d="M-74 0q29-36 75-29 34-9 69 23Q56 23 3 20-47 26-74 0Z" fill="#bb7974" stroke="#92576f" strokeWidth="3" />
    <path d="M-47 9Q8-26 58 2" stroke="#f1a164" strokeWidth="8" fill="none" />
    {[[-31, -4, .7], [1, 1, 1.16], [32, -4, .8]].map(([x,y,s]) => <g key={x} transform={`translate(${x} ${y}) scale(${s})`}><path d="M-12 2q-14-19 4-35 12-11 8-26 26 25 16 36 8 17-4 25Z" fill="#ff8059" stroke="#b55461" strokeWidth="2" /><path d="M-7 2q-8-12 3-23 8-9 8-16 12 17 5 23 5 8 1 16Z" fill="#fff086" /></g>)}
  </>,
  12: <>
    <Mountain x={-47} y={2} size={.66} /><Mountain x={54} y={9} size={.6} />
    <path d="M-34 11h68L21-5v-42h-42v42Z" fill="#b6a7d6" stroke="#5d4b87" strokeWidth="2.5" />
    <path d="M-29-45 0-82 27-44Z" fill="#655592" stroke="#4c447b" strokeWidth="2.5" />
    <path d="M0-82v-8M-20-7h40M-23-45h46" stroke="#e6cb9f" strokeWidth="3" strokeLinecap="round" />
    <circle cy="-34" r="12.5" fill="#fff0bd" stroke="#6d5986" strokeWidth="2.7" />
    <path d="M0-42v8l6 3M-6 6v-12q6-11 12 0V6" stroke="#67537d" strokeWidth="2.7" strokeLinecap="round" fill="none" />
  </>,
  15: <>
    <path d="M-71 4 0-29 67 2 47 15-48 16Z" fill="#b1a5c9" stroke="#8673a7" strokeWidth="2.5" />
    <path d="M-29-2h60m-53-6h46m-39-6h32" stroke="#f4dfb2" strokeWidth="4" strokeLinecap="round" />
    <path d="M6-75q-20 23 17 35-22 11-38-6-13-19 9-30Z" fill="#ffeda3" stroke="#b595a1" strokeWidth="2" />
    <path d="M-11-19v-26m23 25v-26m-31 0q17 4 39-1m-34 9h30" stroke="#9082a9" strokeWidth="4" strokeLinecap="round" />
    <Star x={-36} y={-49} r={.4} /><Star x={40} y={-66} r={.46} />
  </>,
  13: <>
    <path d="M-75 4q-3-25 75-24 62-6 76 19-20 25-76 21Q-57 22-75 4Z" fill="#7cb67e" />
    {[-52,-32,-12,12,33,51].map((x,i) => <g key={x} transform={`translate(${x} 4) rotate(${(i-2)*3}) scale(${i % 3 === 0 ? .77 : 1})`}><path d="M0 0v-70" stroke="#417b58" strokeWidth="7" strokeLinecap="round" /><path d="M1-4v-64" stroke="#aad888" strokeWidth="2" /><path d="M-4-12h8m-8-15h8m-8-16h8m-8-15h8" stroke="#528b62" strokeWidth="2" /><path d="M0-32q-19-3-21-15 19 3 21 15Zm0-14q10-14 24-12-7 13-24 12Z" fill="#78b476" stroke="#4f8f63" strokeWidth="1.2" /></g>)}
  </>,
  14: <>
    <path d="M-71 0q18-28 52-27t71 5Q76-10 66 3 51 19 24 15-40 26-71 0Z" fill="#79d4cf" stroke="#9ef0dd" strokeWidth="4" />
    <path d="M-41 1q35-48 78-26 21 11-9 29-47 18-69-3Z" fill="#df94b7" stroke="#ac729d" strokeWidth="2.5" />
    <path d="M-39 1Q-31-30-8-30q7-11 21-7 13-4 20 7 13 1 14 13Q32-7 12-5T-39 1Z" fill="#f4b7ca" stroke="#ac729d" strokeWidth="2" />
    <path d="M-36 0-9-27m-25 27L12-33M-33 0l63-26" fill="none" stroke="#cf8da9" strokeWidth="2" />
    <circle cx="9" cy="-9" r="13" fill="#fff4df" stroke="#ddb5c3" strokeWidth="2" /><circle cx="5" cy="-13" r="3" fill="white" />
  </>,
  16: <>
    <Pine x={-61} y={-4} size={.67} /><Pine x={63} y={-6} size={.72} />
    {[[-37,5,.7,'#ed9ec8'],[0,0,1.2,'#ba76c7'],[35,10,.86,'#f9a17f']].map(([x,y,s,c]) => <g key={x} transform={`translate(${x} ${y}) scale(${s})`}><path d="M-8-2l2-38H7L9-2Q1 5-8-2Z" fill="#ffe5bd" stroke="#aa7f86" strokeWidth="2" /><path d="M-28-33q9-27 28-22 21-1 28 22-29 13-56 0Z" fill={String(c)} stroke="#805984" strokeWidth="2" /><path d="M-16-38l4-3m14-7 5 2m11 7 3 1" stroke="#fff5d5" strokeWidth="5" strokeLinecap="round" /></g>)}
  </>,
  18: <Volcano dragon />,
  17: <>
    <Mountain x={-52} y={-6} size={.85} snow /><Mountain x={26} y={-14} size={.95} snow /><Mountain x={57} y={-3} size={.65} snow />
    <path d="M-70 5-47-13-14-7 13-16 60-8 74 4 38 19-14 24Z" fill="#92dded" stroke="#e1ffff" strokeWidth="3" />
    <path d="M-46-8-26 6-39 13m26-17 12 13 18 2 11 8M39-7 26 2l22 4 13 5" stroke="#d8f7ff" strokeWidth="2" fill="none" />
    <path d="M-21 4-29-9l9-27 11 22-3 16Z" fill="#c8fbff" stroke="#5daccd" strokeWidth="2" />
  </>,
  19: <>
    <Mountain x={-52} y={3} size={.74} snow /><Mountain x={51} y={6} size={.84} snow />
    <path d="M-45 4-16-57 2-82l12 8 38 78Z" fill="#514d83" stroke="#4a496f" strokeWidth="2.3" />
    <path d="m2-82 12 8 14 28-20-13-12 8-11-9Z" fill="#d3cff4" />
    <path d="m8-59 2 17 14 7-5 14L39 0" fill="none" stroke="#9f9acc" strokeWidth="5" />
    <Star x={1} y={-86} r={.9} /><Star x={-33} y={-62} r={.42} /><Star x={35} y={-70} r={.46} />
  </>,
};

export function WorldMapLandmark({ dan, x, y, locked }: { dan: number; x: number; y: number; locked: boolean }) {
  const shore = SHORE[dan];
  return <g transform={`translate(${x} ${y - 4})`}>
    {shore ? <>
      <path d={shore} fill="#93f0e3" stroke="#77decf" strokeWidth="19" opacity=".56" transform="translate(0 4)" />
      <path d={shore} fill="#498f95" stroke="#397b8d" strokeWidth="3" transform="translate(0 6)" />
      <path d={shore} fill="#f8dc98" stroke="#3c8a8f" strokeWidth="2.2" />
      <path d={shore} fill={ISLAND_FILL[dan]} transform="translate(0 -1) scale(.9 .84)" />
    </> : <ellipse cy="1" rx="77" ry="20" fill="#23455d" opacity=".16" />}
    <g transform="translate(0 2) scale(.92)">{landmarks[dan]}</g>
    {locked && <g transform="translate(0 -12)" className="world-map-mist">
      <path d="M-94 4q-10-14 9-21-1-16 21-16 9-22 33-13 7-17 34-15 22-1 30 14 24-8 38 10 24-1 23 18 16 8 10 22-20 18-120 15-56 1-78-14Z" fill="url(#world-mist)" stroke="#bba5de" strokeWidth="1.5" />
      <path d="M-92-4q30-11 57-1T15-7 65-4m-108-29q24-12 48-4t46 1" fill="none" stroke="#f0d9ff" strokeWidth="3" strokeLinecap="round" opacity=".52" />
      <path d="M-69-25v10m-5-5h10m137 9v8m-4-4h8" stroke="#fff0ff" strokeWidth="2" strokeLinecap="round" opacity=".8" />
    </g>}
  </g>;
}
