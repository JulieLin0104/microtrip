import { store } from './state/store.js';
import { renderOnboardingView } from './views/onboardingView.js';
import { renderSwipeView } from './views/swipeView.js';
import { renderCompareView } from './views/compareView.js';
import { renderPrepAndTripView } from './views/prepAndTripView.js';

const appHeader = document.getElementById('appHeader');
const appMain = document.getElementById('appMain');
const bottomNav = document.getElementById('bottomNav');
const modalRoot = document.getElementById('modalRoot');
const toastContainer = document.getElementById('toastContainer');
const desktopQuickControls = document.getElementById('desktopQuickControls');

function showToast(message) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  toastContainer.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.2s ease';
    setTimeout(() => el.remove(), 220);
  }, 2600);
}

function openModal(html, onBind) {
  modalRoot.innerHTML = `
    <div class="modal-backdrop" id="modalBackdrop">
      <div class="modal-sheet" role="dialog" aria-modal="true">
        ${html}
      </div>
    </div>
  `;
  modalRoot.classList.add('open');
  modalRoot.setAttribute('aria-hidden', 'false');

  const close = () => {
    modalRoot.classList.remove('open');
    modalRoot.setAttribute('aria-hidden', 'true');
    modalRoot.innerHTML = '';
  };

  modalRoot.close = close;
  modalRoot.querySelector('#modalBackdrop')?.addEventListener('click', (e) => {
    if (e.target.id === 'modalBackdrop') close();
  });
  modalRoot.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', close);
  });

  if (typeof onBind === 'function') {
    onBind(modalRoot);
  }
}

function renderHeader(state) {
  const dest = store.getActiveDestination();
  const likedCount = Object.values(state.decisions).filter((v) => v === 'like' || v === 'must').length;

  appHeader.innerHTML = `
    <div class="header-row">
      <div class="header-brand">
        <div class="brand-logo">🌍</div>
        <div class="header-title-wrap">
          <h2>${dest.city} ${state.tripDays}天${Math.max(1, state.tripDays - 1)}夜</h2>
          <div class="header-subtitle">${
            state.totalGameDays === 1 ? '⚡1日快速排程' : `Day ${state.gameDay}/${state.totalGameDays}`
          } ・ ${state.pace === 'intense' ? '⚡充實踩點' : '☕慢活深度'}</div>
        </div>
      </div>

      <div class="header-pills">
        <button type="button" class="pill-btn" id="hdrChangeDestBtn" title="切換全球任一城市">🌍 ${dest.languageName}</button>
        <button type="button" class="pill-btn" id="hdrResetBtn" title="重置示範資料">↺</button>
      </div>
    </div>
  `;

  appHeader.querySelector('#hdrChangeDestBtn').addEventListener('click', () => {
    store.setState({ activeTab: 'onboarding' });
    showToast('可於上方自由輸入全世界任何國家或城市！');
  });

  appHeader.querySelector('#hdrResetBtn').addEventListener('click', () => {
    store.resetDemo();
    showToast('已重置目前旅程示範狀態');
  });

  if (desktopQuickControls) {
    desktopQuickControls.innerHTML = `
      <div class="promo-panel-title">快速跳轉展示階段（全球支援）</div>
      <div class="promo-btn-grid">
        <button type="button" class="promo-btn" data-jump="onboarding">1. 全球搜尋與錨點</button>
        <button type="button" class="promo-btn" data-jump="swipe">2. 每日直覺滑卡</button>
        <button type="button" class="promo-btn" data-jump="compare">3A. 4套智慧路線對比</button>
        <button type="button" class="promo-btn" data-jump="prep">3B. 天氣/預約/點餐</button>
      </div>

      <div class="promo-panel-title" style="margin-top:4px;">測試排程天數與節奏</div>
      <div class="promo-btn-grid">
        <button type="button" class="promo-btn" id="promoSingleDay">⚡ 1天快速排程 (14張)</button>
        <button type="button" class="promo-btn" id="promoEarlyDay">Day 2/14 (前30%急迫)</button>
        <button type="button" class="promo-btn" id="promoLateDay">Day 9/14 (中後期收斂)</button>
        <button type="button" class="promo-btn" id="promoShuffleBtn">🔄 換一組推薦路線</button>
      </div>

      <div style="font-size:11px;color:var(--text-muted);margin-top:4px;">
        目前城市：<strong>${dest.country}・${dest.city}</strong>（${dest.cards.length} 筆景點） ・ 已選 <strong>${likedCount}</strong> 張
      </div>
    `;

    desktopQuickControls.querySelectorAll('[data-jump]').forEach((b) => {
      b.addEventListener('click', () => store.setState({ activeTab: b.dataset.jump }));
    });
    desktopQuickControls.querySelector('#promoSingleDay')?.addEventListener('click', () => {
      store.setState({ activeTab: 'swipe', totalGameDays: 1, gameDay: 1 });
      showToast('⚡ 已切換至 1 天快速排程模式（一次提供 14 張精選卡片）');
    });
    desktopQuickControls.querySelector('#promoEarlyDay')?.addEventListener('click', () => {
      store.setState({ activeTab: 'swipe', totalGameDays: 14, gameDay: 2 });
      showToast('已切換至 Day 2/14（前 30% 急迫性任務期）');
    });
    desktopQuickControls.querySelector('#promoLateDay')?.addEventListener('click', () => {
      store.setState({ activeTab: 'swipe', totalGameDays: 14, gameDay: 9 });
      showToast('已切換至 Day 9/14（中後期地理收斂與餐飲探索期）');
    });
    desktopQuickControls.querySelector('#promoShuffleBtn')?.addEventListener('click', () => {
      store.shuffleItineraryVariant();
      store.setState({ activeTab: 'compare' });
      showToast('🔄 已為你重新組合 4 套不重複路線！');
    });
  }
}

function renderBottomNav(state) {
  const likedCount = Object.values(state.decisions).filter((v) => v === 'like' || v === 'must').length;
  const tabs = [
    { id: 'onboarding', icon: '🌍', label: '全球設定' },
    { id: 'swipe', icon: '🃏', label: '每日滑卡', badge: state.totalGameDays === 1 ? '1D' : `D${state.gameDay}` },
    { id: 'compare', icon: '⚖️', label: '4版推薦', badge: likedCount > 0 ? String(likedCount) : '' },
    { id: 'prep', icon: '🧳', label: '行前/旅途' },
  ];

  bottomNav.innerHTML = tabs
    .map(
      (t) => `
      <button type="button" class="nav-item ${state.activeTab === t.id ? 'active' : ''}" data-tab="${t.id}">
        <span class="nav-icon">${t.icon}</span>
        <span>${t.label}</span>
        ${t.badge ? `<span class="nav-badge">${t.badge}</span>` : ''}
      </button>`
    )
    .join('');

  bottomNav.querySelectorAll('[data-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.setState({ activeTab: btn.dataset.tab });
      appMain.scrollTop = 0;
    });
  });
}

async function renderApp(state) {
  renderHeader(state);
  renderBottomNav(state);

  if (state.activeTab === 'onboarding') {
    renderOnboardingView(appMain, state, store, showToast);
  } else if (state.activeTab === 'swipe') {
    await renderSwipeView(appMain, state, store, showToast, openModal);
  } else if (state.activeTab === 'compare') {
    renderCompareView(appMain, state, store, showToast, openModal);
  } else {
    renderPrepAndTripView(appMain, state, store, showToast, openModal);
  }
}

store.subscribe(renderApp);
renderApp(store.state);
