import { resolveDestination, isBuiltInCuratedQuery } from '../data/globalDestinationGenerator.js';
import { GeminiDestinationService } from '../services/geminiDestinationService.js';
import { doesCardViolateAvoidTags, isCardDuplicateOfAnchorsOrDecided } from '../utils/avoidanceFilter.js';

const STORAGE_KEY = 'microtrip_global_state_v5';

function sameTags(a = [], b = []) {
  return [...a].sort().join(',') === [...b].sort().join(',');
}

function createInitialState(destinationQuery = '法國巴黎', preservePrefs = null) {
  const dest = resolveDestination(destinationQuery);
  const avoidTags = preservePrefs?.avoidTags ?? ['noBeef'];
  const likeTags = preservePrefs?.likeTags ?? ['food', 'culture', 'cafe'];
  const initialAnchors = dest.suggestedAnchors.filter((a) => a.mustSee);

  const partnerDecisions = {};
  dest.cards.forEach((c, idx) => {
    if (doesCardViolateAvoidTags(c, avoidTags)) return;
    if (idx % 3 === 0) partnerDecisions[c.id] = 'must';
    else if (idx % 4 === 1) partnerDecisions[c.id] = 'skip';
    else partnerDecisions[c.id] = 'like';
  });

  const totalGD = preservePrefs?.totalGameDays ?? dest.defaultGameDays;

  return {
    activeTab: preservePrefs?.activeTab ?? 'onboarding',
    destinationQuery: destinationQuery.trim() || `${dest.country}${dest.city}`,
    destinationId: dest.id,
    aiLoadingCity: null,
    aiLastError: null,
    tripDays: preservePrefs?.tripDays ?? dest.defaultDays,
    startDate: preservePrefs?.startDate ?? dest.defaultStartDate,
    endDate: preservePrefs?.endDate ?? dest.defaultEndDate,
    totalGameDays: totalGD,
    gameDay: totalGD === 1 ? 1 : 2,
    pace: preservePrefs?.pace ?? 'slow',
    likeTags,
    avoidTags,
    anchors: initialAnchors,
    standbyAnchors: dest.suggestedAnchors.filter((a) => !a.mustSee).slice(0, 1),

    // Stage 2 state
    decisions: {},
    deckRotateOffset: 0,
    swipeMode: 'deck',
    coopEnabled: false,
    partnerDecisions,
    streakMissedDays: 0,
    categoryWeights: {
      stay: 1.0,
      transit: 1.0,
      food: 1.0,
      culture: 1.0,
      cafe: 1.0,
      shopping: 1.0,
      nature: 1.0,
      festival: 1.0,
    },
    consecutiveSkips: {},

    // Stage 3 state (4 套多版本智慧行程 + 換一組路線種子)
    selectedVersion: 'A',
    activeItineraryDay: 1,
    routeVariantSeed: 0,
    customSlotsByVer: { A: {}, B: {}, C: {}, D: {} },
    weatherStage: 'early',
    checkedPackingIds: {},
    unlockedGpsIds: {},
  };
}

class Store {
  constructor() {
    this.state = this.load();
    this.listeners = new Set();
  }

  getActiveDestination() {
    return resolveDestination(this.state.destinationQuery);
  }

  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.destinationQuery) {
          return { ...createInitialState(parsed.destinationQuery), ...parsed, aiLoadingCity: null };
        }
      }
    } catch (_) {
      // Ignore storage failures
    }
    return createInitialState('法國巴黎');
  }

  save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch (_) {
      // Ignore
    }
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  notify() {
    this.save();
    this.listeners.forEach((fn) => fn(this.state));
  }

  setState(updater) {
    const patch = typeof updater === 'function' ? updater(this.state) : updater;
    this.state = { ...this.state, ...patch };
    this.notify();
  }

  setDestinationQuery(query) {
    const clean = (query || '').trim();
    if (!clean) return;
    const fresh = createInitialState(clean, {
      activeTab: this.state.activeTab,
      pace: this.state.pace,
      tripDays: this.state.tripDays,
      startDate: this.state.startDate,
      endDate: this.state.endDate,
      totalGameDays: this.state.totalGameDays,
      likeTags: this.state.likeTags,
      avoidTags: this.state.avoidTags,
    });
    this.state = fresh;
    this.notify();
  }

  async applyDestinationWithAI(query, { forceRefresh = false } = {}) {
    const clean = (query || '').trim();
    if (!clean) return { mode: 'invalid' };

    const isSameCity = clean.toLowerCase() === (this.state.destinationQuery || '').trim().toLowerCase();

    if (isBuiltInCuratedQuery(clean)) {
      this.setDestinationQuery(clean);
      return { mode: 'curated', dest: this.getActiveDestination() };
    }

    if (forceRefresh) {
      GeminiDestinationService.clearCityCache(clean);
    }

    const cached = GeminiDestinationService.getCachedCity(clean);
    if (cached) {
      if (sameTags(cached.appliedAvoidTags || [], this.state.avoidTags)) {
        this.setDestinationQuery(clean);
        return { mode: 'ai_cached', dest: this.getActiveDestination() };
      }
      GeminiDestinationService.clearCityCache(clean);
    }

    const apiKey = GeminiDestinationService.getApiKey();
    if (!apiKey) {
      this.setDestinationQuery(clean);
      return { mode: 'fallback_no_key', dest: this.getActiveDestination() };
    }

    const excludedNames = [];
    if (isSameCity) {
      const currentDest = this.getActiveDestination();
      (this.state.anchors || []).forEach((a) => {
        if (a.name) excludedNames.push(a.name);
        if (a.localName) excludedNames.push(a.localName);
      });
      currentDest.cards.forEach((c) => {
        if (this.state.decisions[c.id]) {
          excludedNames.push(c.name);
          if (c.localName) excludedNames.push(c.localName);
        }
      });
    }

    this.setState({ aiLoadingCity: clean, aiLastError: null });
    try {
      await GeminiDestinationService.generateCityData(clean, apiKey, {
        avoidTags: this.state.avoidTags,
        likeTags: this.state.likeTags,
        excludedNames,
      });
      this.setDestinationQuery(clean);
      return { mode: 'ai_live', dest: this.getActiveDestination() };
    } catch (err) {
      this.setDestinationQuery(clean);
      this.setState({ aiLastError: err.message || 'API 呼叫失敗' });
      return { mode: 'fallback_error', error: err.message, dest: this.getActiveDestination() };
    }
  }

  updateAvoidTags(nextAvoidTags) {
    const dest = this.getActiveDestination();
    GeminiDestinationService.clearCityCache(this.state.destinationQuery);

    const nextDecisions = { ...this.state.decisions };
    Object.keys(nextDecisions).forEach((cardId) => {
      const card = dest.cards.find((c) => c.id === cardId);
      if (card && doesCardViolateAvoidTags(card, nextAvoidTags)) {
        delete nextDecisions[cardId];
      }
    });

    const nextCustomByVer = {};
    Object.entries(this.state.customSlotsByVer || {}).forEach(([ver, slots]) => {
      const out = {};
      Object.entries(slots || {}).forEach(([k, cardId]) => {
        const card = dest.cards.find((c) => c.id === cardId);
        if (!card || !doesCardViolateAvoidTags(card, nextAvoidTags)) {
          out[k] = cardId;
        }
      });
      nextCustomByVer[ver] = out;
    });

    this.setState({
      avoidTags: nextAvoidTags,
      decisions: nextDecisions,
      customSlotsByVer: nextCustomByVer,
    });

    return {
      needsAIRefresh: !isBuiltInCuratedQuery(this.state.destinationQuery) && !!GeminiDestinationService.getApiKey(),
    };
  }

  rotateSwipeBatch() {
    this.setState({ deckRotateOffset: (this.state.deckRotateOffset || 0) + 1 });
  }

  shuffleItineraryVariant() {
    this.setState({
      routeVariantSeed: (this.state.routeVariantSeed || 0) + 1,
      customSlotsByVer: { A: {}, B: {}, C: {}, D: {} },
    });
  }

  resetDemo(query = this.state.destinationQuery) {
    GeminiDestinationService.clearCityCache(query);
    this.state = createInitialState(query);
    this.notify();
  }

  recordSwipe(card, action) {
    const nextDecisions = { ...this.state.decisions, [card.id]: action };
    const nextConsecutive = { ...this.state.consecutiveSkips };
    const nextWeights = { ...this.state.categoryWeights };
    let weightNotice = null;

    if (action === 'skip') {
      const count = (nextConsecutive[card.category] || 0) + 1;
      nextConsecutive[card.category] = count;
      if (count >= 2) {
        nextWeights[card.category] = Math.max(0.25, Number(((nextWeights[card.category] || 1) - 0.35).toFixed(2)));
        weightNotice = `偵測到連續跳過「${card.category}」類型，已自動降低該類別權重並維持三餐與留白平衡`;
      }
    } else {
      nextConsecutive[card.category] = 0;
      nextWeights[card.category] = Math.min(1.4, Number(((nextWeights[card.category] || 1) + 0.1).toFixed(2)));
    }

    this.setState({
      decisions: nextDecisions,
      consecutiveSkips: nextConsecutive,
      categoryWeights: nextWeights,
    });

    return { weightNotice };
  }

  autoPilotMissedDays(destination) {
    const nextDecisions = { ...this.state.decisions };
    let pickedCount = 0;

    destination.cards.forEach((card) => {
      if (doesCardViolateAvoidTags(card, this.state.avoidTags)) return;
      if (isCardDuplicateOfAnchorsOrDecided(card, this.state.anchors, nextDecisions, destination.cards)) return;
      if (pickedCount >= 6) return;

      const matchesLike = this.state.likeTags.includes(card.category) || card.urgency === 'high';
      nextDecisions[card.id] = matchesLike ? 'like' : 'skip';
      pickedCount += 1;
    });

    this.setState({
      decisions: nextDecisions,
      streakMissedDays: 0,
      gameDay: Math.min(this.state.totalGameDays, this.state.gameDay + 2),
    });

    return pickedCount;
  }
}

export const store = new Store();
