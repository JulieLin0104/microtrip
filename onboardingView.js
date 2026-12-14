import { PREFERENCE_TAGS, AVOID_TAGS } from '../data/destinations/index.js';
import { GLOBAL_QUICK_RECOMMENDATIONS } from '../data/globalDestinationGenerator.js';
import { GeminiDestinationService } from '../services/geminiDestinationService.js';
import { computeTripLoad, groupAnchorsByCluster } from '../utils/plannerEngine.js';

export function renderOnboardingView(container, state, store, showToast) {
  const dest = store.getActiveDestination();
  const load = computeTripLoad(state.tripDays, state.pace, state.anchors);
  const groupedAnchors = groupAnchorsByCluster(state.anchors, dest.clusters);
  const savedApiKey = GeminiDestinationService.getApiKey();

  const sourceModeBadge = dest.isAIGenerated
    ? '🤖 Gemini API 即時生成真實在地資料'
    : dest.isCuratedRealCity
    ? `✨ 內建真實城市庫（${dest.cards.length} 筆景點）`
    : '🧩 通用模板（未串接即時 AI）';

  const quickGameDays = [
    { val: 1, label: '⚡ 1天（快速排程）' },
    { val: 3, label: '3天' },
    { val: 7, label: '7天' },
    { val: 14, label: '14天' },
  ];

  container.innerHTML = `
    <div class="stack-md">
      <!-- 1. 全球任意目的地與基本資訊 -->
      <section class="section-card">
        <div class="section-head">
          <h3 class="section-title">🌍 全球目的地與基礎設定</h3>
          <span class="section-hint">10 大真實城市 + AI 全球即時生成</span>
        </div>

        <div class="stack-sm">
          <form id="destSearchForm" class="field-group">
            <label class="field-label" for="destSearchInput">輸入全球任何國家或城市（例如：西班牙巴塞隆納、越南河內、瑞士策馬特）</label>
            <div class="search-bar-row">
              <input
                class="field-input"
                id="destSearchInput"
                type="text"
                placeholder="輸入世界任意城市..."
                value="${state.destinationQuery}"
              />
              <button type="submit" class="mini-btn primary" style="padding:10px 12px;flex-shrink:0;" ${state.aiLoadingCity ? 'disabled' : ''}>
                ${state.aiLoadingCity ? '生成中...' : '搜尋套用'}
              </button>
            </div>
          </form>

          ${
            state.aiLoadingCity
              ? `<div class="alert-banner info">
                   <span>⏳</span>
                   <span><strong>正在呼叫 Gemini AI 為「${state.aiLoadingCity}」即時生成 18～22 張真實景點卡片...</strong><br/>包含當地真實分區、早午晚時段地標、當地語言評論與點餐小卡。</span>
                 </div>`
              : ''
          }

          ${
            state.aiLastError
              ? `<div class="alert-banner danger">
                   <span>⚠️</span>
                   <span>Gemini API 呼叫失敗（${state.aiLastError}），已暫時退回通用模板。請確認 API Key 是否正確。</span>
                 </div>`
              : ''
          }

          <div class="detected-locale-box">
            <div class="row-between">
              <span><strong>📡 目的地：</strong>${dest.country}・${dest.city}</span>
              <span style="font-size:10.5px;font-weight:800;">${sourceModeBadge}</span>
            </div>
            <div><strong>🗣️ 自動對應語系與平台：</strong>${dest.languageName}檢索 ・ ${dest.mapProvidersLabel}</div>
          </div>

          ${
            dest.isFallbackTemplate
              ? `<div class="alert-banner amber">
                   <span>💡</span>
                   <div style="flex:1;">
                     <strong>目前為通用模板資料：</strong>填入 Gemini API Key 即可解鎖全球任意城市即時 AI 推薦（真實必去地標、在地餐廳與當地實評）！
                     <div style="margin-top:6px;">
                       ${
                         savedApiKey
                           ? `<button type="button" class="mini-btn primary" id="retryAiNowBtn">🤖 立即用已存 Key AI 生成「${dest.city}」</button>`
                           : `<button type="button" class="mini-btn warn" id="jumpToApiKeyBtn">🔑 立即前往下方填入 Gemini API Key</button>`
                       }
                     </div>
                   </div>
                 </div>`
              : ''
          }

          ${
            dest.isAIGenerated
              ? `<div class="row-between" style="font-size:11px;color:var(--success-text);">
                   <span>✅ 已快取「${dest.city}」${dest.cards.length} 筆真實 AI 景點與評論</span>
                   <button type="button" class="mini-btn" id="refreshAiCityBtn">🔄 重新 AI 生成</button>
                 </div>`
              : ''
          }

          <div class="field-label" style="margin-top:4px;">內建 10 大跨洲真實城市快速切換（每城 26+ 真實景點）：</div>
          <div class="row-wrap">
            ${GLOBAL_QUICK_RECOMMENDATIONS.map(
              (rec) => `<button type="button" class="chip ${state.destinationQuery === rec.query ? 'selected' : ''}" data-quick-dest="${rec.query}">${rec.label}</button>`
            ).join('')}
          </div>

          <div class="field-grid" style="margin-top:4px;">
            <div class="field-group">
              <label class="field-label" for="tripDaysInput">旅遊天數（天）</label>
              <input class="field-input" id="tripDaysInput" type="number" min="2" max="14" value="${state.tripDays}" />
            </div>
            <div class="field-group">
              <label class="field-label" for="gameDaysInput">遊戲進行天數（1～30 天）</label>
              <input class="field-input" id="gameDaysInput" type="number" min="1" max="30" value="${state.totalGameDays}" />
            </div>
          </div>

          <div class="field-group">
            <span class="field-label">快捷選擇遊戲進行天數（選「1天」將一次解鎖 12～15 張卡片快速排程）：</span>
            <div class="row-wrap">
              ${quickGameDays
                .map(
                  (q) =>
                    `<button type="button" class="chip ${state.totalGameDays === q.val ? 'selected' : ''}" data-quick-gamedays="${q.val}">${q.label}</button>`
                )
                .join('')}
            </div>
          </div>

          <div class="field-grid">
            <div class="field-group">
              <label class="field-label" for="startDateInput">出發日期（自動對齊星期限定活動）</label>
              <input class="field-input" id="startDateInput" type="date" value="${state.startDate}" />
            </div>
            <div class="field-group">
              <label class="field-label" for="endDateInput">回程日期</label>
              <input class="field-input" id="endDateInput" type="date" value="${state.endDate}" />
            </div>
          </div>
        </div>
      </section>

      <!-- 2. 真實 AI 即時生成模式（Gemini API Key 設定） -->
      <section class="section-card" id="geminiKeySection">
        <div class="section-head">
          <h3 class="section-title">🤖 Gemini API Key（選填・即時 AI 生成）</h3>
          <span class="tag ${savedApiKey ? 'tag-source' : 'tag-amber'}">${savedApiKey ? '✅ 已啟用 AI' : '未設定'}</span>
        </div>
        <div class="field-group">
          <label class="field-label" for="geminiKeyInput">輸入您自己的 Gemini API Key（僅存於瀏覽器 localStorage，絕不上傳或寫死於程式碼）</label>
          <div class="search-bar-row">
            <input
              class="field-input"
              id="geminiKeyInput"
              type="password"
              placeholder="AIzaSy..."
              value="${savedApiKey}"
              autocomplete="off"
            />
            <button type="button" class="mini-btn primary" id="saveGeminiKeyBtn" style="padding:10px 12px;flex-shrink:0;">儲存 Key</button>
            ${savedApiKey ? `<button type="button" class="mini-btn" id="clearGeminiKeyBtn" style="padding:10px 10px;flex-shrink:0;">清除</button>` : ''}
          </div>
        </div>
        <div style="font-size:11px;color:var(--text-muted);margin-top:6px;">
          輸入上述 10 大城市以外的全球任意地點時，將自動呼叫 <code>gemini-3.5-flash-lite</code>（失敗自動備援 <code>gemini-3.8-flash</code>）生成 18～22 張真實分區景點、早午晚時段餐廳與當地語言評論。
        </div>
      </section>

      <!-- 3. 旅遊節奏（必選） -->
      <section class="section-card">
        <div class="section-head">
          <h3 class="section-title">🧭 旅遊節奏鎖定（必選）</h3>
          <span class="section-hint">決定每日容量與 4 版本路線步調</span>
        </div>
        <div class="pace-grid">
          <button type="button" class="pace-card ${state.pace === 'intense' ? 'selected' : ''}" data-pace="intense">
            <span class="pace-card-title">⚡ 充實踩點</span>
            <span class="pace-card-desc">每日 5 個全時段（含日落與夜景），景點密度較高、精準串聯熱門必去。</span>
          </button>
          <button type="button" class="pace-card ${state.pace === 'slow' ? 'selected' : ''}" data-pace="slow">
            <span class="pace-card-title">☕ 慢活深度</span>
            <span class="pace-card-desc">每日 4 個舒緩時段，步行強度低、保留咖啡廳發呆與街區散步留白。</span>
          </button>
        </div>
      </section>

      <!-- 4. 偏好與避雷標籤 -->
      <section class="section-card">
        <div class="section-head">
          <h3 class="section-title">🏷️ 偏好與避雷／忌口標籤</h3>
          <span class="section-hint">同步至${dest.languageName}點餐溝通卡</span>
        </div>

        <div class="field-label" style="margin-bottom:6px;">喜好標籤（可複選）</div>
        <div class="row-wrap" style="margin-bottom:12px;">
          ${PREFERENCE_TAGS.map(
            (t) => `<button type="button" class="chip ${state.likeTags.includes(t.id) ? 'selected' : ''}" data-like-tag="${t.id}">${t.label}</button>`
          ).join('')}
        </div>

        <div class="field-label" style="margin-bottom:6px;">避雷／忌口標籤（可複選・強制過濾不合適推薦）</div>
        <div class="row-wrap">
          ${AVOID_TAGS.map(
            (t) => `<button type="button" class="chip avoid ${state.avoidTags.includes(t.id) ? 'selected' : ''}" data-avoid-tag="${t.id}">${t.label}</button>`
          ).join('')}
        </div>
      </section>

      <!-- 5. 自訂必去景點 (Anchors) & 防呆負荷量條 -->
      <section class="section-card">
        <div class="section-head">
          <h3 class="section-title">📍 行程錨點 Anchors</h3>
          <span class="section-hint">依地理分群・滑卡時自動去重排除</span>
        </div>

        <div class="meter-box" style="margin-bottom:10px;">
          <div class="row-between" style="font-size:12px;font-weight:800;">
            <span>行程負荷量條（${state.tripDays}天・${state.pace === 'intense' ? '充實' : '慢活'}）</span>
            <span>${load.count} / ${load.maxCapacity} 個錨點</span>
          </div>
          <div class="meter-track">
            <div class="meter-fill ${load.level === 'danger' ? 'danger' : load.level === 'warn' ? 'warn' : ''}" style="width:${Math.min(100, Math.round(load.ratio * 100))}%"></div>
          </div>
          <div class="alert-banner ${load.level === 'danger' ? 'danger' : load.level === 'warn' ? 'amber' : 'info'}" style="margin-top:6px;">
            <span>${load.level === 'danger' ? '🚨' : load.level === 'warn' ? '⚠️' : '💡'}</span>
            <span>${load.message}</span>
          </div>
        </div>

        <div class="field-label" style="margin-bottom:5px;">快速加入「${dest.city}」必去地標（點滿可測試超載防呆）：</div>
        <div class="row-wrap" style="margin-bottom:10px;">
          ${dest.suggestedAnchors
            .map((sug) => {
              const active = state.anchors.some((a) => a.id === sug.id);
              return `<button type="button" class="chip ${active ? 'selected' : ''}" data-toggle-sug="${sug.id}">${active ? '✓ ' : '+ '}${sug.name}</button>`;
            })
            .join('')}
        </div>

        <form id="customAnchorForm" class="row-between" style="gap:6px;margin-bottom:10px;">
          <input class="field-input" id="customAnchorInput" type="text" placeholder="輸入自訂必去景點（如：當地美術館）" />
          <select class="field-select" id="customAnchorCluster" style="width:130px;flex-shrink:0;">
            ${dest.clusters.map((c) => `<option value="${c.id}">${c.name.slice(0, 8)}</option>`).join('')}
          </select>
          <button type="submit" class="mini-btn primary" style="padding:9px 12px;flex-shrink:0;">新增</button>
        </form>

        <div class="stack-sm">
          ${groupedAnchors
            .map(
              (group) => `
              <div class="cluster-card">
                <div class="cluster-head">
                  <span>🗺️ ${group.cluster.name}</span>
                  <span style="font-size:10.5px;font-weight:600;color:var(--text-muted);">${group.cluster.line}</span>
                </div>
                <div class="stack-sm">
                  ${group.items
                    .map(
                      (item) => `
                    <div class="anchor-item">
                      <div>
                        <strong>${item.name}</strong>
                        <div style="font-size:10.5px;color:var(--text-muted);">${item.localName || '自訂行程錨點'}</div>
                      </div>
                      <button type="button" class="mini-btn ${load.level === 'danger' ? 'warn' : ''}" data-move-standby="${item.id}">移至候補</button>
                    </div>`
                    )
                    .join('')}
                </div>
              </div>`
            )
            .join('')}
        </div>

        ${
          state.standbyAnchors.length > 0
            ? `<div style="margin-top:10px;font-size:11.5px;color:var(--text-muted);">
                 <strong>候補區（不佔主行程負荷）：</strong>
                 ${state.standbyAnchors
                   .map(
                     (st) =>
                       `<button type="button" class="mini-btn" style="margin:2px 4px 2px 0;" data-restore-anchor="${st.id}">+ 放回「${st.name}」</button>`
                   )
                   .join('')}
               </div>`
            : ''
        }
      </section>

      <button type="button" class="primary-cta" id="goToSwipeBtn">
        <span>${state.totalGameDays === 1 ? `開始 ${dest.city} 單日快速滑卡規劃` : `開始 ${dest.city} Day ${state.gameDay} 微任務滑卡`}</span>
        <span>→</span>
      </button>
    </div>
  `;

  const handleApplyDestination = async (query, forceRefresh = false) => {
    const res = await store.applyDestinationWithAI(query, { forceRefresh });
    if (res.mode === 'curated') {
      showToast(`🌍 已載入「${res.dest.city}」${res.dest.cards.length} 筆真實資料庫（${res.dest.languageName}）`);
    } else if (res.mode === 'ai_live') {
      showToast(`🤖 Gemini AI 已即時生成「${res.dest.city}」${res.dest.cards.length} 筆真實景點與評論！`);
    } else if (res.mode === 'ai_cached') {
      showToast(`🤖 已載入「${res.dest.city}」AI 真實資料`);
    } else if (res.mode === 'fallback_no_key') {
      showToast('💡 填入 Gemini API Key 即可解鎖全球任意城市即時 AI 推薦');
    } else if (res.mode === 'fallback_error') {
      showToast('⚠️ Gemini API 呼叫失敗，已退回通用模板');
    }
  };

  container.querySelector('#destSearchForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const val = container.querySelector('#destSearchInput').value.trim();
    if (!val) return;
    handleApplyDestination(val, true);
  });

  container.querySelectorAll('[data-quick-dest]').forEach((btn) => {
    btn.addEventListener('click', () => {
      handleApplyDestination(btn.dataset.quickDest);
    });
  });

  container.querySelector('#jumpToApiKeyBtn')?.addEventListener('click', () => {
    const keyInput = container.querySelector('#geminiKeyInput');
    keyInput?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(() => keyInput?.focus(), 300);
  });

  container.querySelector('#retryAiNowBtn')?.addEventListener('click', () => {
    handleApplyDestination(state.destinationQuery, true);
  });

  container.querySelector('#refreshAiCityBtn')?.addEventListener('click', () => {
    handleApplyDestination(state.destinationQuery, true);
  });

  container.querySelector('#saveGeminiKeyBtn')?.addEventListener('click', () => {
    const val = container.querySelector('#geminiKeyInput').value.trim();
    GeminiDestinationService.setApiKey(val);
    if (!val) {
      showToast('已清除 Gemini API Key');
      renderOnboardingView(container, store.state, store, showToast);
      return;
    }
    showToast('✅ Gemini API Key 已儲存於本機瀏覽器！');
    if (dest.isFallbackTemplate) {
      handleApplyDestination(state.destinationQuery, true);
    } else {
      renderOnboardingView(container, store.state, store, showToast);
    }
  });

  container.querySelector('#clearGeminiKeyBtn')?.addEventListener('click', () => {
    GeminiDestinationService.setApiKey('');
    showToast('已清除 Gemini API Key');
    renderOnboardingView(container, store.state, store, showToast);
  });

  container.querySelector('#tripDaysInput').addEventListener('change', (e) => {
    store.setState({ tripDays: Math.max(2, Math.min(14, Number(e.target.value) || 5)) });
  });

  const applyGameDays = (rawVal) => {
    const total = Math.max(1, Math.min(30, Number(rawVal) || 1));
    store.setState({
      totalGameDays: total,
      gameDay: total === 1 ? 1 : Math.min(state.gameDay, total),
    });
    if (total === 1) {
      showToast('⚡ 已切換為「1天快速排程」，滑卡將一次提供 12～15 張精選卡片！');
    }
  };

  container.querySelector('#gameDaysInput').addEventListener('change', (e) => {
    applyGameDays(e.target.value);
  });

  container.querySelectorAll('[data-quick-gamedays]').forEach((btn) => {
    btn.addEventListener('click', () => {
      applyGameDays(btn.dataset.quickGamedays);
    });
  });

  container.querySelector('#startDateInput').addEventListener('change', (e) => {
    store.setState({ startDate: e.target.value });
  });

  container.querySelector('#endDateInput').addEventListener('change', (e) => {
    store.setState({ endDate: e.target.value });
  });

  container.querySelectorAll('[data-pace]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.setState({ pace: btn.dataset.pace });
    });
  });

  container.querySelectorAll('[data-like-tag]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.likeTag;
      const exists = state.likeTags.includes(id);
      const next = exists ? state.likeTags.filter((x) => x !== id) : [...state.likeTags, id];
      store.setState({ likeTags: next });
    });
  });

  container.querySelectorAll('[data-avoid-tag]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.avoidTag;
      const exists = state.avoidTags.includes(id);
      const next = exists ? state.avoidTags.filter((x) => x !== id) : [...state.avoidTags, id];
      const { needsAIRefresh } = store.updateAvoidTags(next);
      if (needsAIRefresh) {
        showToast('已更新避雷標籤，正在清除舊快取並重新呼叫 Gemini 生成...');
        await handleApplyDestination(store.state.destinationQuery, true);
      } else {
        showToast(exists ? '已取消忌口/避雷條件' : '已清除舊快取並套用避雷過濾，不合適推薦已全面攔截！');
      }
    });
  });

  container.querySelectorAll('[data-toggle-sug]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.toggleSug;
      const exists = state.anchors.some((a) => a.id === id);
      if (exists) {
        const target = state.anchors.find((a) => a.id === id);
        store.setState({
          anchors: state.anchors.filter((a) => a.id !== id),
          standbyAnchors: [...state.standbyAnchors.filter((s) => s.id !== id), target],
        });
      } else {
        const sug = dest.suggestedAnchors.find((s) => s.id === id);
        if (sug) {
          store.setState({
            anchors: [...state.anchors, sug],
            standbyAnchors: state.standbyAnchors.filter((s) => s.id !== id),
          });
        }
      }
    });
  });

  container.querySelector('#customAnchorForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const input = container.querySelector('#customAnchorInput');
    const clusterId = container.querySelector('#customAnchorCluster').value;
    const val = input.value.trim();
    if (!val) return;
    const newAnchor = {
      id: `anc-custom-${Date.now()}`,
      name: val,
      localName: `${dest.city} 自訂必去錨點`,
      clusterId,
    };
    store.setState({ anchors: [...state.anchors, newAnchor] });
    showToast(`已將「${val}」依地理分群鎖定為行程錨點`);
  });

  container.querySelectorAll('[data-move-standby]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.moveStandby;
      const target = state.anchors.find((a) => a.id === id);
      if (!target) return;
      store.setState({
        anchors: state.anchors.filter((a) => a.id !== id),
        standbyAnchors: [...state.standbyAnchors, target],
      });
      showToast(`已將「${target.name}」移至候補，釋放主行程負荷！`);
    });
  });

  container.querySelectorAll('[data-restore-anchor]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.restoreAnchor;
      const target = state.standbyAnchors.find((a) => a.id === id);
      if (!target) return;
      store.setState({
        standbyAnchors: state.standbyAnchors.filter((a) => a.id !== id),
        anchors: [...state.anchors, target],
      });
    });
  });

  container.querySelector('#goToSwipeBtn').addEventListener('click', () => {
    store.setState({ activeTab: 'swipe' });
  });
}
