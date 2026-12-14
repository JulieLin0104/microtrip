import { inferTimeSlot } from '../data/destinations/cardFactory.js';
import { LocalMapService } from '../services/apiInterfaces.js';
import { generateMultiItineraries } from '../utils/plannerEngine.js';

const SLOT_LABELS = {
  morning: '🌅 早晨',
  daytime: '☀️ 日間',
  lunch: '🍽️ 午餐',
  sunset: '🌇 日落',
  dinner: '🍷 晚餐',
  night: '🌙 夜間',
};

function renderMultiRadarSVG(versions, selectedKey) {
  const cx = 115;
  const cy = 96;
  const maxR = 64;
  const axes = [
    { key: 'budget', label: '預算友善', angle: -Math.PI / 2 },
    { key: 'walkEase', label: '步行輕鬆', angle: 0 },
    { key: 'transitEase', label: '交通順暢', angle: Math.PI / 2 },
    { key: 'cultureDepth', label: '文化深度', angle: Math.PI },
  ];

  const toPoints = (radar) =>
    axes
      .map((ax) => {
        const val = (radar[ax.key] || 70) / 100;
        const x = cx + Math.cos(ax.angle) * maxR * val;
        const y = cy + Math.sin(ax.angle) * maxR * val;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

  const rings = [0.35, 0.68, 1].map((scale) => {
    const pts = axes
      .map((ax) => `${(cx + Math.cos(ax.angle) * maxR * scale).toFixed(1)},${(cy + Math.sin(ax.angle) * maxR * scale).toFixed(1)}`)
      .join(' ');
    return `<polygon points="${pts}" fill="none" stroke="#e2e8f0" stroke-width="1" />`;
  });

  const axisLines = axes
    .map((ax) => {
      const x2 = cx + Math.cos(ax.angle) * maxR;
      const y2 = cy + Math.sin(ax.angle) * maxR;
      const lx = cx + Math.cos(ax.angle) * (maxR + 20);
      const ly = cy + Math.sin(ax.angle) * (maxR + 14) + 3;
      return `
        <line x1="${cx}" y1="${cy}" x2="${x2}" y2="${y2}" stroke="#cbd5e1" stroke-width="1" />
        <text x="${lx}" y="${ly}" text-anchor="middle" font-size="9.5" font-weight="700" fill="#475569">${ax.label}</text>
      `;
    })
    .join('');

  const order = ['A', 'B', 'C', 'D'].filter((k) => k !== selectedKey);
  order.push(selectedKey); // draw selected last so it sits on top

  const polygons = order
    .map((k) => {
      const v = versions[k];
      const isSel = k === selectedKey;
      return `<polygon points="${toPoints(v.radar)}" fill="${v.color}" fill-opacity="${isSel ? 0.22 : 0.05}" stroke="${v.color}" stroke-width="${isSel ? 2.4 : 1.2}" stroke-dasharray="${isSel ? '' : '3 2'}" />`;
    })
    .join('');

  return `
    <svg viewBox="0 0 230 192" style="width:100%;max-width:246px;display:block;margin:0 auto;">
      ${rings.join('')}
      ${axisLines}
      ${polygons}
    </svg>
  `;
}

export function renderCompareView(container, state, store, showToast, openModal) {
  const dest = store.getActiveDestination();
  const multi = generateMultiItineraries(state, dest);
  const versions = multi.versions;
  const activeVersion = versions[state.selectedVersion] || versions.A;
  const dayData = activeVersion.days.find((d) => d.day === state.activeItineraryDay) || activeVersion.days[0];

  container.innerHTML = `
    <div class="stack-md">
      <!-- 多版本智慧行程推薦（4 套風格並排對比） -->
      <section class="section-card">
        <div class="section-head">
          <div>
            <h3 class="section-title">⚖️ 4 套智慧路線推薦對比</h3>
            <span class="section-hint">${state.pace === 'intense' ? '⚡ 充實踩點' : '☕ 慢活深度'} ・ 時段防呆 &amp; 跨日零重複</span>
          </div>
          <button type="button" class="mini-btn primary" id="shuffleRouteBtn">🔄 換一組推薦路線</button>
        </div>

        <div class="compare-grid" style="margin-bottom:12px;">
          ${['A', 'B', 'C', 'D']
            .map((key) => {
              const v = versions[key];
              const isSelected = state.selectedVersion === key;
              return `
              <button type="button" class="version-card ${isSelected ? 'selected' : ''}" data-select-ver="${key}" style="text-align:left;">
                <div class="row-between">
                  <span style="font-size:11.5px;font-weight:800;color:${v.color};">
                    ● 方案 ${key}
                  </span>
                  ${isSelected ? '<span class="tag tag-source" style="font-size:9.5px;">檢視中</span>' : ''}
                </div>
                <strong style="font-size:12.5px;line-height:1.25;">${v.shortName}</strong>
                <div class="version-metric"><span>預估花費</span><strong>NT$${v.metrics.costTWD.toLocaleString()}</strong></div>
                <div class="version-metric"><span>日均步行</span><strong>${v.metrics.avgDailyWalkKm} km</strong></div>
                <div class="version-metric"><span>日均交通</span><strong>${v.metrics.avgTransitMin} 分</strong></div>
                <div class="version-metric"><span>文化深度</span><strong>${v.metrics.cultureScore} / 100</strong></div>
              </button>`;
            })
            .join('')}
        </div>

        <!-- 四版本多維雷達圖 -->
        <div style="background:var(--bg-subtle);border-radius:12px;padding:8px 10px;border:1px solid var(--border-light);">
          <div class="row-wrap" style="justify-content:center;gap:8px;font-size:10.5px;font-weight:700;margin-bottom:4px;">
            ${['A', 'B', 'C', 'D']
              .map(
                (k) => `<span style="color:${versions[k].color};opacity:${state.selectedVersion === k ? 1 : 0.65};">
                          ${state.selectedVersion === k ? '■' : '□'} ${k}:${versions[k].shortName}
                        </span>`
              )
              .join('')}
          </div>
          ${renderMultiRadarSVG(versions, state.selectedVersion)}
        </div>
      </section>

      <!-- 逐日時間軸（嚴格符合早/午/下午/晚時段 + 跨日不重複） -->
      <section class="section-card">
        <div class="section-head">
          <div>
            <h3 class="section-title">🗓️ ${activeVersion.title}</h3>
            <span class="section-hint">${activeVersion.subtitle}</span>
          </div>
          <button type="button" class="mini-btn primary" id="openBackupDrawerBtn">
            🧳 備案 (${activeVersion.backups.length})
          </button>
        </div>

        <div class="timeline-day-tabs">
          ${activeVersion.days
            .map(
              (d) => `<button type="button" class="day-tab ${d.day === dayData.day ? 'active' : ''}" data-day-tab="${d.day}">Day ${d.day} (${d.dateLabel.split(' ')[1]})</button>`
            )
            .join('')}
        </div>

        <div style="font-size:12px;font-weight:700;color:var(--text-secondary);margin-bottom:8px;">
          📅 ${dayData.dateLabel} ・ ${dayData.themeTitle}
        </div>

        <div class="stack-sm">
          ${dayData.slots
            .map((sl) => {
              const nav = LocalMapService.buildNavigationTarget(dest.countryCode, sl.card.localName, sl.card.name, dest.languageName);
              const slotBadge = SLOT_LABELS[sl.inferredTimeSlot || inferTimeSlot(sl.card)] || '☀️ 日間';
              return `
              <div class="slot-card">
                <div class="row-between">
                  <span class="slot-time">${sl.timeLabel} ・ ${slotBadge}</span>
                  <button type="button" class="mini-btn warn" data-swap-slot="${sl.slotKey}">🔄 換順路備案</button>
                </div>
                <div style="font-size:14px;font-weight:800;">${sl.card.name}</div>
                <div style="font-size:11px;color:var(--text-muted);">${sl.card.localName} ・ ${sl.card.geoConvergenceNote}</div>
                <div class="tag-row">
                  <span class="tag tag-source">${sl.card.sourceTags[0]}</span>
                  <span class="tag ${sl.card.bookingRequired ? 'tag-red' : 'tag-amber'}">${sl.card.bookingBadge}</span>
                </div>
                <div class="row-wrap" style="margin-top:4px;">
                  <button type="button" class="mini-btn primary" data-nav-card="${sl.card.id}">🧭 ${nav.provider} 導航</button>
                  ${
                    sl.card.orderPhrase
                      ? `<button type="button" class="mini-btn" style="background:#fef3c7;color:#92400e;" data-order-card="${sl.card.id}">🗣️ 點餐／忌口小卡</button>`
                      : ''
                  }
                </div>
              </div>`;
            })
            .join('')}
        </div>
      </section>

      <button type="button" class="primary-cta" id="exportSelectedVerBtn">
        <span>✅ 選定「${activeVersion.title}」並前往行前準備與工具</span>
        <span>→</span>
      </button>
    </div>
  `;

  container.querySelector('#shuffleRouteBtn')?.addEventListener('click', () => {
    store.shuffleItineraryVariant();
    showToast('🔄 已重新為 4 套方案排列組合出新一組不重複推薦路線！');
  });

  container.querySelectorAll('[data-select-ver]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.setState({ selectedVersion: btn.dataset.selectVer });
    });
  });

  container.querySelectorAll('[data-day-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.setState({ activeItineraryDay: Number(btn.dataset.dayTab) });
    });
  });

  const openSwapModal = (targetSlotKey = null) => {
    let targetSlotObj = null;
    if (targetSlotKey) {
      targetSlotObj = dayData.slots.find((sl) => sl.slotKey === targetSlotKey);
    }

    const pool = activeVersion.backups.length > 0 ? activeVersion.backups : dest.cards;
    // 若針對特定時段替換，優先過濾出符合該時段規則的備案（嚴禁把夜景塞進早上）
    const compatibleBackups = targetSlotObj
      ? pool.filter((b) => targetSlotObj.allowedSlots.includes(inferTimeSlot(b)))
      : pool;
    const shownBackups = compatibleBackups.length > 0 ? compatibleBackups : pool;

    openModal(`
      <div class="row-between" style="margin-bottom:8px;">
        <h3 style="margin:0;font-size:16px;">🧳 順路備案抽屜 (Backup Drawer)</h3>
        <button type="button" class="mini-btn" data-close-modal="1">關閉</button>
      </div>
      <p style="font-size:12px;color:var(--text-secondary);margin:0 0 10px;">
        ${
          targetSlotObj
            ? `已為「${targetSlotObj.timeLabel}」篩選符合時段且未於其他天重複的候選備案：`
            : '以下皆為尚未排入任何一天主行程的候選景點，旅途中遇到公休或排隊可隨時替換：'
        }
      </p>
      <div class="stack-sm">
        ${shownBackups
          .map(
            (b) => `
          <div class="section-card" style="margin-bottom:0;">
            <div class="row-between">
              <strong style="font-size:13.5px;">${b.name}</strong>
              <span class="tag tag-culture">${SLOT_LABELS[inferTimeSlot(b)] || '☀️ 日間'}</span>
            </div>
            <div style="font-size:11px;color:var(--text-muted);margin:3px 0 6px;">${b.localName} ・ ${b.geoConvergenceNote}</div>
            <div class="row-between">
              <span style="font-size:11px;color:var(--text-secondary);">💰 NT$${b.costTWD} ・ ${b.bookingBadge}</span>
              ${
                targetSlotKey
                  ? `<button type="button" class="mini-btn primary" data-confirm-swap="${b.id}">一鍵替換進此時段</button>`
                  : `<span class="tag tag-source">可隨時替換</span>`
              }
            </div>
          </div>`
          )
          .join('')}
      </div>
    `, (modalEl) => {
      modalEl.querySelectorAll('[data-confirm-swap]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const newCardId = btn.dataset.confirmSwap;
          const ver = state.selectedVersion || 'A';
          const prevCustom = state.customSlotsByVer || { A: {}, B: {}, C: {}, D: {} };
          store.setState({
            customSlotsByVer: {
              ...prevCustom,
              [ver]: { ...(prevCustom[ver] || {}), [targetSlotKey]: newCardId },
            },
          });
          modalEl.close();
          showToast('已替換為符合時段的順路備案！');
        });
      });
    });
  };

  container.querySelector('#openBackupDrawerBtn')?.addEventListener('click', () => openSwapModal(null));
  container.querySelectorAll('[data-swap-slot]').forEach((btn) => {
    btn.addEventListener('click', () => openSwapModal(btn.dataset.swapSlot));
  });

  container.querySelectorAll('[data-nav-card]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const card = dest.cards.find((c) => c.id === btn.dataset.navCard);
      if (!card) return;
      const nav = LocalMapService.buildNavigationTarget(dest.countryCode, card.localName, card.name, dest.languageName);
      openModal(`
        <div class="row-between" style="margin-bottom:8px;">
          <h3 style="margin:0;font-size:16px;">🧭 依國家智慧切換導航</h3>
          <button type="button" class="mini-btn" data-close-modal="1">關閉</button>
        </div>
        <div class="alert-banner info" style="margin-bottom:10px;">
          <span>${dest.countryCode === 'KR' ? '🇰🇷' : dest.countryCode === 'JP' ? '🇯🇵' : '🌍'}</span>
          <span>系統偵測目的地為<strong>${dest.country}（${dest.city}）</strong>，自動切換為 <strong>${nav.provider}</strong> 並帶入${dest.languageName}地標。</span>
        </div>
        <div class="section-card" style="background:var(--bg-subtle);">
          <div style="font-size:11px;color:var(--text-muted);">搜尋關鍵字（當地語言）：</div>
          <div style="font-size:16px;font-weight:800;margin:4px 0;">${nav.queryText}</div>
          <div style="font-size:11.5px;color:var(--text-secondary);">${nav.note}</div>
        </div>
        <a href="${nav.url}" target="_blank" rel="noopener noreferrer" class="primary-cta" style="text-decoration:none;">
          開啟 ${nav.provider} 導航 ↗
        </a>
      `);
    });
  });

  container.querySelectorAll('[data-order-card]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const card = dest.cards.find((c) => c.id === btn.dataset.orderCard);
      if (!card || !card.orderPhrase) return;
      const dietaryItems = state.avoidTags.map((tag) => dest.dietaryTranslations[tag]).filter(Boolean);

      openModal(`
        <div class="row-between" style="margin-bottom:10px;">
          <h3 style="margin:0;font-size:16px;">🗣️ 當地語言點餐／忌口溝通小卡</h3>
          <button type="button" class="mini-btn" data-close-modal="1">關閉</button>
        </div>
        <p style="font-size:11.5px;color:var(--text-muted);margin:0 0 8px;">直接將此高對比畫面遞給店員看即可：</p>
        <div class="comm-card-display">
          <div style="font-size:11px;opacity:0.8;">${card.name} ・ 招牌點餐句</div>
          <div class="comm-foreign-main">${card.orderPhrase.dishLocal}</div>
          <div style="font-size:12px;color:#cbd5e1;">${card.orderPhrase.dishRoman}</div>
          <div style="font-size:13px;font-weight:700;margin-top:4px;">（中文：${card.orderPhrase.dishZh}）</div>

          ${
            dietaryItems.length > 0
              ? `<div class="comm-dietary-box">
                   <div style="font-size:11.5px;font-weight:800;color:#fecaca;margin-bottom:6px;">⚠️ 我的忌口需求（自動同步階段 1 設定）：</div>
                   ${dietaryItems
                     .map(
                       (d) => `
                     <div style="margin-bottom:6px;">
                       <div style="font-size:17px;font-weight:800;color:#fff;">${d.local}</div>
                       <div style="font-size:11px;color:#fecaca;">${d.label}（${d.roman}）</div>
                     </div>`
                     )
                     .join('')}
                 </div>`
              : '<div style="margin-top:10px;font-size:11.5px;opacity:0.75;">目前未設定飲食忌口標籤</div>'
          }
        </div>
      `);
    });
  });

  container.querySelector('#exportSelectedVerBtn')?.addEventListener('click', () => {
    store.setState({ activeTab: 'prep' });
    showToast(`已選定「${activeVersion.title}」，為你整理行前預約與天氣清單！`);
  });
}
