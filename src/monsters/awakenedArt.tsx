import type { ReactNode } from 'react';

const a = 'var(--a)';
const b = 'var(--b)';
const c = 'var(--c)';
const d = 'var(--d)';
const o = 'var(--o)';

function portrait(art: ReactNode, y: number) {
  return (
    <g stroke={o} strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">
      {art}
      <g stroke="none" fill={o}>
        <ellipse cx="78" cy={y} rx="6" ry="8" />
        <ellipse cx="122" cy={y} rx="6" ry="8" />
        <circle cx="80" cy={y - 3} r="2" fill="#fff" />
        <circle cx="124" cy={y - 3} r="2" fill="#fff" />
      </g>
      <path d={`M93 ${y + 14}q7 6 14 0`} fill="none" strokeWidth="2.5" />
    </g>
  );
}

export const AWAKENED_ART: Readonly<Record<string, () => ReactNode>> = {
  homuraga: () => portrait(<>
    <path fill={d} d="M57 147Q18 150 19 90Q31 104 37 101Q18 76 24 48Q41 78 61 80L81 123M139 141Q169 126 175 81Q155 102 153 90Q181 59 167 36Q160 69 130 84L113 126" />
    <path fill={a} d="M47 133Q31 144 39 155L59 157 51 175Q55 187 77 180L87 168H113L126 182Q150 186 152 173L143 156Q162 156 163 145Q164 134 149 128L143 99 149 60 125 69 107 30 91 61 61 47 62 75Q47 94 47 133Z" />
    <path fill={c} d="M107 39L119 70 100 77 83 65Z M59 110L46 120 64 127 66 109ZM136 106l18 13-15 10Z" />
    <path fill={b} d="M67 91Q100 68 134 92Q137 114 111 118Q128 130 128 155Q102 173 73 155Q72 129 90 117Q65 113 67 91Z" />
  </>, 83),
  shizurain: () => portrait(<>
    <path fill={c} d="M135 158Q167 149 172 118Q152 125 149 111Q163 97 185 96Q194 126 180 147Q165 170 140 176Z" />
    <path fill={a} d="M56 117Q38 129 30 150Q41 163 58 154Q50 181 78 183L101 170 127 181Q145 175 144 156Q164 157 166 144Q161 130 145 125L145 92Q133 57 103 49Q89 22 59 20Q70 39 67 55Q38 68 50 94Z" />
    <path fill={d} d="M52 75Q33 68 22 76Q32 99 50 107L65 93Z M144 67Q162 64 175 73Q173 92 147 107L133 91Z" />
    <path fill={b} d="M65 88Q97 67 136 87Q143 108 112 122Q133 135 123 154Q106 169 77 156Q71 137 88 120Q61 112 65 88Z" />
    <path fill={c} d="M100 49Q116 59 116 73L99 79 87 71Z M64 151l10 8-13 8Z M139 150l-10 9 12 8Z" />
  </>, 86),
  morihana: () => portrait(<>
    <path fill={c} d="M66 124Q46 78 16 91Q17 127 47 147Q27 145 11 158Q22 184 65 169L102 155Q144 179 183 157Q181 140 154 140Q177 125 187 90Q157 77 141 105Z" />
    <path fill={a} d="M57 127Q32 135 37 151Q41 162 60 159L51 174Q52 186 78 183L94 170H110L126 184Q149 187 152 176L146 158Q171 157 164 142Q160 131 143 124Q153 100 140 76Q117 51 91 59Q58 59 52 91Q46 109 57 127Z" />
    <path fill={d} d="M100 62Q74 74 57 54Q49 39 62 31Q74 24 89 39Q83 12 101 12Q119 11 114 39Q135 21 147 35Q156 53 129 64Z" />
    <circle cx="102" cy="51" r="12" fill={b} />
    <path fill={b} d="M67 91Q97 79 133 91Q142 108 112 124Q129 132 126 155Q99 171 74 155Q74 137 90 124Q56 113 67 91Z" />
    <path fill={c} d="M61 122Q46 113 42 121Q44 136 67 140Z M138 121Q149 111 158 118Q156 135 135 140Z" />
  </>, 92),
};
