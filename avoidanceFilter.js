/**
 * 避雷／忌口標籤雙重防線 & 景點嚴格去重工具
 * ------------------------------------------------------------
 * 1. 檢查顯式 avoidFlags + 全文關鍵字攔截（不吃牛、不吃辣、不吃生食、不吃海鮮、不想爬山、不想早起）
 * 2. 比對初始錨點 (Anchors) 與已滑過清單 (like/must/skip)，徹底杜絕重複推薦
 */

const SAFE_DISCLAIMERS = [
  /不吃牛|不含牛|無牛|非牛|沒牛|no\s*beef|without\s*beef/gi,
  /牛奶|牛油果|牛角|牛津|黃牛|蝸牛|牽牛|牛頓/gi,
  /完全不辣|不辣|免辣|無辣|不要辣|不加辣|not\s*spicy|no\s*spice|no\s*chili|no\s*chilli|non\s*piccante|sans\s*piment/gi,
  /不吃生食|無生食|非生食|no\s*raw|niente\s*crudo/gi,
  /不吃海鮮|海鮮過敏|no\s*seafood|seafood\s*allergy/gi,
];

const AVOID_REGEX_MAP = {
  noBeef: /牛肉|牛排|和牛|韓牛|燒肉|烤肉|牛腩|牛雜|肥牛|牛舌|牛丼|牛骨|牛筋|牛小排|牛肋|牛柳|含牛|烤牛|燉牛|涮牛|炒牛|炸牛|壽喜燒|漢堡排|beef|wagyu|steak|brisket|gyudon|yakiniku|bulgogi|galbi|ribeye|sirloin|소고기|한우|육회|갈비|불고기|牛タン|焼肉/i,
  noSpicy: /麻辣|辣炒|香辣|辣椒|重辣|大辣|偏辣|有辣|辣味|辛口|激辛|泰式酸辣|spicy|chili|chilli|mala|jalapeño|habanero|매운|떡볶이|불닭|辛い|激辛|เผ็ด|พริก/i,
  noRaw: /生魚片|刺身|生牛肉|生蠔|生食|生吃|生醃|醬蟹|活章魚|壽司|海鮮丼|生火腿|tartare|carpaccio|sashimi|sushi|oyster|raw\s*fish|crudo|육회|산낙지|간장게장|刺身|お造り|生牡蠣/i,
  noSeafood: /海鮮|生蠔|龍蝦|螃蟹|蝦|干貝|扇貝|魚市|海膽|生魚片|刺身|章魚|鮑魚|牡蠣|蛤蜊|花枝|鰻魚|seafood|shellfish|lobster|oyster|shrimp|crab|prawn|fish\s*market|scallop|해산물|산낙지|새우|게|조개|海鮮|魚介|海老|カニ|うなぎ/i,
  noClimb: /爬山|登山|攀爬|爬坡|陡坡|長階梯|山路|健行步道|climb|hike|hiking|steep\s*stairs|uphill|mountain\s*trail/i,
  noEarly: /早起|早市|清晨|日出|06:00|07:00|07:30|08:00|08:30|early\s*morning|sunrise/i,
};

function collectCardText(card) {
  const parts = [
    card.name,
    card.localName,
    card.historyOneLiner,
    card.historyFull,
    card.bookingNote,
    ...(card.sourceTags || []),
    ...(card.warnings || []).map((w) => w.text),
    card.reviews?.pros,
    card.reviews?.cons,
    ...(card.reviews?.originals || []).flatMap((r) => [r.raw, r.translated]),
    card.orderPhrase?.dishLocal,
    card.orderPhrase?.dishZh,
  ];
  let combined = parts.filter(Boolean).join(' ');
  SAFE_DISCLAIMERS.forEach((rx) => {
    combined = combined.replace(rx, ' ');
  });
  return combined;
}

export function doesCardViolateAvoidTags(card, avoidTags = []) {
  if (!card || !Array.isArray(avoidTags) || avoidTags.length === 0) return false;

  const explicitFlags = card.avoidFlags || [];
  if (avoidTags.some((flag) => explicitFlags.includes(flag))) {
    return true;
  }

  // 住宿與交通卡片僅依顯式標記過濾，避免故事內文出現「清晨」「散步」誤殺飯店
  if (card.category === 'stay' || card.category === 'transit') {
    return false;
  }

  const fullText = collectCardText(card);
  const titleAndWarnText = [
    card.name,
    card.localName,
    card.bookingNote,
    ...(card.warnings || []).map((w) => w.text),
  ]
    .filter(Boolean)
    .join(' ');

  return avoidTags.some((tag) => {
    const rx = AVOID_REGEX_MAP[tag];
    if (!rx) return false;
    if (tag === 'noEarly' || tag === 'noClimb') {
      return rx.test(titleAndWarnText);
    }
    return rx.test(fullText);
  });
}

export function filterCardsByAvoidance(cards = [], avoidTags = []) {
  return cards.filter((card) => !doesCardViolateAvoidTags(card, avoidTags));
}

function extractCoreTokens(text = '') {
  const cleaned = String(text)
    .toLowerCase()
    .replace(/[\s()（）\[\]【】「」『』.,!?:;'"`~]+/g, ' ')
    .trim();

  const segments = String(text)
    .split(/[・·&／/、,，()（）]+/)
    .map((s) => s.trim().toLowerCase())
    .filter((s) => s.length >= 2);

  return { cleaned, segments };
}

export function namesOverlap(nameA, nameB) {
  if (!nameA || !nameB) return false;
  const a = extractCoreTokens(nameA);
  const b = extractCoreTokens(nameB);
  if (!a.cleaned || !b.cleaned) return false;
  if (a.cleaned === b.cleaned) return true;

  for (const segA of a.segments) {
    if (segA.length < 3 && !/[\u4e00-\u9fff]{2,}/.test(segA)) continue;
    for (const segB of b.segments) {
      if (segB.length < 3 && !/[\u4e00-\u9fff]{2,}/.test(segB)) continue;
      if (segA === segB || segA.includes(segB) || segB.includes(segA)) {
        return true;
      }
    }
  }
  return false;
}

export function isCardDuplicateOfAnchorsOrDecided(card, anchors = [], decisions = {}, allCards = []) {
  if (!card) return true;

  // 1. 已經滑過（想去 / 超想去 / 跳過）的卡片 ID 絕對不可再出現
  if (decisions && decisions[card.id]) {
    return true;
  }

  // 2. 與初始必去錨點（Anchors）名稱重疊者強制排除
  for (const anc of anchors || []) {
    if (namesOverlap(card.name, anc.name) || (card.localName && anc.localName && namesOverlap(card.localName, anc.localName))) {
      return true;
    }
  }

  // 3. 與其他已決策卡片名稱重疊者強制排除（防止 AI 生成同景點不同 ID）
  for (const other of allCards || []) {
    if (other.id === card.id) continue;
    if (decisions && decisions[other.id]) {
      if (namesOverlap(card.name, other.name) || (card.localName && other.localName && namesOverlap(card.localName, other.localName))) {
        return true;
      }
    }
  }

  return false;
}
