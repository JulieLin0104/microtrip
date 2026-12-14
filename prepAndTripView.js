import { CalendarExportService, LocalMapService, WeatherService } from '../services/apiInterfaces.js';
import { generateMultiItineraries } from '../utils/plannerEngine.js';

export function renderPrepAndTripView(container, state, store, showToast, openModal) {
  const dest = store.getActiveDestination();
  const dual = generateMultiItineraries(state, dest);
  const chosen = dual.versions[state.selectedVersion] || dual.versions.A;
  const weather = WeatherService.getForecastByStage(dest, state.weatherStage);

  const uniqueCards = [];
  const seen = new Set();
  chosen.days.flatMap((d) => d.slots).forEach((sl) => {
    if (!seen.has(sl.card.id)) {
      seen.add(sl.card.id);
      uniqueCards.push(sl.card);
    }
  });
  if (dual.stayCard && !seen.has(dual.stayCard.id)) {
    uniqueCards.unshift(dual.stayCard);
  }

  const bookingItems = uniqueCards.filter((c) => c.bookingRequired);
  const gpsCards = dest.cards.filter((c) => c.gpsStory);
  const foodCards = uniqueCards.filter((c) => c.orderPhrase);

  container.innerHTML = `
    <div class="stack-md">
      <!-- 1. 兩階段天氣預測與行李清單 -->
      <section class="section-card">
        <div class="section-head">
          <h3 class="section-title">🌤️ 兩階段天氣預測與行李清單</h3>
        </div>

        <div class="row-wrap" style="margin-bottom:10px;">
          <button type="button" class="pill-btn ${state.weatherStage === 'early' ? 'active' : ''}" data-weather-stage="early">
            📅 出發前 &gt; 14 天（歷年氣候）
          </button>
          <button type="button" class="pill-btn ${state.weatherStage === 'near' ? 'active' : ''}" data-weather-stage="near">
            ⚡ 出發前 3 天（即時氣象微調）
          </button>
        </div>

        <div class="alert-banner ${state.weatherStage === 'near' ? 'amber' : 'info'}" style="margin-bottom:10px;">
          <span>${state.weatherStage === 'near' ? '☔' : '🌡️'}</span>
          <div>
            <strong>${weather.stageLabel}</strong><br/>
            <span>氣溫：${weather.tempRange} ・ 降雨率：${weather.rainChance}</span><br/>
            <span style="display:block;margin-top:3px;">${weather.outfitAdvice}</span>
          </div>
        </div>

        <div class="stack-sm">
          ${weather.packingList
            .map((item) => {
              const checked = !!state.checkedPackingIds[item.id];
              return `
              <label class="anchor-item" style="cursor:pointer;${item.updated ? 'border-color:#f59e0b;background:#fffbeb;' : ''}">
                <div style="display:flex;align-items:center;gap:8px;">
                  <input type="checkbox" data-pack-id="${item.id}" ${checked ? 'checked' : ''} />
                  <span style="${checked ? 'text-decoration:line-through;color:var(--text-muted);' : 'font-weight:600;'}">${item.item}</span>
                </div>
                <span class="tag ${item.updated ? 'tag-amber' : 'tag-source'}" style="font-size:10px;">${item.tag}</span>
              </label>`;
            })
            .join('')}
        </div>
      </section>

      <!-- 2. 預約清單統整與行事曆匯出 -->
      <section class="section-card">
        <div class="section-head">
          <h3 class="section-title">⏰ 需預約項目統整（${bookingItems.length} 項）</h3>
          <button type="button" class="mini-btn primary" id="exportIcsBtn">📅 匯出 .ics 行事曆</button>
        </div>

        <div class="stack-sm">
          ${
            bookingItems.length === 0
              ? '<div style="font-size:12px;color:var(--text-muted);">目前選定行程皆無需搶票預約項目！</div>'
              : bookingItems
                  .map(
                    (b) => `
                  <div class="slot-card" style="padding:9px 11px;">
                    <div class="row-between">
                      <strong style="font-size:13px;">${b.name}</strong>
                      <span class="tag tag-red">${b.bookingBadge}</span>
                    </div>
                    <div style="font-size:11.5px;color:var(--text-secondary);">${b.bookingNote}</div>
                  </div>`
                  )
                  .join('')
          }
        </div>
      </section>

      <!-- 3. 無痛導航與當地點餐溝通工具 -->
      <section class="section-card">
        <div class="section-head">
          <h3 class="section-title">🗣️ 旅途溝通與在地導航工具</h3>
          <span class="section-hint">${dest.countryCode === 'KR' ? 'Naver Map' : 'Google Maps'} ・ ${dest.languageName}</span>
        </div>

        <div class="stack-sm">
          <button type="button" class="mini-btn primary" id="quickNavBtn" style="padding:10px;text-align:left;font-size:12.5px;">
            🧭 一鍵開啟當地慣用地圖導航（自動帶入${dest.languageName}跳轉 ${dest.countryCode === 'KR' ? 'Naver Map' : 'Google Maps'}）
          </button>

          ${
            foodCards.length > 0
              ? `<div class="row-wrap">
                   ${foodCards
                     .map(
                       (fc) => `<button type="button" class="mini-btn warn" data-open-comm="${fc.id}" style="padding:8px 10px;">🗣️ ${fc.name} 點餐忌口卡</button>`
                     )
                     .join('')}
                 </div>`
              : ''
          }
        </div>
      </section>

      <!-- 4. 旅途延伸介面：桌面倒數 Widget & GPS 故事解鎖 -->
      <section class="section-card">
        <div class="section-head">
          <h3 class="section-title">📱 旅途延伸介面（Widget & GPS 彩蛋）</h3>
        </div>

        <div style="font-size:11px;font-weight:700;color:var(--text-muted);margin-bottom:6px;">手機桌面倒數小工具概念預覽：</div>
        <div class="widget-mock" style="margin-bottom:12px;">
          <div class="row-between" style="font-size:11px;opacity:0.9;">
            <span>✈️ MicroTrip ・ ${dest.city} ${state.tripDays}日</span>
            <span>${weather.tempRange.split('（')[0]}</span>
          </div>
          <div style="font-size:21px;font-weight:800;margin:6px 0 4px;">
            距離出發還有 ${state.totalGameDays - state.gameDay + 1} 天
          </div>
          <div style="font-size:11.5px;opacity:0.92;">
            📌 下一個提醒：${bookingItems[0] ? `${bookingItems[0].name}（${bookingItems[0].bookingBadge}）` : '行程已全數就緒'}
          </div>
        </div>

        <div style="font-size:11px;font-weight:700;color:var(--text-muted);margin-bottom:6px;">GPS 抵達景點故事解鎖模擬：</div>
        <div class="stack-sm">
          ${gpsCards
            .map((gc) => {
              const unlocked = !!state.unlockedGpsIds[gc.id];
              return `
              <div class="anchor-item">
                <div>
                  <strong style="font-size:12.5px;">📍 ${gc.name}</strong>
                  <div style="font-size:11px;color:var(--text-muted);">${unlocked ? `已解鎖：${gc.gpsStory.title}` : '抵達景點半徑 100m 自動推播歷史彩蛋'}</div>
                </div>
                <button type="button" class="mini-btn ${unlocked ? 'primary' : 'warn'}" data-trigger-gps="${gc.id}">
                  ${unlocked ? '重溫彩蛋' : '模擬抵達解鎖'}
                </button>
              </div>`;
            })
            .join('')}
        </div>
      </section>
    </div>
  `;

  // Weather stage toggle
  container.querySelectorAll('[data-weather-stage]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.setState({ weatherStage: btn.dataset.weatherStage });
      showToast(
        btn.dataset.weatherStage === 'near'
          ? '已切換為出發前 3 天即時氣象，並自動微調雨具/保暖行李！'
          : '已切換為出發前 > 14 天歷年同期氣候'
      );
    });
  });

  // Packing checklist
  container.querySelectorAll('[data-pack-id]').forEach((chk) => {
    chk.addEventListener('change', () => {
      const id = chk.dataset.packId;
      store.setState({
        checkedPackingIds: { ...state.checkedPackingIds, [id]: chk.checked },
      });
    });
  });

  // Export .ics Calendar
  container.querySelector('#exportIcsBtn')?.addEventListener('click', () => {
    const icsContent = CalendarExportService.buildICS(`${dest.city}${state.tripDays}日行`, bookingItems);
    const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `microtrip-${dest.id}-reservations.ics`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast(`已生成並下載行事曆檔（含 ${bookingItems.length} 筆預約搶票提醒）！`);
  });

  // Quick Nav
  container.querySelector('#quickNavBtn')?.addEventListener('click', () => {
    const firstSpot = uniqueCards[0] || dest.cards[0];
    const nav = LocalMapService.buildNavigationTarget(dest.countryCode, firstSpot.localName, firstSpot.name, dest.languageName);
    window.open(nav.url, '_blank', 'noopener,noreferrer');
    showToast(`已切換 ${nav.provider} 並帶入「${nav.queryText}」`);
  });

  // Communication card
  container.querySelectorAll('[data-open-comm]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const card = dest.cards.find((c) => c.id === btn.dataset.openComm);
      if (!card || !card.orderPhrase) return;
      const dietaryItems = state.avoidTags.map((tag) => dest.dietaryTranslations[tag]).filter(Boolean);
      openModal(`
        <div class="row-between" style="margin-bottom:10px;">
          <h3 style="margin:0;font-size:16px;">🗣️ 當地語言點餐／忌口溝通小卡</h3>
          <button type="button" class="mini-btn" data-close-modal="1">關閉</button>
        </div>
        <div class="comm-card-display">
          <div style="font-size:11px;opacity:0.8;">${card.name} ・ 給店員看這張</div>
          <div class="comm-foreign-main">${card.orderPhrase.dishLocal}</div>
          <div style="font-size:12px;color:#cbd5e1;">${card.orderPhrase.dishRoman}</div>
          <div style="font-size:13px;font-weight:700;margin-top:4px;">（${card.orderPhrase.dishZh}）</div>
          ${
            dietaryItems.length > 0
              ? `<div class="comm-dietary-box">
                   <div style="font-size:11.5px;font-weight:800;color:#fecaca;margin-bottom:6px;">⚠️ 忌口需求：</div>
                   ${dietaryItems
                     .map(
                       (d) => `<div style="margin-bottom:4px;"><strong style="font-size:16px;">${d.local}</strong><div style="font-size:11px;color:#fecaca;">${d.label}</div></div>`
                     )
                     .join('')}
                 </div>`
              : ''
          }
        </div>
      `);
    });
  });

  // GPS Story Unlock simulator
  container.querySelectorAll('[data-trigger-gps]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const card = dest.cards.find((c) => c.id === btn.dataset.triggerGps);
      if (!card || !card.gpsStory) return;
      store.setState({
        unlockedGpsIds: { ...state.unlockedGpsIds, [card.id]: true },
      });
      openModal(`
        <div class="row-between" style="margin-bottom:10px;">
          <span class="tag tag-culture">📍 GPS 定位解鎖・在地隱藏故事</span>
          <button type="button" class="mini-btn" data-close-modal="1">收下彩蛋</button>
        </div>
        <div class="section-card" style="background:linear-gradient(135deg,#312e81,#581c87);color:#fff;border:none;">
          <div style="font-size:12px;opacity:0.85;">你已抵達【${card.name}】</div>
          <h3 style="margin:6px 0 10px;font-size:18px;">🔓 ${card.gpsStory.title}</h3>
          <p style="font-size:13px;line-height:1.65;margin:0;color:#f3e8ff;">${card.gpsStory.secretFact}</p>
        </div>
      `);
    });
  });
}
