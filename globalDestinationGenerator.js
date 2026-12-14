import { SEOUL_DATA } from './destinations/seoul.js';
import { TOKYO_DATA } from './destinations/tokyo.js';
import { PARIS_DATA } from './destinations/paris.js';
import { BANGKOK_DATA } from './destinations/bangkok.js';
import { LONDON_DATA } from './destinations/london.js';
import { ROME_DATA } from './destinations/rome.js';
import { NEWYORK_DATA } from './destinations/newyork.js';
import { TAIPEI_DATA } from './destinations/taipei.js';
import { SYDNEY_DATA } from './destinations/sydney.js';
import { REYKJAVIK_DATA } from './destinations/reykjavik.js';
import { GeminiDestinationService } from '../services/geminiDestinationService.js';

export const GLOBAL_QUICK_RECOMMENDATIONS = [
  { query: '英國倫敦', label: '🇬🇧 英國倫敦' },
  { query: '法國巴黎', label: '🇫🇷 法國巴黎' },
  { query: '義大利羅馬', label: '🇮🇹 義大利羅馬' },
  { query: '美國紐約', label: '🇺🇸 美國紐約' },
  { query: '泰國曼谷', label: '🇹🇭 泰國曼谷' },
  { query: '日本東京', label: '🇯🇵 日本東京' },
  { query: '韓國首爾', label: '🇰🇷 韓國首爾' },
  { query: '台灣台北', label: '🇹🇼 台灣台北' },
  { query: '澳洲雪梨', label: '🇦🇺 澳洲雪梨' },
  { query: '冰島雷克雅維克', label: '🇮🇸 冰島雷克雅維克' },
];

const CURATED_MATCHERS = [
  { keys: ['首爾', 'seoul'], data: SEOUL_DATA, extra: { languageName: '韓文', mapProvidersLabel: 'Naver Map / KakaoMap + IG/部落格', searchQueries: ['경복궁 근처 현지인 맛집 (Naver Map)', '서울 축제 야간개장 후기 (Naver Blog)', '성수 북촌 카페 추천 (Instagram KR)'] } },
  { keys: ['東京', 'tokyo'], data: TOKYO_DATA, extra: { languageName: '日文', mapProvidersLabel: 'Tabelog / Google Maps + IG/部落格', searchQueries: ['浅草 築地 地元民 ランチ 食べログ (Tabelog)', '東京 季節イベント 見頃 (Google Maps JP)', '蔵前 渋谷 カフェ 口コミ (Instagram JP)'] } },
  { keys: ['巴黎', 'paris'], data: PARIS_DATA },
  { keys: ['曼谷', 'bangkok'], data: BANGKOK_DATA },
  { keys: ['倫敦', 'london'], data: LONDON_DATA },
  { keys: ['羅馬', 'rome', 'roma'], data: ROME_DATA },
  { keys: ['紐約', 'new york', 'nyc', 'newyork'], data: NEWYORK_DATA },
  { keys: ['台北', '臺北', 'taipei'], data: TAIPEI_DATA },
  { keys: ['雪梨', '悉尼', 'sydney'], data: SYDNEY_DATA },
  { keys: ['雷克雅維克', 'reykjavik', 'reykjavík'], data: REYKJAVIK_DATA },
];

export function isBuiltInCuratedQuery(query) {
  const lower = (query || '').trim().toLowerCase();
  return CURATED_MATCHERS.some((m) => m.keys.some((k) => lower.includes(k)));
}

const COUNTRY_PROFILES = [
  {
    keywords: ['韓國', '釜山', '濟州', '大邱', 'korea', 'busan'],
    countryCode: 'KR',
    country: '韓國',
    languageName: '韓文',
    mapProvidersLabel: 'Naver Map / KakaoMap + IG/部落格',
    currency: 'KRW',
    currencySymbol: '₩',
    exchangeRateToTWD: 0.024,
    sampleReviewRaw: '현지인들이 줄 서서 먹는 찐 로컬 맛집이에요. 분위기도 최고!',
    sampleReviewZh: '是當地人也願意排隊的真正道地老店，氛圍也非常棒！',
    orderLocal: '대표 메뉴 2인분 주세요.',
    orderRoman: 'Daepyo menyu i-inbun juseyo.',
    dietary: SEOUL_DATA.dietaryTranslations,
    localTerms: { oldTown: '구도심 거리', stay: '부티크 스테이', food: '로컬 맛집', cafe: '로스터리 카페', market: '전통시장', transit: '공항 리무진/철도' },
  },
  {
    keywords: ['日本', '大阪', '京都', '札幌', '沖繩', '福岡', 'japan', 'kyoto', 'osaka'],
    countryCode: 'JP',
    country: '日本',
    languageName: '日文',
    mapProvidersLabel: 'Tabelog / Google Maps + IG/部落格',
    currency: 'JPY',
    currencySymbol: '¥',
    exchangeRateToTWD: 0.21,
    sampleReviewRaw: '地元の人に愛される名店です。丁寧な仕事が感じられます。',
    sampleReviewZh: '深受當地人喜愛的口碑名店，能感受到職人的細膩用心。',
    orderLocal: 'おすすめメニューを1つお願いします。',
    orderRoman: 'Osusume menyū o hitotsu onegaishimasu.',
    dietary: TOKYO_DATA.dietaryTranslations,
    localTerms: { oldTown: '歴史保存地区・旧市街', stay: 'デザイナーズホテル', food: '老舗郷土料理', cafe: '自家焙煎珈琲', market: '朝市・商店街', transit: '空港特急・ICカード' },
  },
  {
    keywords: ['法國', '里昂', '尼斯', '馬賽', 'france', 'lyon', 'nice'],
    countryCode: 'FR',
    country: '法國',
    languageName: '法文',
    mapProvidersLabel: 'Google Maps / TripAdvisor / Le Fooding',
    currency: 'EUR',
    currencySymbol: '€',
    exchangeRateToTWD: 34.5,
    sampleReviewRaw: 'Une véritable pépite locale, fréquentée par les habitants du quartier.',
    sampleReviewZh: '真正的在地寶藏店家，連附近街區居民都經常光顧。',
    orderLocal: "Le plat du jour pour deux personnes, s'il vous plaît.",
    orderRoman: 'Luh plah dü zhoor poor duh per-son, sil voo pleh.',
    dietary: PARIS_DATA.dietaryTranslations,
    localTerms: { oldTown: 'Vieille Ville Historique', stay: 'Hôtel Boutique', food: 'Bistrot Authentique', cafe: 'Café Torréfacteur', market: 'Marché Local', transit: 'Navette Aéroport & Pass' },
  },
  {
    keywords: ['西班牙', '巴塞隆納', '馬德里', '塞維亞', 'spain', 'barcelona', 'madrid'],
    countryCode: 'ES',
    country: '西班牙',
    languageName: '西班牙文',
    mapProvidersLabel: 'Google Maps / TripAdvisor / IG',
    currency: 'EUR',
    currencySymbol: '€',
    exchangeRateToTWD: 34.5,
    sampleReviewRaw: 'Tapas auténticas con ambiente local increíble. Imprescindible reservar.',
    sampleReviewZh: '極具在地氛圍的道地 Tapas，強烈建議提前預約！',
    orderLocal: '¿Nos trae la especialidad de la casa, por favor?',
    orderRoman: 'Nos tra-e la es-pe-sya-lee-dad de la ka-sa?',
    dietary: {
      noBeef: { label: '不吃牛', local: 'Sin carne de res / ternera, por favor.', roman: 'Seen kar-ne de ter-ne-ra.' },
      noSpicy: { label: '不吃辣', local: 'Sin picante, por favor.', roman: 'Seen pee-kan-te.' },
      noRaw: { label: '不吃生食', local: 'Todo bien cocido, nada crudo.', roman: 'Na-da kroo-do.' },
      noSeafood: { label: '不吃海鮮', local: 'Soy alérgico a los mariscos.', roman: 'Al-er-hee-ko a ma-rees-kos.' },
    },
    localTerms: { oldTown: 'Casco Antiguo', stay: 'Casa Boutique', food: 'Taberna de Tapas', cafe: 'Cafetería de Especialidad', market: 'Mercado Tradicional', transit: 'Aerobús & Metro' },
  },
  {
    keywords: ['德國', '慕尼黑', '柏林', '法蘭克福', '奧地利', '維也納', '瑞士', '蘇黎世', '策馬特', 'germany', 'berlin', 'munich', 'vienna', 'zurich'],
    countryCode: 'DE',
    country: '德語區',
    languageName: '德文',
    mapProvidersLabel: 'Google Maps / TripAdvisor / 在地部落格',
    currency: 'EUR',
    currencySymbol: '€',
    exchangeRateToTWD: 34.5,
    sampleReviewRaw: 'Sehr gemütlich und traditionell, von Einheimischen sehr empfohlen.',
    sampleReviewZh: '非常溫馨且保有傳統風味，當地居民大力推薦。',
    orderLocal: 'Einmal die Spezialität des Hauses, bitte.',
    orderRoman: 'Ain-mal dee shpe-tsya-lee-tet des hau-zes, bit-te.',
    dietary: {
      noBeef: { label: '不吃牛', local: 'Ohne Rindfleisch, bitte.', roman: 'O-ne rind-flaish.' },
      noSpicy: { label: '不吃辣', local: 'Bitte nicht scharf.', roman: 'Bit-te nikht sharf.' },
      noRaw: { label: '不吃生食', local: 'Bitte alles gut durchgegart, nichts Rohes.', roman: 'Nikhts ro-es.' },
      noSeafood: { label: '不吃海鮮', local: 'Ich habe eine Meeresfrüchte-Allergie.', roman: 'Me-res-frükh-te al-er-gee.' },
    },
    localTerms: { oldTown: 'Altstadt 歷史舊城', stay: 'Altstadt Design Hotel', food: 'Traditionelles Gasthaus', cafe: 'Kaffeehaus & Konditorei', market: 'Stadtmarkt', transit: 'S-Bahn / Airport Express' },
  },
];

function detectProfile(query) {
  const normalized = (query || '').toLowerCase();
  const matched = COUNTRY_PROFILES.find((p) => p.keywords.some((kw) => normalized.includes(kw.toLowerCase())));
  if (matched) return matched;

  return {
    countryCode: 'INTL',
    country: '全球探索',
    languageName: '當地語言 / 英文',
    mapProvidersLabel: 'Google Maps / TripAdvisor / 在地部落格 & IG',
    currency: 'USD',
    currencySymbol: '$',
    exchangeRateToTWD: 32.5,
    sampleReviewRaw: 'Authentic local spot loved by residents — skip the tourist chains and come here.',
    sampleReviewZh: '深受當地居民喜愛的真實口袋名店，避開連鎖觀光客店的好選擇！',
    orderLocal: 'Could we have your local signature dish for two, please?',
    orderRoman: 'International English / Local Gesture',
    dietary: {
      noBeef: { label: '不吃牛', local: 'No beef please (Dietary restriction).', roman: 'English' },
      noSpicy: { label: '不吃辣', local: 'No chili / not spicy please.', roman: 'English' },
      noRaw: { label: '不吃生食', local: 'Fully cooked food only, no raw items please.', roman: 'English' },
      noSeafood: { label: '不吃海鮮', local: 'Seafood & shellfish allergy.', roman: 'English' },
    },
    localTerms: {
      oldTown: 'Old Town Historic Quarter',
      stay: 'Central Boutique Stay',
      food: 'Authentic Local Kitchen',
      cafe: 'Heritage Roastery Cafe',
      market: 'Central Public Market',
      transit: 'Airport Express & City Pass',
    },
  };
}

function extractDisplayCity(query) {
  const clean = (query || '').trim();
  if (!clean) return '巴黎';
  const countryPrefixes = ['韓國', '日本', '法國', '泰國', '英國', '義大利', '美國', '冰島', '西班牙', '德國', '奧地利', '瑞士', '越南', '澳洲', '台灣', '荷蘭', '葡萄牙', '捷克'];
  for (const pre of countryPrefixes) {
    if (clean.startsWith(pre) && clean.length > pre.length) {
      return clean.slice(pre.length).trim();
    }
  }
  return clean;
}

function enrichCurated(data, extra = {}) {
  return {
    languageName: extra.languageName || data.languageName || '當地語言',
    mapProvidersLabel: extra.mapProvidersLabel || data.mapProvidersLabel || 'Google Maps / 在地平台',
    searchQueries: extra.searchQueries || data.searchQueries || [
      `${data.city} local food recommendation (${data.mapProvidersLabel || 'Google Maps'})`,
    ],
    isCuratedRealCity: true,
    isAIGenerated: false,
    isDynamicGenerated: false,
    ...data,
  };
}

/**
 * 1) 優先比對 10 個內建真實城市庫
 * 2) 檢查是否已有 Gemini API 即時生成並快取的資料
 * 3) 若無 API Key，回傳通用模板並標記 isFallbackTemplate: true 以提示使用者
 */
export function resolveDestination(query) {
  const q = (query || '英國倫敦').trim();
  const lower = q.toLowerCase();

  for (const matcher of CURATED_MATCHERS) {
    if (matcher.keys.some((k) => lower.includes(k))) {
      return enrichCurated(matcher.data, matcher.extra);
    }
  }

  const aiCached = GeminiDestinationService.getCachedCity(q);
  if (aiCached) {
    return aiCached;
  }

  // Fallback template (only used when outside the 10 curated cities AND no Gemini API result yet)
  const profile = detectProfile(q);
  const city = extractDisplayCity(q);
  const slug = encodeURIComponent(city).replace(/%/g, '').slice(0, 12) || 'city';

  const clusters = [
    { id: 'oldtown', name: `${city}核心歷史街區`, line: '市中心主軸步行/地鐵線' },
    { id: 'foodie', name: `${city}在地飲食與市集區`, line: '市區路面電車/捷運線' },
    { id: 'design', name: `${city}藝文散步街區`, line: '河濱/綠園散步軸' },
  ];

  const suggestedAnchors = [
    { id: `anc-${slug}-1`, name: `${city}地標核心區（待 AI 細化）`, localName: `${city} ${profile.localTerms.oldTown}`, clusterId: 'oldtown', mustSee: true },
    { id: `anc-${slug}-2`, name: `${city}在地市集美食區（待 AI 細化）`, localName: `${city} ${profile.localTerms.market}`, clusterId: 'foodie', mustSee: true },
    { id: `anc-${slug}-3`, name: `${city}藝文咖啡散步區`, localName: `${city} ${profile.localTerms.cafe}`, clusterId: 'design', mustSee: false },
  ];

  const cards = [
    {
      id: `dyn-${slug}-stay`,
      name: `${city}市中心・精選設計旅宿（通用模板）`,
      localName: `${city} ${profile.localTerms.stay}`,
      theme: 'stay',
      category: 'stay',
      clusterId: 'oldtown',
      urgency: 'high',
      carouselGroup: 'stay-pick',
      geoConvergenceNote: `位於 ${city} 交通樞紐生活圈・建議填入 Gemini Key 取得真實飯店區名`,
      sourceTags: [`📍Google Maps 4.6`, `🧩 通用模板`],
      seasonalTag: null,
      warnings: [{ level: 'red', text: '🔴 熱門住宿建議提前 3 週預訂' }],
      bookingRequired: true,
      bookingBadge: '🔴 需提前預訂住宿',
      bookingNote: `鎖定 ${city} 車站步行 8 分鐘內房源`,
      icsDate: '20261201',
      historyOneLiner: `改建自 ${city} 老街區建築的舒適旅宿（填入 Gemini API Key 可取得真實街道名與典故）。`,
      historyFull: `此為通用模板資料。若於設定頁填入 Gemini API Key，系統將即時為您檢索「${city}」真實存在的人氣分區、飯店街區與當地評價！`,
      reviews: {
        pros: `推什麼：交通位置便利（通用預設摘要）。`,
        cons: '吐槽什麼：建議搭配 Gemini API 即時生成取得真實在地人評價。',
        originals: [
          {
            platform: profile.mapProvidersLabel.split('/')[0].trim(),
            author: 'Template_Sample',
            raw: profile.sampleReviewRaw,
            translated: profile.sampleReviewZh,
          },
        ],
      },
      costTWD: 4100,
      costLocal: Math.round(4100 / profile.exchangeRateToTWD),
      walkKm: 0.4,
      durationMin: 30,
      avoidFlags: [],
    },
    {
      id: `dyn-${slug}-transit`,
      name: `${city}機場接駁 & 城市交通票券（通用模板）`,
      localName: `${city} ${profile.localTerms.transit}`,
      theme: 'transit',
      category: 'transit',
      clusterId: 'oldtown',
      urgency: 'high',
      geoConvergenceNote: `機場直達 ${city} 市中心`,
      sourceTags: ['📍官方交通建議', '🧩 通用模板'],
      seasonalTag: null,
      warnings: [{ level: 'amber', text: '🟡 建議行前確認當地交通卡綁定方式' }],
      bookingRequired: false,
      bookingBadge: '🟡 建議行前購買機場交通票',
      bookingNote: `抵達 ${city} 機場即可快速轉乘進市區`,
      historyOneLiner: `串聯 ${city} 機場與市區的高效率軌道或巴士路線。`,
      historyFull: `填入 Gemini API Key 後將自動帶出 ${city} 真實的機場快線名稱（如 Express / Metro / IC Card）。`,
      reviews: {
        pros: '推什麼：省下高昂機場計程車費且不塞車。',
        cons: '吐槽什麼：尖峰時段建議避開通勤人潮。',
        originals: [
          {
            platform: 'Google Maps',
            author: 'Transit_Sample',
            raw: 'Fast transfer straight to the city center.',
            translated: '快速直達市中心的轉乘體驗。',
          },
        ],
      },
      costTWD: 420,
      costLocal: Math.round(420 / profile.exchangeRateToTWD),
      walkKm: 0.5,
      durationMin: 40,
      avoidFlags: [],
    },
    {
      id: `dyn-${slug}-culture`,
      name: `${city}代表性文化地標巡禮（通用模板）`,
      localName: `${city} ${profile.localTerms.oldTown}`,
      theme: 'palace',
      category: 'culture',
      clusterId: 'oldtown',
      urgency: 'high',
      geoConvergenceNote: `位於 ${city} 歷史核心區`,
      sourceTags: [`📍TripAdvisor 推薦`, `🧩 通用模板`],
      seasonalTag: `🌸 歷年最佳拜訪時段：春秋乾爽期`,
      warnings: [{ level: 'red', text: '🔴 熱門景點建議提前線上預約時段' }],
      bookingRequired: true,
      bookingBadge: '🔴 建議提前線上預約門票',
      bookingNote: `填入 Gemini API Key 即可自動產出 ${city} 真實世界遺產/博物館名稱與搶票連結提示`,
      icsDate: '20261203',
      historyOneLiner: `見證 ${city} 歷史與建築工藝的代表性區域（待 AI 生成真實地標）。`,
      historyFull: `目前顯示為通用模板；填入 Gemini API Key 後可即時生成 ${city} 真實的歷史典故、建築背景與 GPS 彩蛋！`,
      reviews: {
        pros: '推什麼：文化氛圍濃厚、適合放慢步調欣賞。',
        cons: '吐槽什麼：建議提早預約避開排隊。',
        originals: [
          {
            platform: profile.mapProvidersLabel.split('/')[0].trim(),
            author: 'Template_Sample',
            raw: profile.sampleReviewRaw,
            translated: profile.sampleReviewZh,
          },
        ],
      },
      costTWD: 550,
      costLocal: Math.round(550 / profile.exchangeRateToTWD),
      walkKm: 2.0,
      durationMin: 110,
      avoidFlags: [],
      gpsStory: {
        title: `${city} 歷史彩蛋（通用模板）`,
        secretFact: `填入 Gemini API Key 重新生成「${city}」後，系統會替換為當地真實存在的歷史冷知識彩蛋！`,
      },
    },
    {
      id: `dyn-${slug}-food`,
      name: `${city}道地傳統餐館（通用模板）`,
      localName: `${city} ${profile.localTerms.food}`,
      theme: 'food',
      category: 'food',
      clusterId: 'foodie',
      urgency: 'normal',
      geoConvergenceNote: `位於 ${city} 在地美食街區`,
      sourceTags: [`📍在地評分 4.6`, `🧩 通用模板`],
      seasonalTag: null,
      warnings: [{ level: 'amber', text: `⚠️ 已備妥 ${profile.languageName} 點餐／忌口溝通小卡` }],
      bookingRequired: false,
      bookingBadge: '🟡 建議提早到店',
      bookingNote: '避開本地晚餐尖峰期較不需久候',
      historyOneLiner: `主打 ${city} 傳統家常風味的社區餐館。`,
      historyFull: `目前為通用餐飲模板，填入 Gemini API Key 後將產出「${city}」真實人氣老店與當地人實評！`,
      reviews: {
        pros: '推什麼：口味道地份量足。',
        cons: '吐槽什麼：小店座位有限建議早點到。',
        originals: [
          {
            platform: profile.mapProvidersLabel.split('/')[0].trim(),
            author: 'Template_Sample',
            raw: profile.sampleReviewRaw,
            translated: profile.sampleReviewZh,
          },
        ],
      },
      costTWD: 680,
      costLocal: Math.round(680 / profile.exchangeRateToTWD),
      walkKm: 0.8,
      durationMin: 75,
      avoidFlags: [],
      orderPhrase: {
        dishLocal: profile.orderLocal,
        dishRoman: profile.orderRoman,
        dishZh: `請給我兩份 ${city} 在地招牌特色料理。`,
      },
    },
    {
      id: `dyn-${slug}-cafe`,
      name: `${city}獨立烘豆咖啡館（通用模板）`,
      localName: `${city} ${profile.localTerms.cafe}`,
      theme: 'cafe',
      category: 'cafe',
      clusterId: 'design',
      urgency: 'normal',
      geoConvergenceNote: `位於 ${city} 散步街區`,
      sourceTags: [`📍Google Maps 4.7`, `🧩 通用模板`],
      seasonalTag: null,
      warnings: [{ level: 'amber', text: '⚠️ 部分獨立咖啡店週二公休' }],
      bookingRequired: false,
      bookingBadge: '🟢 免預約歇腳',
      bookingNote: '旅途中留白放鬆的好去處',
      historyOneLiner: `深受 ${city} 當地居民喜愛的轉角咖啡空間。`,
      historyFull: `填入 Gemini API Key 後將替換為 ${city} 真實知名烘豆店與招牌甜點名稱。`,
      reviews: {
        pros: '推什麼：手沖風味乾淨明亮、氣氛悠閒。',
        cons: '吐槽什麼：靠窗座位搶手。',
        originals: [
          {
            platform: 'Google Maps',
            author: 'Template_Sample',
            raw: 'Great neighborhood coffee vibe.',
            translated: '街區咖啡館氛圍很棒。',
          },
        ],
      },
      costTWD: 260,
      costLocal: Math.round(260 / profile.exchangeRateToTWD),
      walkKm: 0.6,
      durationMin: 60,
      avoidFlags: [],
    },
  ];

  const weather = {
    early: {
      stageLabel: `提早匯出預測（出發前 > 14 天・${city} 氣候概況）`,
      tempRange: '10°C ~ 19°C（早晚微涼・建議洋蔥穿搭）',
      rainChance: '25%',
      outfitAdvice: `建議採洋蔥式穿搭前往 ${city}：白天薄長袖搭配防風外罩。`,
      packingList: [
        { id: `dyn-${slug}-pk1`, item: '防風輕便外套（應對早晚溫差）', tag: '基礎穿搭', checked: true, updated: false },
        { id: `dyn-${slug}-pk2`, item: '好走防滑步行鞋', tag: '步行裝備', checked: true, updated: false },
        { id: `dyn-${slug}-pk3`, item: '萬國通用轉接頭 & 行動電源', tag: '3C 必備', checked: false, updated: false },
      ],
    },
    near: {
      stageLabel: `即時氣象微調（出發前 3 天・${city} 預報）`,
      tempRange: '8°C ~ 16°C（Day 2 午後偶陣雨）',
      rainChance: '55%',
      outfitAdvice: `⚠️ 氣象微調提醒：預報 ${city} 行程中段可能有雨，建議補入折疊傘。`,
      packingList: [
        { id: `dyn-${slug}-pk1`, item: '防風輕便外套', tag: '基礎穿搭', checked: true, updated: false },
        { id: `dyn-${slug}-pk2`, item: '好走防滑步行鞋', tag: '步行裝備', checked: true, updated: false },
        { id: `dyn-${slug}-pk5`, item: '輕量抗風折疊傘', tag: '天氣新增', checked: false, updated: true },
      ],
    },
  };

  return {
    id: `custom-${slug}`,
    countryCode: profile.countryCode,
    city,
    country: profile.country,
    languageName: profile.languageName,
    mapProvidersLabel: profile.mapProvidersLabel,
    searchQueries: [
      `${city} authentic local food (${profile.mapProvidersLabel})`,
      `${city} historical highlights (${profile.languageName})`,
    ],
    currency: profile.currency,
    currencySymbol: profile.currencySymbol,
    exchangeRateToTWD: profile.exchangeRateToTWD,
    defaultDays: 5,
    defaultGameDays: 14,
    defaultStartDate: '2026-12-12',
    defaultEndDate: '2026-12-16',
    isCuratedRealCity: false,
    isAIGenerated: false,
    isDynamicGenerated: true,
    isFallbackTemplate: true,
    clusters,
    suggestedAnchors,
    cards,
    weather,
    dietaryTranslations: profile.dietary,
  };
}
