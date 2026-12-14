import { inferSpecificWeekdays, inferTimeSlot } from '../data/destinations/cardFactory.js';
import { filterCardsByAvoidance, namesOverlap } from '../utils/avoidanceFilter.js';

/**
 * Gemini API 即時全球城市資料生成服務
 * ------------------------------------------------------------
 * 僅使用使用者自行輸入並儲存於瀏覽器 localStorage 的 Gemini API Key，
 * 絕不於程式碼中寫死任何密鑰。
 */

const GEMINI_KEY_STORAGE = 'microtrip_gemini_api_key';
const AI_DEST_CACHE_STORAGE = 'microtrip_ai_city_cache_v1';

const AVOID_HARD_RULES = {
  noBeef:
    '【嚴格禁牛】使用者「不吃牛」！嚴禁推薦任何和牛、燒肉、牛排、牛肉麵、壽喜燒、韓牛、牛丼等含牛肉或牛骨湯底的餐廳與攤販；請改推薦當地其他特色料理（如豬肉、阿古豬、雞肉、素食或海鮮等非牛招牌菜）。',
  noSpicy:
    '【嚴格禁辣】使用者「不吃辣」！嚴禁推薦任何麻辣鍋、辣炒、辣椒重口味或辛辣料理餐廳；請改推薦清甜、原味、燉煮或溫和口味的地方美食。',
  noRaw:
    '【嚴格禁生食】使用者「不吃生食」！嚴禁推薦任何生魚片、刺身、生牛肉、生蠔、生醃醬蟹、活章魚或未全熟料理；所有餐飲必須為全熟熟食。',
  noSeafood:
    '【嚴格禁海鮮】使用者「不吃海鮮」！嚴禁推薦任何海鮮餐廳、漁市場生猛海鮮、蝦蟹貝類或含魚蝦高湯的料理；請改推薦陸地肉類、蔬食或烘焙甜點。',
  noClimb:
    '【嚴格禁爬山】使用者「不想爬山」！嚴禁推薦需要爬山、長階梯登高或陡峭山路健行的景點；請推薦平地、搭乘交通工具直達或平坦公園散步行程。',
  noEarly:
    '【嚴格禁早起】使用者「不想早起」！嚴禁推薦必須清晨 08:30 前排隊、看日出或只開早市的行程；請推薦 10:00 後仍可悠閒造訪的景點與餐廳。',
};

export const GeminiDestinationService = {
  getApiKey() {
    try {
      return localStorage.getItem(GEMINI_KEY_STORAGE) || '';
    } catch (_) {
      return '';
    }
  },

  setApiKey(key) {
    try {
      const clean = (key || '').trim();
      if (clean) localStorage.setItem(GEMINI_KEY_STORAGE, clean);
      else localStorage.removeItem(GEMINI_KEY_STORAGE);
    } catch (_) {}
  },

  getCachedCity(query) {
    try {
      const raw = localStorage.getItem(AI_DEST_CACHE_STORAGE);
      if (!raw) return null;
      const map = JSON.parse(raw);
      const norm = (query || '').trim().toLowerCase();
      return map[norm] || null;
    } catch (_) {
      return null;
    }
  },

  saveCachedCity(query, data) {
    try {
      const raw = localStorage.getItem(AI_DEST_CACHE_STORAGE);
      const map = raw ? JSON.parse(raw) : {};
      const norm = (query || '').trim().toLowerCase();
      map[norm] = data;
      localStorage.setItem(AI_DEST_CACHE_STORAGE, JSON.stringify(map));
    } catch (_) {}
  },

  clearCityCache(query) {
    try {
      const raw = localStorage.getItem(AI_DEST_CACHE_STORAGE);
      if (!raw) return;
      const map = JSON.parse(raw);
      const norm = (query || '').trim().toLowerCase();
      if (norm && map[norm]) {
        delete map[norm];
        localStorage.setItem(AI_DEST_CACHE_STORAGE, JSON.stringify(map));
      }
    } catch (_) {}
  },

  clearAllCache() {
    try {
      localStorage.removeItem(AI_DEST_CACHE_STORAGE);
    } catch (_) {}
  },

  async generateCityData(query, apiKey, options = {}) {
    const cleanKey = (apiKey || this.getApiKey()).trim();
    if (!cleanKey) {
      throw new Error('NO_API_KEY');
    }

    const avoidTags = Array.isArray(options.avoidTags) ? options.avoidTags : [];
    const excludedNames = Array.isArray(options.excludedNames) ? options.excludedNames.filter(Boolean) : [];
    const likeTags = Array.isArray(options.likeTags) ? options.likeTags : [];

    const hardAvoidBlock =
      avoidTags.length > 0
        ? `\n【最高優先級強制排除條件（Hard Constraints，絕對不可違反）】\n${avoidTags
            .map((t) => `- ${AVOID_HARD_RULES[t] || t}`)
            .join('\n')}\n`
        : '';

    const dedupeBlock =
      excludedNames.length > 0
        ? `\n【嚴禁重複清單（已設定必去或已滑過）】\n以下景點絕對不可再次出現在本次生成的 cards 陣列中（包含同景點之中英文/當地語言名稱），且同一次生成的卡片之間也不可重複：\n- ${excludedNames.join('、')}\n`
        : `\n【去重規範】同一次生成的 cards 之間絕對不可包含重複景點或相同餐廳。\n`;

    const likeHintBlock =
      likeTags.length > 0
        ? `\n【使用者偏好加權】可多聚焦於：${likeTags.join('、')}。\n`
        : '';

    const models = ['gemini-3.5-flash-lite', 'gemini-3.8-flash'];

    const prompt = `
你是一位精通全球各國在地語言、歷史文化與道地街區的旅遊規劃專家。
使用者輸入了旅遊目的地：「${query}」。
${hardAvoidBlock}${dedupeBlock}${likeHintBlock}
請用繁體中文（但地標原名、點餐句、忌口翻譯與原文評論必須使用該國真實當地語言）生成完整的 JSON 旅遊資料，不要輸出 Markdown 標記，只輸出合法 JSON。

嚴格遵守以下 JSON 結構與規範：
{
  "city": "城市中文名（例如：巴塞隆納）",
  "country": "國家中文名（例如：西班牙）",
  "countryCode": "兩碼國碼（例如 ES, DE, VN, CA）",
  "languageName": "當地語言名稱（例如：西班牙文 / 加泰隆尼亞文）",
  "mapProvidersLabel": "當地主流地圖與評論平台（例如：Google Maps / TripAdvisor / IG）",
  "currency": "三碼幣別",
  "currencySymbol": "幣別符號",
  "exchangeRateToTWD": 數字,
  "searchQueries": ["當地語言搜尋指令1", "當地語言搜尋指令2", "當地語言搜尋指令3"],
  "clusters": [
    { "id": "c1", "name": "真實分區名稱1", "line": "真實地鐵/交通線" },
    { "id": "c2", "name": "真實分區名稱2", "line": "真實地鐵/交通線" },
    { "id": "c3", "name": "真實分區名稱3", "line": "真實地鐵/交通線" }
  ],
  "suggestedAnchors": [
    { "id": "a1", "name": "真實必去地標1", "localName": "當地原名", "clusterId": "c1", "mustSee": true },
    { "id": "a2", "name": "真實必去地標2", "localName": "當地原名", "clusterId": "c2", "mustSee": true },
    { "id": "a3", "name": "真實必去地標3", "localName": "當地原名", "clusterId": "c1", "mustSee": false },
    { "id": "a4", "name": "真實必去地標4", "localName": "當地原名", "clusterId": "c3", "mustSee": false },
    { "id": "a5", "name": "真實必去地標5", "localName": "當地原名", "clusterId": "c2", "mustSee": false }
  ],
  "cards": [
    // 請生成 18 到 22 張真實且彼此完全不重複、且不與 suggestedAnchors 前兩項重複的卡片
    // 必須均衡涵蓋各種 timeSlot：morning(3張)、daytime(6張)、lunch(3張)、sunset(2張)、dinner(3張)、night(3張) 以及 stay(1張)、transit(1張)
    // 絕對不可違反上方【強制排除條件】，也不可推薦短期快閃店
    {
      "id": "唯一英文ID",
      "name": "真實店家或景點名稱",
      "localName": "當地語言真實原名",
      "theme": "stay | transit | palace | food | cafe | market | festival | nature | tower | museum 之一",
      "category": "stay | transit | culture | food | cafe | nature | shopping | festival 之一",
      "timeSlot": "morning | daytime | lunch | sunset | dinner | night 之一（夜間導覽/夜景/夜市/酒吧必須為 night；早餐/早市必須為 morning；日落必須為 sunset）",
      "specificWeekday": null 或 0~6 數字（若僅限特定星期幾開放如週五夜間請填 5，一般每天開放填 null）,
      "clusterId": "對應 clusters 的 c1/c2/c3",
      "urgency": "high（住宿/交通/需搶票）或 normal",
      "geoConvergenceNote": "與錨點或車站的真實步行/地鐵距離說明",
      "sourceTags": ["📍平台真實評分", "📸社群或媒體屬性"],
      "seasonalTag": "若無季節限定則為 null，若有請填歷年最佳觀賞期",
      "warnings": [{ "level": "red 或 amber", "text": "醒目預約/現金/無中文菜單/排隊提醒" }],
      "bookingRequired": true 或 false,
      "bookingBadge": "🔴 需提前預約 或 🟡 建議預約 或 🟢 免預約",
      "bookingNote": "具體預約方式或避開人潮建議",
      "icsDate": "20261202",
      "historyOneLiner": "正面一句話歷史文化亮點",
      "historyFull": "完整歷史背景與在地冷知識（2-3句）",
      "reviews": {
        "pros": "推什麼：當地人真實推薦重點",
        "cons": "吐槽什麼：當地人真實吐槽缺點",
        "originals": [
          { "platform": "當地評論平台", "author": "當地人暱稱", "raw": "當地語言真實風格短評", "translated": "繁體中文翻譯" }
        ]
      },
      "costTWD": 台幣預估整數,
      "costLocal": 當地幣別整數,
      "walkKm": 數字如 1.2,
      "durationMin": 整數如 75,
      "avoidFlags": ["視料理內容誠實標記 noBeef / noSpicy / noRaw / noSeafood / noClimb / noEarly，沒有就空陣列"],
      "orderPhrase": { "dishLocal": "當地語言點餐句（僅 food/cafe 需要，其餘可為 null）", "dishRoman": "發音拼寫", "dishZh": "中文意思" },
      "gpsStory": { "title": "GPS 彩蛋標題（僅 culture 景點填寫）", "secretFact": "鮮為人知的真實歷史彩蛋" }
    }
  ],
  "weather": {
    "early": {
      "stageLabel": "提早匯出預測（出發前 > 14 天・歷年同期氣候）",
      "tempRange": "真實溫度範圍",
      "rainChance": "百分比",
      "outfitAdvice": "穿搭建議",
      "packingList": [
        { "id": "p1", "item": "行李項目1", "tag": "分類", "checked": true, "updated": false },
        { "id": "p2", "item": "行李項目2", "tag": "分類", "checked": false, "updated": false },
        { "id": "p3", "item": "行李項目3", "tag": "分類", "checked": false, "updated": false }
      ]
    },
    "near": {
      "stageLabel": "即時氣象微調（出發前 3 天預報）",
      "tempRange": "微調溫度範圍",
      "rainChance": "百分比",
      "outfitAdvice": "天氣變化提醒",
      "packingList": [
        { "id": "p1", "item": "行李項目1", "tag": "分類", "checked": true, "updated": false },
        { "id": "p4", "item": "針對變天新增裝備", "tag": "天氣新增", "checked": false, "updated": true }
      ]
    }
  },
  "dietaryTranslations": {
    "noBeef": { "label": "不吃牛", "local": "當地語言不吃牛說法", "roman": "發音" },
    "noSpicy": { "label": "不吃辣", "local": "當地語言不吃辣說法", "roman": "發音" },
    "noRaw": { "label": "不吃生食", "local": "當地語言不吃生食說法", "roman": "發音" },
    "noSeafood": { "label": "不吃海鮮", "local": "當地語言海鮮過敏說法", "roman": "發音" }
  }
}
`;

    let lastError = null;
    for (const modelName of models) {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${encodeURIComponent(cleanKey)}`;
      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              responseMimeType: 'application/json',
            },
          }),
        });

        if (!response.ok) {
          const errText = await response.text();
          lastError = new Error(`GEMINI_HTTP_${response.status} (${modelName}): ${errText.slice(0, 140)}`);
          continue;
        }

        const payload = await response.json();
        const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!rawText) {
          lastError = new Error(`GEMINI_EMPTY_RESPONSE (${modelName})`);
          continue;
        }

        const parsed = JSON.parse(rawText);
        const normalized = this.normalizeAIDestination(parsed, query, { avoidTags, excludedNames });
        normalized.aiModelUsed = modelName;
        normalized.appliedAvoidTags = [...avoidTags];
        this.saveCachedCity(query, normalized);
        return normalized;
      } catch (err) {
        lastError = err;
      }
    }

    throw lastError || new Error('GEMINI_ALL_MODELS_FAILED');
  },

  normalizeAIDestination(raw, query, { avoidTags = [], excludedNames = [] } = {}) {
    const city = raw.city || query;
    const country = raw.country || '全球探索';
    const slug = `ai-${encodeURIComponent(city).replace(/%/g, '').slice(0, 12)}`;
    const clusters = Array.isArray(raw.clusters) && raw.clusters.length > 0
      ? raw.clusters
      : [{ id: 'c1', name: `${city}核心區`, line: '市區主軸' }];
    const defaultClusterId = clusters[0].id;

    const suggestedAnchors = (Array.isArray(raw.suggestedAnchors) ? raw.suggestedAnchors : []).map((a, idx) => ({
      id: a.id || `${slug}-anc-${idx}`,
      name: a.name || `${city}推薦景點 ${idx + 1}`,
      localName: a.localName || a.name || city,
      clusterId: clusters.some((c) => c.id === a.clusterId) ? a.clusterId : defaultClusterId,
      mustSee: idx < 2 ? true : !!a.mustSee,
    }));

    const rawCards = (Array.isArray(raw.cards) ? raw.cards : []).map((c, idx) => {
      const base = {
        id: c.id || `${slug}-card-${idx}`,
        name: c.name || `${city}推薦站點 ${idx + 1}`,
        localName: c.localName || c.name || city,
        theme: c.theme || 'palace',
        category: c.category || 'culture',
        timeSlot: c.timeSlot || 'daytime',
        specificWeekday: typeof c.specificWeekday === 'number' ? c.specificWeekday : null,
        clusterId: clusters.some((cl) => cl.id === c.clusterId) ? c.clusterId : defaultClusterId,
        urgency: c.urgency === 'high' || c.category === 'stay' || c.category === 'transit' ? 'high' : 'normal',
        carouselGroup: c.category === 'stay' ? 'stay-pick' : undefined,
        geoConvergenceNote: c.geoConvergenceNote || `位於 ${city} 建議錨點生活圈內`,
        sourceTags: Array.isArray(c.sourceTags) && c.sourceTags.length ? c.sourceTags : ['📍Google Maps 4.6', '🤖 Gemini 即時檢索'],
        seasonalTag: c.seasonalTag || null,
        warnings: Array.isArray(c.warnings) ? c.warnings : [],
        bookingRequired: !!c.bookingRequired,
        bookingBadge: c.bookingBadge || (c.bookingRequired ? '🔴 建議提前預約' : '🟢 免預約'),
        bookingNote: c.bookingNote || '建議出發前再次確認當日營業時間',
        icsDate: c.icsDate || '20261202',
        historyOneLiner: c.historyOneLiner || `${city} 在地文化與生活代表地標。`,
        historyFull: c.historyFull || c.historyOneLiner || `${city} 深受當地居民喜愛的經典站點。`,
        reviews: {
          pros: c.reviews?.pros || '推什麼：當地人高評價推薦。',
          cons: c.reviews?.cons || '吐槽什麼：熱門時段建議避開尖峰。',
          originals: Array.isArray(c.reviews?.originals) && c.reviews.originals.length
            ? c.reviews.originals
            : [{ platform: 'Google Maps', author: 'Local', raw: 'Highly recommended by locals.', translated: '當地人極力推薦！' }],
        },
        costTWD: Number(c.costTWD) || 500,
        costLocal: Number(c.costLocal) || 500,
        walkKm: Number(c.walkKm) || 1.0,
        durationMin: Number(c.durationMin) || 60,
        avoidFlags: Array.isArray(c.avoidFlags) ? c.avoidFlags : [],
        orderPhrase: c.orderPhrase && c.orderPhrase.dishLocal ? c.orderPhrase : undefined,
        gpsStory: c.gpsStory && c.gpsStory.secretFact ? c.gpsStory : undefined,
      };
      base.timeSlot = inferTimeSlot(base);
      const inferredWeekdays = inferSpecificWeekdays(base);
      if (inferredWeekdays && base.specificWeekday === null) {
        base.specificWeekday = inferredWeekdays[0];
      }
      return base;
    });

    // 第二道防線：前端關鍵字與顯式旗標雙重攔截忌口項目
    const safeCards = filterCardsByAvoidance(rawCards, avoidTags);

    // 嚴格去重：移除與既有清單重疊及同批重複卡片
    const dedupedCards = [];
    for (const card of safeCards) {
      const hitsExcluded = excludedNames.some((ex) => namesOverlap(card.name, ex) || namesOverlap(card.localName, ex));
      const hitsSelf = dedupedCards.some(
        (prev) => prev.id === card.id || namesOverlap(prev.name, card.name) || namesOverlap(prev.localName, card.localName)
      );
      if (!hitsExcluded && !hitsSelf) {
        dedupedCards.push(card);
      }
    }

    return {
      id: slug,
      countryCode: raw.countryCode || 'INTL',
      city,
      country,
      languageName: raw.languageName || '當地語言',
      mapProvidersLabel: raw.mapProvidersLabel || 'Google Maps / 在地平台',
      searchQueries: Array.isArray(raw.searchQueries) && raw.searchQueries.length
        ? raw.searchQueries
        : [`${city} local authentic spots (${raw.mapProvidersLabel || 'Google Maps'})`],
      currency: raw.currency || 'USD',
      currencySymbol: raw.currencySymbol || '$',
      exchangeRateToTWD: Number(raw.exchangeRateToTWD) || 32.5,
      defaultDays: 5,
      defaultGameDays: 14,
      defaultStartDate: '2026-12-12',
      defaultEndDate: '2026-12-16',
      isDynamicGenerated: true,
      isAIGenerated: true,
      clusters,
      suggestedAnchors,
      cards: dedupedCards,
      weather: raw.weather && raw.weather.early && raw.weather.near ? raw.weather : {
        early: {
          stageLabel: `提早匯出預測（${city} 歷年同期氣候）`,
          tempRange: '10°C ~ 18°C',
          rainChance: '25%',
          outfitAdvice: '建議採洋蔥式穿搭並備妥舒適步行鞋。',
          packingList: [
            { id: `${slug}-pk1`, item: '防風外套與洋蔥穿搭衣物', tag: '基礎穿搭', checked: true, updated: false },
            { id: `${slug}-pk2`, item: '好走防滑運動鞋', tag: '步行裝備', checked: false, updated: false },
          ],
        },
        near: {
          stageLabel: `即時氣象微調（${city} 出發前 3 天預報）`,
          tempRange: '9°C ~ 16°C',
          rainChance: '45%',
          outfitAdvice: '建議攜帶輕便折疊傘應對短暫陣雨。',
          packingList: [
            { id: `${slug}-pk1`, item: '防風外套與洋蔥穿搭衣物', tag: '基礎穿搭', checked: true, updated: false },
            { id: `${slug}-pk3`, item: '輕便抗風折疊傘', tag: '天氣新增', checked: false, updated: true },
          ],
        },
      },
      dietaryTranslations: raw.dietaryTranslations || {
        noBeef: { label: '不吃牛', local: 'No beef please.', roman: 'English' },
        noSpicy: { label: '不吃辣', local: 'Not spicy please.', roman: 'English' },
        noRaw: { label: '不吃生食', local: 'Fully cooked only, no raw items.', roman: 'English' },
        noSeafood: { label: '不吃海鮮', local: 'I have a seafood allergy.', roman: 'English' },
      },
    };
  },
};
