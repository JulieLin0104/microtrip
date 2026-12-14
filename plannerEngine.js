import { inferSpecificWeekdays, inferTimeSlot } from '../data/destinations/cardFactory.js';
import {
  doesCardViolateAvoidTags,
  isCardDuplicateOfAnchorsOrDecided,
  namesOverlap,
} from './avoidanceFilter.js';

/**
 * 行程引擎與演算法核心 (Planner Engine)
 * ------------------------------------------------------------
 * 負責：
 * 1. 行程負荷量條防呆計算
 * 2. 每日滑卡動態排序（嚴格去重、雙重忌口過濾、單日模式自動擴量、換一批旋轉）
 * 3. 即時預算與步行強度計算
 * 4. 時段（morning/daytime/lunch/sunset/dinner/night）與星期強制匹配排程
 * 5. 嚴格跨日不重複（globalUsedSpots）與 4 套風格多版本智慧行程生成
 * 6. 多人非同步盲投共識與衝突分析
 */

const WEEKDAY_NAMES = ['週日', '週一', '週二', '週三', '週四', '週五', '週六'];

export function computeTripLoad(tripDays, pace, activeAnchors) {
  const days = Math.max(1, Number(tripDays) || 5);
  const maxCapacity = pace === 'intense' ? Math.round(days * 1.6) : Math.round(days * 1.0);
  const count = activeAnchors.length;
  const ratio = Math.min(1.25, count / maxCapacity);

  let level = 'ok';
  let message = `目前負荷適中（建議上限 ${maxCapacity} 個錨點），每日可保留充足彈性時間。`;

  if (count > maxCapacity) {
    level = 'danger';
    message = `已超過「${pace === 'intense' ? '充實踩點' : '慢活深度'}」建議上限（${count}/${maxCapacity}）！行程將過於趕場，建議將部分景點移至候補。`;
  } else if (count >= maxCapacity - 1 && count > 0) {
    level = 'warn';
    message = `接近節奏上限（${count}/${maxCapacity}），後續滑卡將自動減少額外大景點，改推順路餐飲。`;
  }

  return { count, maxCapacity, ratio, level, message };
}

export function groupAnchorsByCluster(anchors, clusters) {
  const map = new Map();
  clusters.forEach((c) => map.set(c.id, { cluster: c, items: [] }));

  anchors.forEach((a) => {
    const target = map.get(a.clusterId) || map.values().next().value;
    if (target) target.items.push(a);
  });

  return Array.from(map.values()).filter((g) => g.items.length > 0);
}

export function buildDailySwipeDeck(state, destination) {
  const {
    gameDay,
    totalGameDays,
    avoidTags,
    categoryWeights,
    decisions,
    anchors,
    deckRotateOffset = 0,
  } = state;

  const totalGD = Math.max(1, Number(totalGameDays) || 1);
  const progressRatio = gameDay / totalGD;
  const isSingleDayFast = totalGD === 1;
  const isUrgencyPhase = !isSingleDayFast && progressRatio <= 0.30;

  // 單日快速排程自動提供 14 張（12~15 張範圍），短天數提供 10 張，一般多日提供 6~8 張
  const batchSize = totalGD === 1 ? 14 : totalGD <= 3 ? 10 : 8;

  const anchorClusterIds = new Set(anchors.map((a) => a.clusterId));
  const likedClusterIds = new Set(
    destination.cards
      .filter((c) => decisions[c.id] === 'like' || decisions[c.id] === 'must')
      .map((c) => c.clusterId)
  );

  let filteredByAvoidCount = 0;
  let filteredDuplicateCount = 0;
  const seenCards = [];

  const eligible = destination.cards.filter((card) => {
    if (doesCardViolateAvoidTags(card, avoidTags)) {
      filteredByAvoidCount += 1;
      return false;
    }
    if (isCardDuplicateOfAnchorsOrDecided(card, anchors, decisions, destination.cards)) {
      filteredDuplicateCount += 1;
      return false;
    }
    if (
      seenCards.some(
        (s) =>
          namesOverlap(s.name, card.name) ||
          (s.localName && card.localName && namesOverlap(s.localName, card.localName))
      )
    ) {
      filteredDuplicateCount += 1;
      return false;
    }
    seenCards.push(card);
    return true;
  });

  const scored = eligible.map((card) => {
    let score = 0;
    const isUrgentCard = card.urgency === 'high' || card.category === 'stay' || card.category === 'transit';

    if (isSingleDayFast) {
      // 單日快速模式：均衡混合住宿交通 + 早午晚各時段亮點
      score += isUrgentCard ? 45 : 38;
    } else if (isUrgencyPhase) {
      score += isUrgentCard ? 100 : 15;
    } else {
      score += isUrgentCard ? 10 : 75;
    }

    if (likedClusterIds.has(card.clusterId)) score += 35;
    else if (anchorClusterIds.has(card.clusterId)) score += 25;

    const catWeight = categoryWeights[card.category] ?? 1.0;
    score += catWeight * 20;

    return { card, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const ordered = scored.map((s) => s.card);

  // 支援「換一批／載入更多推薦卡片」循環旋轉顯示
  let dailyBatch = [];
  if (ordered.length > 0) {
    const startIdx = (deckRotateOffset * batchSize) % ordered.length;
    for (let i = 0; i < Math.min(batchSize, ordered.length); i += 1) {
      dailyBatch.push(ordered[(startIdx + i) % ordered.length]);
    }
  }

  return {
    isUrgencyPhase,
    isSingleDayFast,
    batchSize,
    phaseLabel: isSingleDayFast
      ? `⚡ 1 天快速排程模式：一次提供 ${dailyBatch.length} 張精選卡片（含住宿/早午晚全時段）`
      : isUrgencyPhase
      ? `前 30% 急迫性任務期（Day ${gameDay}/${totalGD}）：優先鎖定住宿、交通與搶票景點`
      : `中後期深度探索期（Day ${gameDay}/${totalGD}）：依錨點地理收斂・平衡三餐與夜間體驗`,
    filteredByAvoidCount,
    filteredDuplicateCount,
    totalRemainingCount: ordered.length,
    cards: dailyBatch,
    carouselGroupCards: ordered.filter((c) => c.carouselGroup === 'stay-pick'),
  };
}

export function computeLiveMeters(state, destination) {
  const baseStayAndFlight = state.tripDays * 2200 + 9500;
  const baseWalk = state.pace === 'intense' ? 4.8 : 2.8;

  let addedCost = 0;
  let addedWalk = 0;
  let mustCount = 0;
  let likeCount = 0;

  destination.cards.forEach((card) => {
    if (doesCardViolateAvoidTags(card, state.avoidTags)) return;
    const d = state.decisions[card.id];
    if (d === 'like' || d === 'must') {
      addedCost += card.costTWD;
      addedWalk += card.walkKm;
      if (d === 'must') mustCount += 1;
      else likeCount += 1;
    }
  });

  const totalTWD = baseStayAndFlight + addedCost;
  const avgDailyWalk = Number((baseWalk + addedWalk / Math.max(1, state.tripDays)).toFixed(1));
  const walkLimit = state.pace === 'intense' ? 11.5 : 7.5;
  const budgetLimit = state.tripDays * 6500;

  return {
    totalTWD,
    budgetRatio: Math.min(1, totalTWD / budgetLimit),
    avgDailyWalk,
    walkRatio: Math.min(1, avgDailyWalk / walkLimit),
    walkStatus: avgDailyWalk > walkLimit * 0.9 ? '偏高' : avgDailyWalk > walkLimit * 0.65 ? '適中' : '輕鬆',
    mustCount,
    likeCount,
  };
}

function getTripDateInfo(startDateStr, dayOffset) {
  const parts = String(startDateStr || '2026-12-12').split('-').map(Number);
  const base =
    parts.length === 3 && !parts.some(Number.isNaN)
      ? new Date(parts[0], parts[1] - 1, parts[2])
      : new Date(2026, 11, 12);
  const target = new Date(base.getTime());
  target.setDate(base.getDate() + dayOffset);

  const y = target.getFullYear();
  const m = String(target.getMonth() + 1).padStart(2, '0');
  const d = String(target.getDate()).padStart(2, '0');
  const weekday = target.getDay();
  return {
    dateStr: `${y}-${m}-${d}`,
    shortDate: `${m}/${d}`,
    weekday,
    weekdayLabel: WEEKDAY_NAMES[weekday],
  };
}

function getSlotTemplate(pace) {
  if (pace === 'intense') {
    return [
      { timeLabel: '09:00 早安出發', allowedSlots: ['morning', 'daytime'] },
      { timeLabel: '12:00 在地午餐', allowedSlots: ['lunch'] },
      { timeLabel: '14:30 午後探索', allowedSlots: ['daytime'] },
      { timeLabel: '17:00 日落時刻', allowedSlots: ['sunset', 'daytime'] },
      { timeLabel: '19:30 晚餐／夜間限定', allowedSlots: ['dinner', 'night'] },
    ];
  }
  return [
    { timeLabel: '10:00 晨間漫步', allowedSlots: ['morning', 'daytime'] },
    { timeLabel: '12:45 慢食午餐', allowedSlots: ['lunch', 'morning'] },
    { timeLabel: '15:45 午後／日落探索', allowedSlots: ['daytime', 'sunset'] },
    { timeLabel: '19:30 晚間餐飲／夜色體驗', allowedSlots: ['dinner', 'night'] },
  ];
}

function isCardCompatibleWithSlot(card, allowedSlots, dayWeekday, tripWeekdaysSet) {
  const slot = inferTimeSlot(card);
  if (!allowedSlots.includes(slot)) {
    return false;
  }

  const reqWeekdays = inferSpecificWeekdays(card);
  if (reqWeekdays) {
    // 若整趟行程根本不含該星期（例如沒有週五），自動過濾掉該週五限定卡
    const hasAnyMatchingDayInTrip = reqWeekdays.some((wd) => tripWeekdaysSet.has(wd));
    if (!hasAnyMatchingDayInTrip) return false;
    // 且必須排在對應的那一天
    if (!reqWeekdays.includes(dayWeekday)) return false;
  }
  return true;
}

function scoreCandidateForVersion(card, versionKey, dayClusterId, dayWeekday, decisions, variantSeed, index) {
  let score = 0;
  const d = decisions[card.id];
  if (d === 'must') score += 160;
  else if (d === 'like') score += 100;
  else if (d === 'skip') score -= 120;

  // 若符合特定星期（如週五夜間），大幅加權讓它精準排進週五晚上
  const reqWeekdays = inferSpecificWeekdays(card);
  if (reqWeekdays && reqWeekdays.includes(dayWeekday)) {
    score += 95;
  }

  // 地理分群順路加分
  const sameCluster = card.clusterId === dayClusterId;
  if (sameCluster) score += versionKey === 'C' ? 110 : 35;

  // 各風格版本專屬權重
  const slot = inferTimeSlot(card);
  if (versionKey === 'A') {
    // 方案 A：在地美食深度巡禮版
    if (card.category === 'food') score += 70;
    else if (card.category === 'cafe') score += 35;
    else if (slot === 'night' && card.theme === 'market') score += 45;
  } else if (versionKey === 'B') {
    // 方案 B：歷史文化與秘境探索版
    if (card.category === 'culture') score += 75;
    if (card.gpsStory) score += 35;
    if (slot === 'night' && card.category === 'culture') score += 55;
  } else if (versionKey === 'C') {
    // 方案 C：順路省時高效率版
    if (sameCluster) score += 60;
    if (card.walkKm <= 1.2) score += 25;
  } else if (versionKey === 'D') {
    // 方案 D：質感慢活與特色體驗版
    if (card.category === 'cafe') score += 65;
    if (card.category === 'nature' || card.category === 'festival') score += 55;
    if (slot === 'sunset') score += 45;
  }

  // 換一組推薦路線（variantSeed）的確定性微調排序
  if (variantSeed > 0) {
    const jitter = ((index * 17 + variantSeed * 29 + card.id.length * 13) % 42) - 18;
    score += jitter;
  }

  return score;
}

const VERSION_META = {
  A: {
    key: 'A',
    shortName: '在地美食版',
    title: '方案 A：在地美食深度巡禮版',
    subtitle: '優先串聯當地人高分老店、早市夜市與道地餐酒',
    color: '#0f766e',
  },
  B: {
    key: 'B',
    shortName: '歷史文化版',
    title: '方案 B：歷史文化與秘境探索版',
    subtitle: '主打博物館、千年古蹟、GPS 故事彩蛋與夜間特展',
    color: '#c2410c',
  },
  C: {
    key: 'C',
    shortName: '順路省時版',
    title: '方案 C：順路省時高效率版',
    subtitle: '嚴格鎖定每日單一地鐵步行生活圈，最少轉乘折返',
    color: '#1d4ed8',
  },
  D: {
    key: 'D',
    shortName: '質感慢活版',
    title: '方案 D：質感慢活與特色體驗版',
    subtitle: '結合獨立烘豆咖啡館、日落海濱與季節夜間體驗',
    color: '#7c3aed',
  },
};

export function generateMultiItineraries(state, destination) {
  const {
    decisions,
    pace,
    anchors,
    avoidTags,
    startDate,
    tripDays,
    routeVariantSeed = 0,
    customSlotsByVer = {},
  } = state;

  const eligibleCards = destination.cards.filter(
    (c) => !doesCardViolateAvoidTags(c, avoidTags)
  );

  const stayCard =
    eligibleCards.find((c) => c.category === 'stay' && (decisions[c.id] === 'like' || decisions[c.id] === 'must')) ||
    eligibleCards.find((c) => c.category === 'stay');

  const contentCards = eligibleCards.filter((c) => c.category !== 'stay' && c.category !== 'transit');
  const dayCount = Math.min(7, Math.max(2, Number(tripDays) || 5));
  const slotTemplate = getSlotTemplate(pace);

  // 預先計算整趟旅程包含哪些星期幾
  const dayDateInfos = Array.from({ length: dayCount }, (_, idx) => getTripDateInfo(startDate, idx));
  const tripWeekdaysSet = new Set(dayDateInfos.map((d) => d.weekday));

  const clusters = destination.clusters || [{ id: 'default', name: destination.city, line: '' }];

  const buildVersion = (versionKey) => {
    const meta = VERSION_META[versionKey];
    const customOverrides = customSlotsByVer[versionKey] || {};

    // 全域跨日已使用清單：嚴格確保同一景點不會重複出現在不同天！
    const globalUsedIds = new Set();
    const globalUsedNames = [];
    const days = [];

    const markUsed = (card) => {
      if (!card) return;
      globalUsedIds.add(card.id);
      globalUsedNames.push(card.name);
      if (card.localName) globalUsedNames.push(card.localName);
    };

    const isAlreadyUsedAnywhere = (card) => {
      if (!card) return true;
      if (globalUsedIds.has(card.id)) return true;
      return globalUsedNames.some(
        (used) => namesOverlap(used, card.name) || (card.localName && namesOverlap(used, card.localName))
      );
    };

    for (let d = 1; d <= dayCount; d += 1) {
      const dateInfo = dayDateInfos[d - 1];
      const dayCluster = clusters[(d - 1 + routeVariantSeed) % clusters.length];
      const daySlots = [];

      for (let s = 0; s < slotTemplate.length; s += 1) {
        const tmpl = slotTemplate[s];
        const slotKey = `${d}-${s}`;
        let picked = null;

        // 1. 若使用者手動從備案抽屜替換此時段
        if (customOverrides[slotKey]) {
          const manualCard = eligibleCards.find((c) => c.id === customOverrides[slotKey]);
          if (manualCard && !isAlreadyUsedAnywhere(manualCard)) {
            picked = manualCard;
          }
        }

        // 2. 嚴格篩選：未在任何一天出現 + 符合時段 + 符合星期限制
        if (!picked) {
          const candidates = contentCards.filter(
            (c) =>
              !isAlreadyUsedAnywhere(c) &&
              isCardCompatibleWithSlot(c, tmpl.allowedSlots, dateInfo.weekday, tripWeekdaysSet)
          );

          if (candidates.length > 0) {
            candidates.sort((a, b) => {
              const sa = scoreCandidateForVersion(a, versionKey, dayCluster.id, dateInfo.weekday, decisions, routeVariantSeed, s + d);
              const sb = scoreCandidateForVersion(b, versionKey, dayCluster.id, dateInfo.weekday, decisions, routeVariantSeed, s + d + 1);
              return sb - sa;
            });
            picked = candidates[0];
          }
        }

        // 3. 安全同邊界備援（仍嚴格禁止夜間進白天、或白天佔據夜間，且嚴禁跨日重複）
        if (!picked) {
          const safeSideSlots = tmpl.allowedSlots.some((x) => x === 'night' || x === 'dinner')
            ? ['dinner', 'night']
            : ['morning', 'daytime', 'lunch', 'sunset'];

          const fallbackCandidates = contentCards.filter(
            (c) =>
              !isAlreadyUsedAnywhere(c) &&
              isCardCompatibleWithSlot(c, safeSideSlots, dateInfo.weekday, tripWeekdaysSet)
          );
          if (fallbackCandidates.length > 0) {
            picked = fallbackCandidates[0];
          }
        }

        if (picked) {
          markUsed(picked);
          daySlots.push({
            slotKey,
            timeLabel: tmpl.timeLabel,
            allowedSlots: tmpl.allowedSlots,
            inferredTimeSlot: inferTimeSlot(picked),
            card: picked,
          });
        }
      }

      const dayAnchor = anchors[(d - 1) % Math.max(1, anchors.length)];
      days.push({
        day: d,
        dateLabel: `${dateInfo.shortDate} (${dateInfo.weekdayLabel})`,
        weekday: dateInfo.weekday,
        clusterId: dayCluster.id,
        themeTitle: `Day ${d}・${dayCluster.name}${dayAnchor ? `（主軸：${dayAnchor.name}）` : ''}`,
        slots: daySlots,
      });
    }

    // 所有未使用過且未忌口的景點歸入順路備案抽屜
    const backups = contentCards.filter((c) => !isAlreadyUsedAnywhere(c));

    const allSlots = days.flatMap((d) => d.slots);
    const totalWalk = Number(
      allSlots.reduce((acc, sl) => acc + (sl.card?.walkKm || 0.8), pace === 'intense' ? 4.2 : 2.6).toFixed(1)
    );
    const totalCost =
      allSlots.reduce((acc, sl) => acc + (sl.card?.costTWD || 300), 0) +
      (stayCard ? stayCard.costTWD * (dayCount - 1) : 12000) +
      8500;

    const cultureSlots = allSlots.filter(
      (sl) => sl.card?.category === 'culture' || sl.card?.gpsStory
    ).length;
    const cultureScore = Math.min(98, Math.round(58 + (cultureSlots / Math.max(1, allSlots.length)) * 55));
    const avgTransitMin = versionKey === 'C' ? 21 : versionKey === 'A' ? 27 : versionKey === 'D' ? 29 : 34;

    const budgetScore = Math.max(60, Math.min(96, Math.round(105 - totalCost / (dayCount * 1100))));
    const walkEase = Math.max(60, Math.min(96, Math.round(104 - (totalWalk / dayCount) * 3.8)));
    const transitEase = Math.max(62, Math.min(98, Math.round(115 - avgTransitMin * 1.1)));

    return {
      ...meta,
      days,
      backups,
      metrics: {
        costTWD: totalCost,
        totalWalkKm: totalWalk,
        avgDailyWalkKm: Number((totalWalk / dayCount).toFixed(1)),
        avgTransitMin,
        cultureScore,
      },
      radar: {
        budget: budgetScore,
        walkEase,
        transitEase,
        cultureDepth: cultureScore,
      },
    };
  };

  return {
    versions: {
      A: buildVersion('A'),
      B: buildVersion('B'),
      C: buildVersion('C'),
      D: buildVersion('D'),
    },
    stayCard,
  };
}

// 相容舊名稱匯出（供外部測試引用）
export const generateDualItineraries = (state, destination) => {
  const multi = generateMultiItineraries(state, destination);
  return {
    A: multi.versions.A,
    B: multi.versions.B,
    C: multi.versions.C,
    D: multi.versions.D,
    stayCard: multi.stayCard,
  };
};

export function evaluateCoopVotes(cards, userDecisions, partnerDecisions) {
  const consensus = [];
  const conflicts = [];
  const pending = [];

  cards.forEach((card) => {
    const u = userDecisions[card.id];
    const p = partnerDecisions[card.id];
    if (!u) {
      pending.push({ card, partnerVote: p });
      return;
    }
    const uYes = u === 'like' || u === 'must';
    const pYes = p === 'like' || p === 'must';

    if (uYes && pYes) {
      consensus.push({ card, userVote: u, partnerVote: p });
    } else if (uYes !== pYes) {
      conflicts.push({
        card,
        userVote: u,
        partnerVote: p,
        compromiseHint:
          card.category === 'food'
            ? '折衷建議：改為「外帶分享」或保留在同區備案抽屜，不佔用正餐時段。'
            : '折衷建議：縮短停留至 35 分鐘，旁邊步行 4 分鐘即有對方喜歡的咖啡廳！',
      });
    }
  });

  return { consensus, conflicts, pending };
}
