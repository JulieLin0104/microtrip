/**
 * 服務層接口定義 (Service Interfaces & Adapters)
 * ------------------------------------------------------------
 * 將商業邏輯與模擬資料層解耦，未來可直接替換為真實後端端點：
 * - LLM Multi-Source Search & Translation API（支援全球任一國家/城市）
 * - Naver Map / KakaoMap / Tabelog / Google Maps / Yelp / TripAdvisor API
 * - OpenWeather / JMA / KMA / Météo-France Weather API
 */

export const TravelAIService = {
  /**
   * 依全球目的地動態模擬當地語言多源在地檢索與預先快取
   * @param {Object} params - { destination, gameDay, totalGameDays, pace, anchors, avoidTags, categoryWeights }
   */
  async fetchDailyPreCachedDeck(params) {
    const dest = params.destination;
    return {
      cacheStatus: 'PRE_CACHED_ZERO_LATENCY',
      languageName: dest?.languageName || '當地語言',
      mapProvidersLabel: dest?.mapProvidersLabel || 'Google Maps / 在地平台',
      searchQueries: dest?.searchQueries || [
        `${dest?.city || 'Local'} authentic dining (${dest?.mapProvidersLabel || 'Google Maps'})`,
      ],
      filteredPopupCount: 4, // 明確排除短期快閃店
    };
  },

  generateItinerarySummaryLabel(versionKey, pace) {
    const paceText = pace === 'intense' ? '充實踩點節奏' : '慢活深度節奏';
    return `${versionKey === 'A' ? '方案 A' : '方案 B'} ・ ${paceText}`;
  },
};

export const LocalMapService = {
  /**
   * 依全球目的地國家自動切換當地慣用地圖與搜尋關鍵字
   * - 韓國 -> Naver Map（帶入韓文地標）
   * - 日本 -> Google Maps / Tabelog（帶入日文地標）
   * - 全球其他地區 -> Google Maps（帶入當地語言或官方地標名稱）
   */
  buildNavigationTarget(countryCode, localName, fallbackName, countryLabel = '') {
    const query = encodeURIComponent(localName || fallbackName);
    if (countryCode === 'KR') {
      return {
        provider: 'Naver Map',
        badge: '🇰🇷 韓國慣用 Naver Map',
        url: `https://map.naver.com/p/search/${query}`,
        queryText: localName || fallbackName,
        note: '已自動帶入韓文地標名稱，確保導航精準不迷路',
      };
    }
    if (countryCode === 'JP') {
      return {
        provider: 'Google Maps',
        badge: '🇯🇵 Google Maps（日文地標）',
        url: `https://www.google.com/maps/search/?api=1&query=${query}`,
        queryText: localName || fallbackName,
        note: '已自動帶入日文地標名稱與日本慣用圖資查詢',
      };
    }
    return {
      provider: 'Google Maps',
      badge: `🌍 Google Maps（${countryLabel || '當地語言'}地標）`,
      url: `https://www.google.com/maps/search/?api=1&query=${query}`,
      queryText: localName || fallbackName,
      note: '已自動帶入當地官方語言地標名稱與全球導航連結',
    };
  },
};

export const WeatherService = {
  getForecastByStage(destinationData, stage) {
    return stage === 'near' ? destinationData.weather.near : destinationData.weather.early;
  },
};

export const CalendarExportService = {
  buildICS(tripTitle, reservations) {
    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//MicroTrip//Daily Travel Planner//ZH',
      `X-WR-CALNAME:${tripTitle} 預約搶票提醒`,
    ];

    reservations.forEach((item, idx) => {
      const uid = `microtrip-res-${idx}-${Date.now()}@microtrip.app`;
      lines.push(
        'BEGIN:VEVENT',
        `UID:${uid}`,
        `DTSTAMP:20261201T090000Z`,
        `DTSTART;VALUE=DATE:${item.icsDate || '20261201'}`,
        `SUMMARY:[MicroTrip 預約] ${item.name} (${item.localName})`,
        `DESCRIPTION:${item.bookingNote}｜門檻：${item.bookingBadge}｜來源：${item.sourceTag || ''}`,
        'END:VEVENT'
      );
    });

    lines.push('END:VCALENDAR');
    return lines.join('\r\n');
  },
};
