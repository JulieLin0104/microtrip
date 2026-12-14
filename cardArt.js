/**
 * 卡片視覺插畫生成器 (Zero-Dependency Crisp SVG Art)
 * 根據景點類型與色調產生高解析漸層背景與地標剪影
 */

const PALETTES = {
  palace: ['#1e3a8a', '#0f766e', '#fde68a'],
  food: ['#9a3412', '#ea580c', '#fed7aa'],
  cafe: ['#78350f', '#d97706', '#fef3c7'],
  market: ['#7c2d12', '#dc2626', '#fecaca'],
  stay: ['#1e293b', '#0284c7', '#bae6fd'],
  transit: ['#0f172a', '#0ea5a4', '#99f6e4'],
  festival: ['#581c87', '#db2777', '#fbcfe8'],
  nature: ['#064e3b', '#10b981', '#d1fae5'],
  tower: ['#312e81', '#4f46e5', '#c7d2fe'],
  museum: ['#334155', '#64748b', '#e2e8f0'],
};

const MOTIFS = {
  palace: `<path d="M40 130 L100 95 L220 95 L280 130 Z" fill="rgba(255,255,255,0.16)"/>
           <path d="M70 130 V105 H250 V130" fill="rgba(255,255,255,0.22)"/>
           <path d="M20 95 Q160 58 300 95" stroke="rgba(255,255,255,0.35)" stroke-width="4" fill="none"/>`,
  food: `<circle cx="245" cy="95" r="46" fill="rgba(255,255,255,0.15)"/>
         <ellipse cx="245" cy="108" rx="34" ry="12" fill="rgba(255,255,255,0.25)"/>
         <path d="M232 62 Q226 48 234 36 M248 60 Q242 44 250 32 M262 64 Q256 50 264 38" stroke="rgba(255,255,255,0.4)" stroke-width="3" fill="none" stroke-linecap="round"/>`,
  cafe: `<rect x="215" y="72" width="52" height="44" rx="10" fill="rgba(255,255,255,0.2)"/>
         <path d="M267 82 H278 A10 10 0 0 1 278 102 H267" stroke="rgba(255,255,255,0.3)" stroke-width="4" fill="none"/>
         <circle cx="70" cy="48" r="24" fill="rgba(255,255,255,0.12)"/>`,
  market: `<path d="M30 85 H290 L275 112 H45 Z" fill="rgba(255,255,255,0.18)"/>
           <circle cx="95" cy="52" r="14" fill="rgba(255,255,255,0.24)"/>
           <circle cx="150" cy="46" r="14" fill="rgba(255,255,255,0.2)"/>
           <circle cx="205" cy="52" r="14" fill="rgba(255,255,255,0.24)"/>`,
  stay: `<rect x="190" y="45" width="84" height="90" rx="8" fill="rgba(255,255,255,0.18)"/>
         <rect x="206" y="62" width="16" height="16" rx="3" fill="rgba(255,255,255,0.35)"/>
         <rect x="236" y="62" width="16" height="16" rx="3" fill="rgba(255,255,255,0.35)"/>
         <rect x="206" y="88" width="16" height="16" rx="3" fill="rgba(255,255,255,0.35)"/>`,
  transit: `<path d="M10 116 L310 82" stroke="rgba(255,255,255,0.28)" stroke-width="5"/>
            <rect x="140" y="68" width="130" height="32" rx="14" fill="rgba(255,255,255,0.22)"/>
            <circle cx="170" cy="84" r="5" fill="rgba(255,255,255,0.5)"/>
            <circle cx="195" cy="84" r="5" fill="rgba(255,255,255,0.5)"/>`,
  festival: `<circle cx="90" cy="52" r="22" fill="rgba(255,255,255,0.22)"/>
             <circle cx="235" cy="64" r="32" fill="rgba(255,255,255,0.16)"/>
             <path d="M90 22 V82 M60 52 H120" stroke="rgba(255,255,255,0.38)" stroke-width="2"/>`,
  nature: `<path d="M0 140 Q85 75 170 118 T320 96 V156 H0 Z" fill="rgba(255,255,255,0.18)"/>
           <circle cx="250" cy="48" r="24" fill="rgba(255,255,255,0.24)"/>`,
  tower: `<path d="M155 24 L172 132 H138 Z" fill="rgba(255,255,255,0.24)"/>
          <rect x="132" y="66" width="46" height="12" rx="4" fill="rgba(255,255,255,0.3)"/>
          <circle cx="248" cy="48" r="20" fill="rgba(255,255,255,0.14)"/>`,
  museum: `<rect x="55" y="66" width="210" height="68" rx="6" fill="rgba(255,255,255,0.16)"/>
           <path d="M45 66 L160 32 L275 66 Z" fill="rgba(255,255,255,0.24)"/>`,
};

export function renderCardHeroSVG(theme = 'palace') {
  const [c1, c2, c3] = PALETTES[theme] || PALETTES.palace;
  const motif = MOTIFS[theme] || MOTIFS.palace;
  const uid = `g_${theme}_${Math.floor(Math.random() * 10000)}`;
  return `
    <svg class="card-hero-svg" viewBox="0 0 320 156" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="${uid}" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${c1}" />
          <stop offset="68%" stop-color="${c2}" />
          <stop offset="100%" stop-color="${c3}" stop-opacity="0.7" />
        </linearGradient>
      </defs>
      <rect width="320" height="156" fill="url(#${uid})" />
      <circle cx="280" cy="24" r="56" fill="rgba(255,255,255,0.08)" />
      ${motif}
    </svg>
  `;
}
