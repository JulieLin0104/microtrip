import { inferTimeSlot } from '../data/destinations/cardFactory.js';
import { TravelAIService } from '../services/apiInterfaces.js';
import { buildDailySwipeDeck, computeLiveMeters, evaluateCoopVotes } from '../utils/plannerEngine.js';
import { renderCardHeroSVG } from '../utils/cardArt.js';

let localFlipped = false;
let localRawExpanded = false;

const SLOT_BADGE_MAP = {
  morning: '🌅 早晨 08:00–11:30',
  daytime: '☀️ 日間 09:30–17:30',
  lunch: '🍽️ 午餐 11:30–14:00',
  sunset: '🌇 日落 16:30–18:30',
  dinner: '🍷 晚餐 18:00–20:30',
  night: '🌙 夜間 19:00+',
};

export async function renderSwipeView(container, state, store, showToast, openModal) {
  const dest = store.getActiveDestination();
  const deckInfo = buildDailySwipeDeck(state, dest);
  const meters = computeLiveMeters(state, dest);
  const aiMeta = await TravelAIService.fetchDailyPreCachedDeck({
    destination: dest,
    gameDay: state.gameDay,
    totalGameDays: state.totalGameDays,
    pace: state.pace,
    anchors: state.anchors,
    avoidTags: state.avoidTags,
    categoryWeights: state.categoryWeights,
  });

  const cards = deckInfo.cards;
  const currentCard = cards[0] || null;

  const coopReport = state.coopEnabled
    ? evaluateCoopVotes(dest.cards, state.decisions, state.partnerDecisions)
    : null;

  container.innerHTML = `
    <div class="stack-sm">
      <!-- 即時數值條：預估總預算 & 每日步行強度 -->
      <div class="live-gauges">
        <div class="gauge-pill">
          <div class="gauge-label-row">
            <span>💰 預估總預算</span>
            <span class="gauge-val">NT$ ${meters.totalTWD.toLocaleString()}</span>
          </div>
          <div class="gauge-bar">
            <div class="gauge-bar-fill" style="width:${Math.round(meters.budgetRatio * 100)}%;background:linear-gradient(90deg,#0ea5a4,#0284c7);"></div>
          </div>
        </div>
        <div class="gauge-pill">
          <div class="gauge-label-row">
            <span>👟 日均步行強度</span>
            <span class="gauge-val">${meters.avgDailyWalk} km (${meters.walkStatus})</span>
          </div>
          <div class="gauge-bar">
            <div class="gauge-bar-fill" style="width:${Math.round(meters.walkRatio * 100)}%;background:${
              meters.walkRatio > 0.85 ? '#f97316' : '#10b981'
            };"></div>
          </div>
        </div>
      </div>

      <!-- 多源在地化 AI 快取 & 動態排序任務列 -->
      <div class="mission-bar">
        <div class="mission-top">
          <span class="cache-badge">${
            dest.isAIGenerated
              ? '🤖 Gemini AI 即時生成・已快取'
              : dest.isFallbackTemplate
              ? '🧩 通用模板（填 Gemini Key 可即時 AI 生成）'
              : `⚡ ${dest.languageName}多源預先快取・零延遲`
          }</span>
          <div class="row-wrap" style="gap:4px;">
            <button type="button" class="mini-btn" id="prevDayBtn" style="background:rgba(255,255,255,0.14);color:#fff;">◀</button>
            <span style="font-weight:800;">Day ${state.gameDay} / ${state.totalGameDays}</span>
            <button type="button" class="mini-btn" id="nextDayBtn" style="background:rgba(255,255,255,0.14);color:#fff;">▶</button>
          </div>
        </div>
        <div class="mission-desc">
          <span>${deckInfo.phaseLabel}</span>
        </div>
        <div class="mission-sub">
          🔍 ${aiMeta.searchQueries[0]} ・ 候選池尚餘 ${deckInfo.totalRemainingCount} 張${
            deckInfo.filteredByAvoidCount > 0 ? ` ・ 忌口攔截 ${deckInfo.filteredByAvoidCount} 筆` : ''
          }${deckInfo.filteredDuplicateCount > 0 ? ` ・ 已去重 ${deckInfo.filteredDuplicateCount} 筆已選/錨點` : ''}
        </div>
      </div>

      <!-- 模式切換 + 斷簽補救 + 旅伴盲投 -->
      <div class="row-between" style="flex-wrap:wrap;gap:6px;">
        <div class="row-wrap" style="gap:5px;">
          <button type="button" class="pill-btn ${state.swipeMode === 'deck' ? 'active' : ''}" id="modeDeckBtn">🃏 單卡滑動</button>
          <button type="button" class="pill-btn ${state.swipeMode === 'carousel' ? 'active' : ''}" id="modeCarouselBtn">↔️ 多選橫滑鎖定</button>
        </div>
        <div class="row-wrap" style="gap:5px;">
          <button type="button" class="pill-btn ${state.coopEnabled ? 'active' : ''}" id="coopToggleBtn">👥 旅伴盲投</button>
          <button type="button" class="pill-btn" id="streakRescueBtn">🩹 斷簽補救</button>
        </div>
      </div>

      ${
        state.coopEnabled && coopReport
          ? `<div class="section-card" style="padding:10px 12px;margin-bottom:2px;background:#f8fafc;">
               <div class="row-between" style="margin-bottom:6px;">
                 <strong style="font-size:12px;">👥 與旅伴 Momo 非同步盲投即時比對</strong>
                 <button type="button" class="mini-btn primary" id="openCoopDetailBtn">查看衝突與折衷 (${coopReport.conflicts.length})</button>
               </div>
               <div style="font-size:11.5px;color:var(--text-secondary);">
                 💚 雙方共識自動鎖定 <strong>${coopReport.consensus.length}</strong> 項 ・ ⚡ 意見分歧 <strong>${coopReport.conflicts.length}</strong> 項
               </div>
             </div>`
          : ''
      }

      <!-- 主要互動區：單卡滑動 OR 多選橫向瀏覽 -->
      ${
        state.swipeMode === 'carousel'
          ? renderCarouselMode(cards, state)
          : renderDeckMode(currentCard, cards.length, deckInfo.totalRemainingCount, state)
      }

      <!-- 換一批 / 載入更多推薦卡片 -->
      ${
        deckInfo.totalRemainingCount > 1
          ? `<button type="button" class="mini-btn" id="rotateBatchBtn" style="width:100%;padding:10px;border:1px solid var(--border-light);background:var(--bg-surface);font-size:12.5px;">
               🔄 換一批／載入更多推薦卡片（尚有 ${deckInfo.totalRemainingCount} 張未滑）
             </button>`
          : ''
      }

      <!-- 進入 Stage 3 按鈕 -->
      <button type="button" class="primary-cta" id="finishToCompareBtn" style="margin-top:2px;">
        <span>✨ 產生 ${dest.city} 4 套智慧行程推薦對比（已選 ${meters.likeCount + meters.mustCount} 項）</span>
        <span>→</span>
      </button>
    </div>
  `;

  bindSwipeEvents(container, state, store, dest, cards, currentCard, coopReport, showToast, openModal);
}

function renderCardContent(card, state, isFlipped, isRawExpanded) {
  const slotBadge = SLOT_BADGE_MAP[inferTimeSlot(card)] || '☀️ 日間';

  if (isFlipped) {
    return `
      <div class="card-hero" style="height:110px;">
        ${renderCardHeroSVG(card.theme)}
        <div class="card-hero-overlay"></div>
        <div class="card-hero-top">
          <span class="geo-link-tag">📖 深度故事與當地實評</span>
          <button type="button" class="flip-hint-btn" data-flip-toggle="1">↩ 返回正面滑卡</button>
        </div>
        <div class="card-hero-bottom">
          <h3 class="card-title" style="font-size:17px;">${card.name}</h3>
          <div class="card-local-name">${card.localName}</div>
        </div>
      </div>

      <div class="card-body">
        <div class="culture-box">
          <strong>🏛️ 歷史文化完整故事：</strong><br/>
          ${card.historyFull}
        </div>

        <div class="review-summary-box">
          <strong style="font-size:12px;">🗣️ 當地人原文評論與翻譯（多源檢索）：</strong>
          ${card.reviews.originals
            .map(
              (r) => `
            <div style="padding:6px 0;border-bottom:1px dashed var(--border-light);">
              <div style="font-size:10.5px;font-weight:800;color:var(--source-text);">${r.platform} ・ ${r.author}</div>
              <div style="font-size:11px;color:var(--text-muted);margin:2px 0;">「${r.raw}」</div>
              <div style="font-size:11.5px;color:var(--text-primary);font-weight:600;">➜ ${r.translated}</div>
            </div>`
            )
            .join('')}
        </div>

        <div class="alert-banner info">
          <span>📌</span>
          <span><strong>預約與到訪攻略：</strong>${card.bookingBadge} — ${card.bookingNote}</span>
        </div>

        <div class="card-meta-strip">
          <span>${slotBadge}</span>
          <span>NT$${card.costTWD}</span>
          <span>步行 ${card.walkKm} km</span>
        </div>
      </div>
    `;
  }

  return `
    <div class="card-hero">
      ${renderCardHeroSVG(card.theme)}
      <div class="card-hero-overlay"></div>
      <div class="card-hero-top">
        <span class="geo-link-tag">📍 ${card.geoConvergenceNote}</span>
        <button type="button" class="flip-hint-btn" data-flip-toggle="1">🔄 翻面故事/詳情</button>
      </div>
      <div class="card-hero-bottom">
        <h3 class="card-title">${card.name}</h3>
        <div class="card-local-name">${card.localName}</div>
      </div>
    </div>

    <div class="card-body">
      <div class="tag-row">
        <span class="tag tag-culture">${slotBadge}</span>
        ${card.sourceTags.map((t) => `<span class="tag tag-source">${t}</span>`).join('')}
        ${card.seasonalTag ? `<span class="tag tag-season">🌸 ${card.seasonalTag}</span>` : ''}
      </div>

      <div class="tag-row">
        ${card.warnings
          .map((w) => `<span class="tag ${w.level === 'red' ? 'tag-red' : 'tag-amber'}">${w.text}</span>`)
          .join('')}
      </div>

      <div class="culture-box">
        <strong>✨ 文化／歷史亮點：</strong>${card.historyOneLiner}
      </div>

      <div class="review-summary-box">
        <div class="review-line"><span>👍</span><span>${card.reviews.pros}</span></div>
        <div class="review-line"><span>💬</span><span>${card.reviews.cons}</span></div>
        <div class="row-between" style="margin-top:2px;">
          <span style="font-size:10.5px;color:var(--text-muted);">${card.bookingBadge}</span>
          <button type="button" class="mini-btn primary" data-raw-toggle="1">
            ${isRawExpanded ? '收合原文翻譯 ▲' : '展開原文翻譯 ▼'}
          </button>
        </div>
        ${
          isRawExpanded && card.reviews.originals[0]
            ? `<div class="review-raw-box">
                 <div><strong>[${card.reviews.originals[0].platform}] 原文：</strong>${card.reviews.originals[0].raw}</div>
                 <div style="margin-top:2px;color:var(--text-primary);"><strong>翻譯：</strong>${card.reviews.originals[0].translated}</div>
               </div>`
            : ''
        }
      </div>

      <div class="card-meta-strip">
        <span>💰 約 NT$${card.costTWD}</span>
        <span>⏱️ 停留 ${card.durationMin} 分</span>
        <span>👟 步行 ${card.walkKm} km</span>
      </div>
    </div>
  `;
}

function renderDeckMode(currentCard, batchCount, totalRemainingCount, state) {
  if (!currentCard) {
    return `
      <div class="section-card" style="text-align:center;padding:28px 16px;">
        <div style="font-size:34px;">🎉</div>
        <h3 style="margin:8px 0 4px;">本城市所有候選卡片已全部滑完！</h3>
        <p style="font-size:12.5px;color:var(--text-secondary);margin:0 0 10px;">
          已嚴格排除初始必去錨點、已選擇／已跳過景點與忌口項目。
        </p>
        <div style="font-size:11.5px;color:var(--text-muted);">
          請點擊下方按鈕查看系統為你量身打造的 4 套智慧推薦路線！
        </div>
      </div>
    `;
  }

  return `
    <div class="row-between" style="font-size:11px;color:var(--text-muted);padding:0 4px;">
      <span>← 左滑跳過</span>
      <span>本輪第 1 / ${batchCount} 張（剩餘 ${totalRemainingCount}） ・ ↑ 上滑必排</span>
      <span>右滑想去 →</span>
    </div>

    <div class="deck-stage">
      <div class="swipe-card-shell" id="activeSwipeCard">
        <div class="swipe-stamp stamp-like" id="stampLike">想去 ♥</div>
        <div class="swipe-stamp stamp-skip" id="stampSkip">跳過 ✕</div>
        <div class="swipe-stamp stamp-must" id="stampMust">超想去 ★</div>
        ${renderCardContent(currentCard, state, localFlipped, localRawExpanded)}
      </div>
    </div>

    <div class="swipe-actions">
      <button type="button" class="act-circle skip" id="btnSwipeSkip" title="左滑跳過">✕</button>
      <button type="button" class="act-circle sm" id="btnFlipCard" title="翻面看故事">🔄</button>
      <button type="button" class="act-circle must" id="btnSwipeMust" title="上滑超想去">★</button>
      <button type="button" class="act-circle like" id="btnSwipeLike" title="右滑想去">♥</button>
    </div>
  `;
}

function renderCarouselMode(cards, state) {
  if (!cards || cards.length === 0) {
    return renderDeckMode(null, 0, 0, state);
  }
  return `
    <div style="font-size:11.5px;color:var(--text-muted);margin-bottom:4px;">
      ↔️ 左右橫向瀏覽多個選項（不限 A/B 二選一），點擊按鈕直接鎖定：
    </div>
    <div class="carousel-track">
      ${cards
        .map((c) => {
          return `
          <div class="carousel-item">
            <div class="swipe-card-shell">
              ${renderCardContent(c, state, false, false)}
              <div style="padding:0 13px 13px;display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;">
                <button type="button" class="mini-btn" data-pick-id="${c.id}" data-pick-act="skip" style="padding:8px;">✕ 跳過</button>
                <button type="button" class="mini-btn primary" data-pick-id="${c.id}" data-pick-act="like" style="padding:8px;">♥ 想去</button>
                <button type="button" class="mini-btn" data-pick-id="${c.id}" data-pick-act="must" style="padding:8px;background:#fef3c7;color:#b45309;">★ 必排</button>
              </div>
            </div>
          </div>`;
        })
        .join('')}
    </div>
  `;
}

function bindSwipeEvents(container, state, store, dest, cards, currentCard, coopReport, showToast, openModal) {
  const triggerDecision = (action, card = currentCard) => {
    if (!card) return;
    localFlipped = false;
    localRawExpanded = false;
    const { weightNotice } = store.recordSwipe(card, action);

    const actionLabels = {
      like: `♥ 已加入「${card.name}」`,
      must: `★ 必排鎖定「${card.name}」！`,
      skip: `跳過「${card.name}」`,
    };
    showToast(weightNotice || actionLabels[action]);
  };

  container.querySelector('#rotateBatchBtn')?.addEventListener('click', () => {
    localFlipped = false;
    localRawExpanded = false;
    store.rotateSwipeBatch();
    showToast('🔄 已為你換上新一批推薦景點卡片！');
  });

  container.querySelector('#prevDayBtn')?.addEventListener('click', () => {
    localFlipped = false;
    localRawExpanded = false;
    store.setState({ gameDay: Math.max(1, state.gameDay - 1) });
  });

  container.querySelector('#nextDayBtn')?.addEventListener('click', () => {
    localFlipped = false;
    localRawExpanded = false;
    store.setState({ gameDay: Math.min(state.totalGameDays, state.gameDay + 1) });
  });

  container.querySelector('#modeDeckBtn')?.addEventListener('click', () => {
    store.setState({ swipeMode: 'deck' });
  });

  container.querySelector('#modeCarouselBtn')?.addEventListener('click', () => {
    store.setState({ swipeMode: 'carousel' });
  });

  container.querySelector('#coopToggleBtn')?.addEventListener('click', () => {
    store.setState({ coopEnabled: !state.coopEnabled });
    showToast(!state.coopEnabled ? '已開啟「多人非同步盲投」比對旅伴 Momo 選擇' : '已切換回單人規劃');
  });

  container.querySelector('#openCoopDetailBtn')?.addEventListener('click', () => {
    if (!coopReport) return;
    openModal(`
      <div class="row-between" style="margin-bottom:10px;">
        <h3 style="margin:0;font-size:16px;">👥 旅伴盲投共識與衝突折衷</h3>
        <button type="button" class="mini-btn" data-close-modal="1">關閉</button>
      </div>
      <div class="stack-sm">
        <div class="alert-banner success">
          <span>💚</span>
          <span><strong>共識自動鎖定（${coopReport.consensus.length} 項）：</strong>${
            coopReport.consensus.map((x) => x.card.name).join('、') || '尚無'
          }</span>
        </div>
        ${
          coopReport.conflicts.length === 0
            ? '<div class="section-card">目前沒有任何分歧項目！</div>'
            : coopReport.conflicts
                .map(
                  (cf) => `
              <div class="section-card" style="margin-bottom:4px;">
                <div class="row-between">
                  <strong style="font-size:13px;">⚡ ${cf.card.name}</strong>
                  <span class="tag tag-amber">你: ${cf.userVote === 'skip' ? '跳過' : '想去'} vs Momo: ${cf.partnerVote === 'skip' ? '跳過' : '超想去'}</span>
                </div>
                <p style="font-size:12px;color:var(--text-secondary);margin:6px 0;">${cf.compromiseHint}</p>
                <div class="row-wrap">
                  <button type="button" class="mini-btn primary" data-resolve-id="${cf.card.id}" data-resolve-act="like">接受折衷並納入</button>
                  <button type="button" class="mini-btn" data-resolve-id="${cf.card.id}" data-resolve-act="skip">先放備案抽屜</button>
                </div>
              </div>`
                )
                .join('')
        }
      </div>
    `, (modalEl) => {
      modalEl.querySelectorAll('[data-resolve-id]').forEach((b) => {
        b.addEventListener('click', () => {
          const targetCard = dest.cards.find((c) => c.id === b.dataset.resolveId);
          if (targetCard) store.recordSwipe(targetCard, b.dataset.resolveAct);
          modalEl.close();
          showToast('已協調並更新雙方共識結果！');
        });
      });
    });
  });

  container.querySelector('#streakRescueBtn')?.addEventListener('click', () => {
    openModal(`
      <div class="row-between" style="margin-bottom:10px;">
        <h3 style="margin:0;font-size:16px;">🩹 斷簽補救機制（模擬漏滑 3 天）</h3>
        <button type="button" class="mini-btn" data-close-modal="1">取消</button>
      </div>
      <p style="font-size:12.5px;color:var(--text-secondary);margin:0 0 12px;">
        忙碌漏掉幾天沒開啟 App 也沒關係！請選擇補救方式：
      </p>
      <div class="stack-sm">
        <button type="button" class="section-card" id="catchupManualBtn" style="text-align:left;cursor:pointer;margin-bottom:0;">
          <strong style="font-size:13.5px;">⚡ 補進度模式（一次補滑精選卡片）</strong>
          <div style="font-size:11.5px;color:var(--text-muted);margin-top:3px;">切換至橫向快速瀏覽模式，1 分鐘一次補齊錯過的關鍵卡片。</div>
        </button>
        <button type="button" class="section-card" id="catchupAutoBtn" style="text-align:left;cursor:pointer;border-color:var(--brand-primary);background:var(--brand-primary-soft);margin-bottom:0;">
          <strong style="font-size:13.5px;color:var(--brand-primary-dark);">🤖 AI 自動託管代選（依過往喜好與忌口）</strong>
          <div style="font-size:11.5px;color:var(--text-secondary);margin-top:3px;">系統依你的喜好標籤與避雷條件自動代選，稍後仍可在備案調整。</div>
        </button>
      </div>
    `, (modalEl) => {
      modalEl.querySelector('#catchupManualBtn').addEventListener('click', () => {
        store.setState({ swipeMode: 'carousel' });
        modalEl.close();
        showToast('已進入補進度模式！可一次橫向補選所有漏掉卡片');
      });
      modalEl.querySelector('#catchupAutoBtn').addEventListener('click', () => {
        const count = store.autoPilotMissedDays(dest);
        modalEl.close();
        showToast(`🤖 AI 託管完成！已依偏好幫你補齊 ${count} 項規劃並推進進度`);
      });
    });
  });

  container.querySelectorAll('[data-flip-toggle]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      localFlipped = !localFlipped;
      renderSwipeView(container, store.state, store, showToast, openModal);
    });
  });

  container.querySelector('#btnFlipCard')?.addEventListener('click', () => {
    localFlipped = !localFlipped;
    renderSwipeView(container, store.state, store, showToast, openModal);
  });

  container.querySelectorAll('[data-raw-toggle]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      localRawExpanded = !localRawExpanded;
      renderSwipeView(container, store.state, store, showToast, openModal);
    });
  });

  container.querySelector('#btnSwipeSkip')?.addEventListener('click', () => triggerDecision('skip'));
  container.querySelector('#btnSwipeLike')?.addEventListener('click', () => triggerDecision('like'));
  container.querySelector('#btnSwipeMust')?.addEventListener('click', () => triggerDecision('must'));

  container.querySelectorAll('[data-pick-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = dest.cards.find((c) => c.id === btn.dataset.pickId);
      if (target) triggerDecision(btn.dataset.pickAct, target);
    });
  });

  // Pointer drag gesture for smooth instant swipe
  const cardEl = container.querySelector('#activeSwipeCard');
  if (cardEl && currentCard) {
    let startX = 0;
    let startY = 0;
    let dx = 0;
    let dy = 0;
    let dragging = false;

    const stampLike = container.querySelector('#stampLike');
    const stampSkip = container.querySelector('#stampSkip');
    const stampMust = container.querySelector('#stampMust');

    cardEl.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      dragging = true;
      startX = e.clientX;
      startY = e.clientY;
      dx = 0;
      dy = 0;
      cardEl.classList.add('dragging');
      cardEl.setPointerCapture(e.pointerId);
    });

    cardEl.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      dx = e.clientX - startX;
      dy = e.clientY - startY;
      const rot = dx * 0.05;
      cardEl.style.transform = `translate3d(${dx}px, ${dy}px, 0) rotate(${rot}deg)`;

      stampLike.style.opacity = dx > 25 ? Math.min(1, (dx - 25) / 65) : 0;
      stampSkip.style.opacity = dx < -25 ? Math.min(1, (-dx - 25) / 65) : 0;
      stampMust.style.opacity = dy < -30 && Math.abs(dx) < 55 ? Math.min(1, (-dy - 30) / 60) : 0;
    });

    const endDrag = () => {
      if (!dragging) return;
      dragging = false;
      cardEl.classList.remove('dragging');

      if (dy < -85 && Math.abs(dx) < 70) {
        cardEl.style.transform = 'translate3d(0, -340px, 0)';
        cardEl.style.opacity = '0';
        setTimeout(() => triggerDecision('must'), 160);
      } else if (dx > 85) {
        cardEl.style.transform = 'translate3d(380px, 24px, 0) rotate(18deg)';
        cardEl.style.opacity = '0';
        setTimeout(() => triggerDecision('like'), 160);
      } else if (dx < -85) {
        cardEl.style.transform = 'translate3d(-380px, 24px, 0) rotate(-18deg)';
        cardEl.style.opacity = '0';
        setTimeout(() => triggerDecision('skip'), 160);
      } else {
        cardEl.style.transform = '';
        stampLike.style.opacity = 0;
        stampSkip.style.opacity = 0;
        stampMust.style.opacity = 0;
      }
    };

    cardEl.addEventListener('pointerup', endDrag);
    cardEl.addEventListener('pointercancel', endDrag);
  }

  container.querySelector('#finishToCompareBtn')?.addEventListener('click', () => {
    store.setState({ activeTab: 'compare' });
  });
}
