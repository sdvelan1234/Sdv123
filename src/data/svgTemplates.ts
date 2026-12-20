export interface SvgTemplate {
  id: string;
  titleTa: string;
  titleEn: string;
  width: number;
  height: number;
  svg: string;
}

export const SVG_STARTER_TEMPLATES: SvgTemplate[] = [
  {
    id: 'pongal-poster',
    titleTa: 'பொங்கல் வாழ்த்து அட்டை',
    titleEn: 'Pongal Greeting Card',
    width: 960,
    height: 540,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 540" width="960" height="540">
  <defs>
    <linearGradient id="skyGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#fff7ed"/>
      <stop offset="100%" stop-color="#fed7aa"/>
    </linearGradient>
    <linearGradient id="sunGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#f59e0b"/>
      <stop offset="100%" stop-color="#ea580c"/>
    </linearGradient>
  </defs>
  <g id="layer-bg" data-label="பின்னணி (Background)">
    <rect width="960" height="540" rx="24" fill="url(#skyGrad)"/>
  </g>
  <g id="layer-sun" data-label="சூரியன் & கதிர்கள் (Sun)">
    <circle cx="480" cy="210" r="118" fill="#fdba74" opacity="0.45"/>
    <circle cx="480" cy="210" r="82" fill="url(#sunGrad)"/>
  </g>
  <g id="layer-hills" data-label="வயல்வெளி (Fields)">
    <path d="M0 390 Q240 315 480 370 T960 355 L960 540 L0 540 Z" fill="#15803d"/>
    <path d="M0 430 Q300 370 600 420 T960 400 L960 540 L0 540 Z" fill="#166534"/>
  </g>
  <g id="layer-pot" data-label="பொங்கல் பானை (Pot)">
    <ellipse cx="480" cy="365" rx="74" ry="52" fill="#9a3412"/>
    <rect x="444" y="302" width="72" height="24" rx="10" fill="#7c2d12"/>
    <ellipse cx="480" cy="306" rx="44" ry="12" fill="#f8fafc"/>
    <circle cx="460" cy="300" r="10" fill="#ffffff"/>
    <circle cx="480" cy="296" r="12" fill="#ffffff"/>
    <circle cx="502" cy="301" r="9" fill="#ffffff"/>
  </g>
  <g id="layer-headline" data-label="தலைப்பு உரை (Headline)">
    <text x="480" y="96" text-anchor="middle" font-family="Plus Jakarta Sans, Noto Sans Tamil, sans-serif" font-size="48" font-weight="800" fill="#7c2d12">இனிய பொங்கல் நல்வாழ்த்துகள்</text>
  </g>
  <g id="layer-subtitle" data-label="துணை உரை (Subtitle)">
    <text x="480" y="482" text-anchor="middle" font-family="Plus Jakarta Sans, Noto Sans Tamil, sans-serif" font-size="24" font-weight="600" fill="#fef3c7">தை பிறந்தால் வழி பிறக்கும் • Harvest Festival of Tamil Nadu</text>
  </g>
</svg>`,
  },
  {
    id: 'water-cycle',
    titleTa: 'நீர் சுழற்சி வரைபடம்',
    titleEn: 'Water Cycle Diagram',
    width: 960,
    height: 540,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 540" width="960" height="540">
  <g id="layer-sky" data-label="வானம் (Sky Background)">
    <rect width="960" height="540" rx="20" fill="#f0f9ff"/>
    <rect x="0" y="380" width="960" height="160" fill="#0284c7"/>
  </g>
  <g id="layer-sun-cloud" data-label="சூரியன் & மேகம் (Sun & Cloud)">
    <circle cx="145" cy="115" r="52" fill="#f59e0b"/>
    <g fill="#cbd5e1">
      <circle cx="620" cy="128" r="38"/>
      <circle cx="668" cy="115" r="46"/>
      <circle cx="718" cy="130" r="36"/>
      <rect x="615" y="130" width="106" height="36" rx="18"/>
    </g>
    <g fill="#e2e8f0">
      <circle cx="290" cy="118" r="32"/>
      <circle cx="332" cy="108" r="38"/>
      <circle cx="372" cy="120" r="30"/>
      <rect x="288" y="120" width="84" height="30" rx="15"/>
    </g>
  </g>
  <g id="layer-mountain" data-label="மலை & நிலம் (Mountain)">
    <polygon points="560,380 760,195 960,380" fill="#475569"/>
    <polygon points="710,242 760,195 810,242 780,256 760,240 738,256" fill="#f8fafc"/>
  </g>
  <g id="layer-arrows" data-label="சுழற்சி அம்புகள் (Cycle Flow)">
    <path d="M220 350 C220 260, 260 215, 295 180" stroke="#0ea5e9" stroke-width="5" stroke-dasharray="10 8" fill="none"/>
    <path d="M415 118 L555 118" stroke="#64748b" stroke-width="5" fill="none"/>
    <polygon points="555,108 575,118 555,128" fill="#64748b"/>
    <path d="M675 185 L660 235 M705 185 L690 235 M645 185 L630 235" stroke="#2563eb" stroke-width="4" stroke-linecap="round"/>
  </g>
  <g id="layer-labels" data-label="தமிழ் பெயர்கள் (Labels)">
    <text x="480" y="54" text-anchor="middle" font-family="Plus Jakarta Sans, Noto Sans Tamil, sans-serif" font-size="30" font-weight="800" fill="#0f172a">நீர் சுழற்சி (The Water Cycle)</text>
    <text x="200" y="295" text-anchor="middle" font-family="Plus Jakarta Sans, Noto Sans Tamil, sans-serif" font-size="18" font-weight="700" fill="#0369a1">ஆவியாதல் (Evaporation)</text>
    <text x="480" y="96" text-anchor="middle" font-family="Plus Jakarta Sans, Noto Sans Tamil, sans-serif" font-size="18" font-weight="700" fill="#334155">குளிர்தல் (Condensation)</text>
    <text x="675" y="275" text-anchor="middle" font-family="Plus Jakarta Sans, Noto Sans Tamil, sans-serif" font-size="18" font-weight="700" fill="#1d4ed8">மழைபொழிவு (Precipitation)</text>
    <text x="280" y="468" text-anchor="middle" font-family="Plus Jakarta Sans, Noto Sans Tamil, sans-serif" font-size="22" font-weight="700" fill="#ffffff">கடல் & நீர்நிலைகள் (Collection)</text>
  </g>
</svg>`,
  },
  {
    id: 'process-infographic',
    titleTa: '3-படி செயல்முறை அட்டை',
    titleEn: '3-Step Process Card',
    width: 960,
    height: 540,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 540" width="960" height="540">
  <g id="layer-backdrop" data-label="பின்னணி (Backdrop)">
    <rect width="960" height="540" rx="22" fill="#0f172a"/>
    <circle cx="880" cy="70" r="140" fill="#1d4ed8" opacity="0.22"/>
    <circle cx="80" cy="480" r="130" fill="#0d9488" opacity="0.22"/>
  </g>
  <g id="layer-header" data-label="தலைப்பு (Title)">
    <text x="480" y="88" text-anchor="middle" font-family="Plus Jakarta Sans, Noto Sans Tamil, sans-serif" font-size="36" font-weight="800" fill="#f8fafc">திட்ட வெற்றியின் 3 படிகள்</text>
    <text x="480" y="122" text-anchor="middle" font-family="Plus Jakarta Sans, Noto Sans Tamil, sans-serif" font-size="18" font-weight="500" fill="#94a3b8">Plan · Build · Review</text>
  </g>
  <g id="layer-cards" data-label="அட்டைகள் (Cards)">
    <rect x="64" y="176" width="256" height="270" rx="18" fill="#1e293b" stroke="#334155" stroke-width="2"/>
    <rect x="352" y="176" width="256" height="270" rx="18" fill="#1e293b" stroke="#334155" stroke-width="2"/>
    <rect x="640" y="176" width="256" height="270" rx="18" fill="#1e293b" stroke="#334155" stroke-width="2"/>
  </g>
  <g id="layer-badges" data-label="எண் வட்டங்கள் (Step Badges)">
    <circle cx="192" cy="240" r="30" fill="#2563eb"/>
    <circle cx="480" cy="240" r="30" fill="#0d9488"/>
    <circle cx="768" cy="240" r="30" fill="#f59e0b"/>
  </g>
  <g id="layer-card-text" data-label="அட்டை உரை (Card Copy)">
    <text x="192" y="248" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="24" font-weight="800" fill="#ffffff">01</text>
    <text x="480" y="248" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="24" font-weight="800" fill="#ffffff">02</text>
    <text x="768" y="248" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="24" font-weight="800" fill="#0f172a">03</text>
    <text x="192" y="318" text-anchor="middle" font-family="Plus Jakarta Sans, Noto Sans Tamil, sans-serif" font-size="24" font-weight="700" fill="#f8fafc">திட்டமிடு</text>
    <text x="480" y="318" text-anchor="middle" font-family="Plus Jakarta Sans, Noto Sans Tamil, sans-serif" font-size="24" font-weight="700" fill="#f8fafc">உருவாக்கு</text>
    <text x="768" y="318" text-anchor="middle" font-family="Plus Jakarta Sans, Noto Sans Tamil, sans-serif" font-size="24" font-weight="700" fill="#f8fafc">சரிபார்</text>
    <text x="192" y="362" text-anchor="middle" font-family="Plus Jakarta Sans, Noto Sans Tamil, sans-serif" font-size="16" fill="#cbd5e1">தெளிவான இலக்கை அமைக்கவும்</text>
    <text x="480" y="362" text-anchor="middle" font-family="Plus Jakarta Sans, Noto Sans Tamil, sans-serif" font-size="16" fill="#cbd5e1">சிறிய படிகளில் செயல்படுத்தவும்</text>
    <text x="768" y="362" text-anchor="middle" font-family="Plus Jakarta Sans, Noto Sans Tamil, sans-serif" font-size="16" fill="#cbd5e1">முடிவுகளை அளவிட்டு மேம்படுத்துக</text>
  </g>
</svg>`,
  },
];
