(() => {
  if (window.top !== window || !["soundcloud.com", "www.soundcloud.com"].includes(location.hostname)) return;
  const defaults = {
    glass: true, blur: true, popup: true, seconds: 4, corner: "top", top: false, zoom: 1, discord: false, discordId: "",
    bg: "art", bgBlur: 52, dim: 54, frost: 36, tint: 72, radius: 16, accent: "#ff5500", sidebar: true, block: "", maxMin: 0,
    font: "SF Pro Text", anim: true, labels: true, cards: true, side: "right", tray: true, adblock: true,
    island: true, islandDock: "float", islandClock: true, islandHover: true, islandScale: 1, islandOnlyPlaying: false,
  };
  let cfg = { ...defaults };
  try { Object.assign(cfg, JSON.parse(localStorage.getItem("volna") || "{}")); } catch {}
  const post = (m) => window.ipc.postMessage(JSON.stringify(m));
  const $ = (s) => document.querySelector(s);

  // Встроенный блокировщик рекламы: перехват рекламных fetch/XHR-запросов до загрузки скриптов SoundCloud.
  const AD_URL_RE = /(\/audio-ads?\b|\/video-ads?\b|\/display-ads?\b|\/vast\b|\/promoted\b|promote\.soundcloud\.com|doubleclick\.net|googlesyndication\.com|googleadservices\.com|googletagservices\.com|imasdk\.googleapis\.com|adswizz\.com|tritondigital\.com|amazon-adsystem\.com|adnxs\.com|adsrvr\.org|rubiconproject\.com|pubmatic\.com|criteo\.|moatads\.com|adsafeprotected\.com)/i;
  let jsAdBlocked = 0, nativeAdBlocked = 0;
  const updateAdCounter = () => {
    const el = $("#volna-ad-count");
    if (el) el.textContent = String(nativeAdBlocked + jsAdBlocked);
  };
  const origFetch = window.fetch.bind(window);
  window.fetch = (input, init) => {
    const url = typeof input === "string" ? input : input?.url || "";
    if (cfg.adblock && AD_URL_RE.test(url)) {
      jsAdBlocked++;
      updateAdCounter();
      return Promise.resolve(new Response('{"collection":[],"ads":[]}', {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }));
    }
    return origFetch(input, init);
  };
  const origOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (method, url, ...rest) {
    if (cfg.adblock && typeof url === "string" && AD_URL_RE.test(url)) {
      jsAdBlocked++;
      updateAdCounter();
      return origOpen.call(this, "GET", 'data:application/json,{"collection":[],"ads":[]}', ...rest);
    }
    return origOpen.call(this, method, url, ...rest);
  };

  const css = `
    #volna-bg, #volna-side, #volna-panel, #volna-auth { display: none; }
    :root {
      --side: 58px;
      --ease-apple: cubic-bezier(0.16, 1, 0.3, 1);
      --ease-snap: cubic-bezier(0.2, 0.9, 0.3, 1);
      --shell: #08080a;
      --line: rgba(255, 255, 255, 0.08);
      --line-hi: rgba(255, 255, 255, 0.16);
      --rim: inset 0 1px 0 rgba(255, 255, 255, 0.2), inset 0 -1px 0 rgba(255, 255, 255, 0.05);
      --ui-font: var(--font), "Inter", -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI Variable Text", "Segoe UI", system-ui, sans-serif;
    }
    html.volna-labels { --side: 204px; }

    /* Спокойное тёмное Liquid Glass без лишнего свечения */
    #volna-panel, #volna-stats, #volna-auth {
      color: rgba(255, 255, 255, 0.94);
      font: 13.5px/1.45 var(--ui-font);
      background: rgba(22, 22, 26, 0.86);
      backdrop-filter: blur(var(--frost)) saturate(175%);
      -webkit-backdrop-filter: blur(var(--frost)) saturate(175%);
      border: 1px solid var(--line-hi);
      box-shadow: 0 24px 64px rgba(0, 0, 0, 0.56), 0 4px 16px rgba(0, 0, 0, 0.3), var(--rim);
      box-sizing: border-box;
    }

    html.volna-glass {
      background: var(--shell) !important;
      color-scheme: dark;
      scrollbar-color: rgba(255,255,255,0.18) transparent;
    }
    html.volna-glass body {
      background: transparent !important;
      font-family: var(--ui-font) !important;
      color: rgba(255, 255, 255, 0.92) !important;
      -webkit-font-smoothing: antialiased;
    }
    html.volna-glass ::-webkit-scrollbar { width: 8px; height: 8px; }
    html.volna-glass ::-webkit-scrollbar-track { background: transparent; }
    html.volna-glass ::-webkit-scrollbar-thumb {
      background: rgba(255, 255, 255, 0.16);
      border-radius: 999px;
      border: 2px solid transparent;
      background-clip: padding-box;
    }
    html.volna-glass ::-webkit-scrollbar-thumb:hover { background: rgba(255, 255, 255, 0.28); background-clip: padding-box; }

    /* Деликатный живой фон из обложки + спокойная тёмная вуаль */
    html.volna-glass #volna-bg {
      display: block;
      position: fixed;
      inset: -70px;
      z-index: -1;
      background: var(--shell) center / cover no-repeat;
      filter: blur(var(--bg-blur)) saturate(1.25) brightness(calc(1 - var(--dim)));
      transition: background-image 600ms ease, filter 300ms ease;
    }
    html.volna-glass #volna-bg::after {
      content: "";
      position: absolute;
      inset: 0;
      background: rgba(8, 8, 10, 0.56);
    }

    /* Прозрачные контейнеры SoundCloud — убираем все белые/серые подложки сайта */
    html.volna-glass :is(
      .l-container, .l-content, .l-fixed-top-one-column, .l-two-column, .l-three-column,
      .header__inner, .l-front-hero, .l-main, .l-fluid-fixed, .l-sidebar-right,
      .stream__list, .collectionSection, .collection, .userMain, .userStream,
      .listenEngagement, .listenDetails, .listenDetails__partialList, .trackList,
      .search, .searchTitle, .mixedSelectionModule, .modularHome, .homeStream,
      .sc-background-white, .sc-background-light, .sc-background-verylight, .g-background-default,
      .userInfoBar, .sound__footer, .soundActions, .l-footer
    ) {
      background: transparent !important;
      background-color: transparent !important;
      border-color: var(--line) !important;
    }
    html.volna-glass .l-container.l-content {
      padding-top: 66px !important;
      padding-bottom: 104px !important;
    }

    /* Чистая верхняя стеклянная панель встык с боковым меню */
    html.volna-glass .header {
      top: 0 !important;
      right: 0 !important;
      left: 0 !important;
      width: auto !important;
      height: 52px !important;
      border-radius: 0 !important;
      background: rgba(12, 12, 16, var(--tint)) !important;
      backdrop-filter: blur(var(--frost)) saturate(165%) !important;
      -webkit-backdrop-filter: blur(var(--frost)) saturate(165%) !important;
      border: 0 !important;
      border-bottom: 1px solid var(--line) !important;
      box-shadow: none !important;
      padding: 0 18px !important;
    }
    html.volna-glass .header__inner { height: 52px !important; align-items: center !important; }
    /* Когда включена наша боковая панель, убираем дублирующиеся лого и меню SoundCloud из верхней шапки */
    html.volna-glass.volna-side :is(.header__logo, .header__left > .header__navMenu) { display: none !important; }
    html.volna-glass.volna-side .header__middle { flex: 1 !important; max-width: 520px !important; margin-left: 0 !important; }
    html.volna-glass .header__navMenu > li > a,
    html.volna-glass .header__navMenu > li > button {
      border-radius: 10px !important;
      margin: 7px 2px !important;
      height: 36px !important;
      line-height: 36px !important;
      border: 0 !important;
      background: transparent !important;
      color: rgba(255, 255, 255, 0.62) !important;
      font-weight: 500 !important;
      transition: background 140ms var(--ease-apple), color 140ms var(--ease-apple) !important;
    }
    html.volna-glass .header__navMenu > li > a:hover,
    html.volna-glass .header__navMenu > li > a.selected {
      background: rgba(255, 255, 255, 0.08) !important;
      color: rgba(255, 255, 255, 0.96) !important;
    }
    html.volna-glass .headerSearch__input {
      background: rgba(255, 255, 255, 0.07) !important;
      border: 1px solid var(--line) !important;
      color: #fff !important;
      border-radius: 999px !important;
      height: 34px !important;
      padding: 0 36px 0 16px !important;
      transition: background 160ms ease, border-color 160ms ease !important;
    }
    html.volna-glass .headerSearch__input:focus {
      background: rgba(255, 255, 255, 0.12) !important;
      border-color: var(--line-hi) !important;
    }
    html.volna-glass .headerSearch__input::placeholder { color: rgba(255, 255, 255, 0.42) !important; }

    /* Парящий стеклянный док-плеер внизу по центру */
    html.volna-glass .playControls {
      bottom: 12px !important;
      left: 16px !important;
      right: 16px !important;
      width: auto !important;
      max-width: 1128px !important;
      margin: 0 auto !important;
      height: 60px !important;
      border-radius: 18px !important;
      background: transparent !important;
      border: 0 !important;
      overflow: visible !important;
    }
    html.volna-glass .playControls__bg {
      border-radius: 18px !important;
      background: rgba(18, 18, 22, calc(var(--tint) + 0.14)) !important;
      backdrop-filter: blur(var(--frost)) saturate(180%) !important;
      -webkit-backdrop-filter: blur(var(--frost)) saturate(180%) !important;
      border: 1px solid var(--line-hi) !important;
      box-shadow: 0 14px 36px -8px rgba(0, 0, 0, 0.56), var(--rim) !important;
    }
    html.volna-glass .playControls__inner {
      background: transparent !important;
      border: 0 !important;
      height: 60px !important;
      padding: 0 18px !important;
    }
    html.volna-glass .playControls__elements { height: 60px !important; align-items: center !important; }
    html.volna-glass .playbackTimeline__progressBackground {
      background: rgba(255, 255, 255, 0.14) !important;
      height: 3.5px !important;
      border-radius: 99px !important;
    }
    html.volna-glass .playbackTimeline__progressBar {
      background: var(--accent) !important;
      height: 3.5px !important;
      border-radius: 99px !important;
    }
    html.volna-glass .playbackTimeline__progressHandle {
      background: #fff !important;
      border: 0 !important;
      box-shadow: 0 1px 6px rgba(0, 0, 0, 0.45) !important;
    }
    html.volna-glass .playControls button {
      border-radius: 999px !important;
      transition: transform 120ms var(--ease-snap), background 140ms ease !important;
    }
    html.volna-glass .playControls button:hover { background-color: rgba(255, 255, 255, 0.09) !important; }
    html.volna-glass .playControls button:active { transform: scale(0.93) !important; }

    /* Типографика, ссылки, заголовки внутри SoundCloud */
    html.volna-glass :is(
      .l-container a, .l-container h1, .l-container h2, .l-container h3, .l-container h4,
      .playControls a, .sc-link-dark, .sc-link-primary, .sc-text-h1, .sc-text-h2, .sc-text-h3,
      .soundTitle__title, .compactTrackListItem__trackTitle, .commentItem__body
    ) {
      color: rgba(255, 255, 255, 0.92) !important;
    }
    html.volna-glass :is(
      .sc-text-light, .sc-link-light, .sc-link-secondary, .soundTitle__usernameText,
      .playbackSoundBadge__lightLink, .compactTrackListItem__user, .compactTrackListItem__number,
      .commentItem__createdAt, .sidebarHeader__more, .sc-ministats, .soundStats
    ) {
      color: rgba(255, 255, 255, 0.54) !important;
    }

    /* Вкладки разделов SoundCloud (Профиль, Библиотека, Поиск) → стеклянные сегменты */
    html.volna-glass :is(.g-tabs, .sc-tabs, .collectionNav, .profileTabs) {
      border-bottom: 1px solid var(--line) !important;
      padding-bottom: 8px !important;
      margin-bottom: 16px !important;
      gap: 6px !important;
    }
    html.volna-glass :is(.g-tabs-link, .g-tabs-link:visited) {
      border: 1px solid transparent !important;
      border-radius: 10px !important;
      padding: 6px 14px !important;
      color: rgba(255, 255, 255, 0.58) !important;
      font-weight: 500 !important;
      transition: background 140ms var(--ease-apple), color 140ms ease, border-color 140ms ease !important;
    }
    html.volna-glass .g-tabs-link:hover {
      background: rgba(255, 255, 255, 0.06) !important;
      color: #fff !important;
    }
    html.volna-glass .g-tabs-link.active {
      background: rgba(255, 255, 255, 0.11) !important;
      border-color: rgba(255, 255, 255, 0.14) !important;
      color: #fff !important;
    }

    /* Кнопки, теги и поля ввода внутри SoundCloud */
    html.volna-glass .sc-button {
      border-radius: 999px !important;
      background: rgba(255, 255, 255, 0.07) !important;
      border: 1px solid var(--line) !important;
      color: rgba(255, 255, 255, 0.9) !important;
      transition: background 140ms ease, border-color 140ms ease, transform 120ms var(--ease-snap) !important;
    }
    html.volna-glass .sc-button:hover {
      background: rgba(255, 255, 255, 0.13) !important;
      border-color: var(--line-hi) !important;
    }
    html.volna-glass .sc-button:active { transform: scale(0.96) !important; }
    html.volna-glass :is(.sc-button-selected, .sc-button-active) {
      border-color: color-mix(in srgb, var(--accent) 55%, transparent) !important;
      color: var(--accent) !important;
      background: color-mix(in srgb, var(--accent) 14%, transparent) !important;
    }
    html.volna-glass :is(.sc-button-cta, .sc-button-play, .sc-button-pause) {
      background: var(--accent) !important;
      border-color: transparent !important;
      color: #fff !important;
    }
    html.volna-glass :is(.sc-tag, .sc-tag-small, .soundTitle__tag) {
      background: rgba(255, 255, 255, 0.07) !important;
      border: 1px solid var(--line) !important;
      border-radius: 999px !important;
      color: rgba(255, 255, 255, 0.72) !important;
      padding: 2px 10px !important;
    }
    html.volna-glass :is(.sc-tag:hover, .soundTitle__tag:hover) {
      background: rgba(255, 255, 255, 0.13) !important;
      color: #fff !important;
    }

    /* Поля комментариев, фильтров и текстовые поля (убираем белые блоки SoundCloud) */
    html.volna-glass :is(.commentForm__wrapper, .commentForm, .commentForm__inputWrapper) {
      background: rgba(255, 255, 255, 0.04) !important;
      border: 1px solid var(--line) !important;
      border-radius: 14px !important;
      padding: 6px !important;
    }
    html.volna-glass :is(.commentForm__input, .textfield__input, .sc-input, .l-container input[type="text"], .l-container input[type="search"], .l-container textarea) {
      background: rgba(255, 255, 255, 0.06) !important;
      border: 1px solid var(--line) !important;
      border-radius: 10px !important;
      color: #fff !important;
      padding: 6px 12px !important;
    }
    html.volna-glass :is(.commentForm__input:focus, .textfield__input:focus, .sc-input:focus) {
      border-color: var(--line-hi) !important;
      background: rgba(255, 255, 255, 0.1) !important;
    }

    /* Обложки, карусели, карточки треков, плейлисты и треклисты */
    html.volna-glass :is(.image__full, .sc-artwork) {
      border-radius: calc(var(--radius) * 0.68) !important;
    }
    html.volna-glass :is(.playableTile, .audibleTile) {
      background: rgba(255, 255, 255, 0.035) !important;
      border: 1px solid var(--line) !important;
      border-radius: var(--radius) !important;
      padding: 10px !important;
      transition: background 160ms var(--ease-apple), border-color 160ms var(--ease-apple) !important;
    }
    html.volna-glass :is(.playableTile:hover, .audibleTile:hover) {
      background: rgba(255, 255, 255, 0.07) !important;
      border-color: rgba(255, 255, 255, 0.14) !important;
    }
    html.volna-glass .tileGallery__sliderButton {
      background: rgba(20, 20, 24, 0.84) !important;
      backdrop-filter: blur(18px) !important;
      border: 1px solid var(--line-hi) !important;
      border-radius: 50% !important;
      color: #fff !important;
      box-shadow: 0 6px 18px rgba(0, 0, 0, 0.4) !important;
    }
    html.volna-cards :is(.soundList__item, .searchList__item, .sidebarModule) {
      background: rgba(255, 255, 255, 0.038) !important;
      border: 1px solid var(--line) !important;
      border-radius: var(--radius) !important;
      padding: 14px !important;
      margin-bottom: 10px !important;
      transition: background 160ms var(--ease-apple), border-color 160ms var(--ease-apple) !important;
    }
    html.volna-cards :is(.soundList__item, .searchList__item):hover {
      background: rgba(255, 255, 255, 0.068) !important;
      border-color: rgba(255, 255, 255, 0.13) !important;
    }
    /* Строки треков внутри альбомов и плейлистов */
    html.volna-glass :is(.compactTrackList__item, .trackItem) {
      background: transparent !important;
      border: 0 !important;
      border-radius: 10px !important;
      transition: background 140ms ease !important;
    }
    html.volna-glass :is(.compactTrackList__item:hover, .trackItem:hover) {
      background: rgba(255, 255, 255, 0.06) !important;
    }
    html.volna-glass :is(.compactTrackList__item.active, .trackItem.active, .trackItem.m-playing) {
      background: color-mix(in srgb, var(--accent) 14%, transparent) !important;
    }
    html.volna-glass .compactTrackList__moreLink {
      background: rgba(255, 255, 255, 0.05) !important;
      border-radius: 10px !important;
      border: 1px solid var(--line) !important;
      color: rgba(255, 255, 255, 0.72) !important;
    }

    /* Шапки треков и профилей артистов (убираем угловатые чёрные плашки SoundCloud) */
    html.volna-glass :is(.fullHero, .profileHeader, .l-front-hero) {
      border-radius: 20px !important;
      overflow: hidden !important;
      border: 1px solid var(--line) !important;
      margin-top: 8px !important;
    }
    html.volna-glass :is(.soundTitle__titleHeroContainer, .soundTitle__usernameHeroContainer, .profileHeaderInfo__userName, .profileHeaderInfo__additional) {
      background: rgba(14, 14, 18, 0.62) !important;
      backdrop-filter: blur(18px) !important;
      border-radius: 10px !important;
      padding: 4px 10px !important;
    }

    /* Выпадающие меню, автодополнение поиска, очередь (Next Up), громкость и модалки SoundCloud → Liquid Glass */
    html.volna-glass :is(
      .dropdownMenu, .dropdownContent, .moreActions, .headerMenu, .profileMenu,
      .notificationsList, .searchResults, .autocomplete, .g-popup, .popover
    ) {
      background: rgba(22, 22, 27, 0.9) !important;
      backdrop-filter: blur(36px) saturate(180%) !important;
      -webkit-backdrop-filter: blur(36px) saturate(180%) !important;
      border: 1px solid var(--line-hi) !important;
      border-radius: 14px !important;
      box-shadow: 0 20px 48px rgba(0, 0, 0, 0.56), var(--rim) !important;
      color: #fff !important;
      overflow: hidden !important;
    }
    html.volna-glass :is(.moreActions__button, .headerMenu__link, .profileMenu__link, .autocomplete__item) {
      background: transparent !important;
      color: rgba(255, 255, 255, 0.86) !important;
      border-color: var(--line) !important;
    }
    html.volna-glass :is(.moreActions__button:hover, .headerMenu__link:hover, .profileMenu__link:hover, .autocomplete__item:hover) {
      background: rgba(255, 255, 255, 0.09) !important;
      color: #fff !important;
    }
    /* Очередь воспроизведения (Next Up) */
    html.volna-glass :is(.playControlsPanel, .queue, .queue__panel, .queue__itemsHeight) {
      background: rgba(18, 18, 23, 0.92) !important;
      backdrop-filter: blur(40px) saturate(180%) !important;
      -webkit-backdrop-filter: blur(40px) saturate(180%) !important;
      border-color: var(--line-hi) !important;
      color: #fff !important;
    }
    html.volna-glass .playControlsPanel {
      border-radius: 18px !important;
      border: 1px solid var(--line-hi) !important;
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.62), var(--rim) !important;
      bottom: 82px !important;
      overflow: hidden !important;
    }
    html.volna-glass .queue__hide, html.volna-glass .queue__clear { color: rgba(255,255,255,0.72) !important; }
    html.volna-glass .queueItemView { background: transparent !important; border-radius: 10px !important; }
    html.volna-glass .queueItemView:hover { background: rgba(255, 255, 255, 0.06) !important; }
    html.volna-glass .queueItemView.m-active { background: color-mix(in srgb, var(--accent) 16%, transparent) !important; }
    /* Ползунок громкости */
    html.volna-glass .volume__sliderWrapper {
      background: rgba(22, 22, 27, 0.92) !important;
      backdrop-filter: blur(28px) !important;
      border: 1px solid var(--line-hi) !important;
      border-radius: 14px !important;
      box-shadow: 0 12px 32px rgba(0, 0, 0, 0.5) !important;
    }
    html.volna-glass .volume__sliderProgress { background: var(--accent) !important; }
    /* Модальные окна самого SoundCloud (Поделиться, Добавить в плейлист и т.п.) */
    html.volna-glass .modalWhiteout {
      background: rgba(6, 6, 10, 0.66) !important;
      backdrop-filter: blur(10px) !important;
    }
    html.volna-glass .modal__modal {
      background: rgba(22, 22, 26, 0.94) !important;
      backdrop-filter: blur(40px) saturate(180%) !important;
      border: 1px solid var(--line-hi) !important;
      border-radius: 20px !important;
      box-shadow: 0 28px 72px rgba(0, 0, 0, 0.65), var(--rim) !important;
      color: #fff !important;
    }

    html.volna-glass .sc-border-light-bottom,
    html.volna-glass .sc-border-light-right,
    html.volna-glass .sc-border-light-top { border-color: var(--line) !important; }

    /* Левая стеклянная панель в духе SoundCloud Desktop + macOS */
    html.volna-side body { margin-left: var(--side) !important; }
    html.volna-side .header { left: var(--side) !important; right: 0 !important; width: auto !important; }
    html.volna-side .playControls { left: calc(var(--side) + 16px) !important; right: 16px !important; }
    html #volna-side {
      display: flex; flex-direction: column; gap: 2px;
      position: fixed; inset: 0 auto 0 0;
      width: var(--side); padding: 10px 8px 12px;
      background: rgba(14, 14, 18, var(--tint));
      backdrop-filter: blur(var(--frost)) saturate(165%);
      -webkit-backdrop-filter: blur(var(--frost)) saturate(165%);
      border-right: 1px solid var(--line);
      color: rgba(255, 255, 255, 0.92);
      font: 13px var(--ui-font);
      box-sizing: border-box;
      z-index: 99999;
      transition: width 260ms var(--ease-apple);
    }
    .volna-brand {
      display: flex; align-items: center; justify-content: space-between;
      height: 36px; padding: 0 4px; margin-bottom: 8px;
    }
    .volna-brand-left { display: flex; align-items: center; gap: 10px; min-width: 0; overflow: hidden; }
    .volna-mark {
      width: 30px; height: 30px; border-radius: 9px; flex: none;
      background: rgba(255, 255, 255, 0.1);
      border: 1px solid rgba(255, 255, 255, 0.14);
      display: flex; align-items: center; justify-content: center; gap: 2.5px;
    }
    .volna-mark i { display: block; width: 2.5px; border-radius: 99px; background: #fff; }
    .volna-mark i:nth-child(1) { height: 7px; }
    .volna-mark i:nth-child(2) { height: 14px; background: var(--accent); }
    .volna-mark i:nth-child(3) { height: 10px; }
    .volna-brand-name { font-size: 14.5px; font-weight: 700; letter-spacing: -0.2px; color: #fff; display: none; white-space: nowrap; }
    html.volna-labels .volna-brand-name { display: inline; }
    #volna-collapse {
      width: 28px; height: 28px; border: 0; border-radius: 8px; flex: none;
      background: transparent; color: rgba(255, 255, 255, 0.48); cursor: pointer;
      display: inline-flex; align-items: center; justify-content: center;
      transition: background 140ms ease, color 140ms ease;
    }
    #volna-collapse:hover { background: rgba(255, 255, 255, 0.08); color: #fff; }
    html:not(.volna-labels) .volna-brand { justify-content: center; }
    html:not(.volna-labels) .volna-brand-left { display: none; }

    .volna-sep { height: 1px; background: var(--line); margin: 8px 6px; }

    #volna-side > a, #volna-side > button {
      position: relative;
      display: flex; align-items: center; justify-content: center; gap: 10px;
      height: 36px; flex: none; border: 1px solid transparent; border-radius: 10px;
      background: transparent; color: rgba(255, 255, 255, 0.58) !important;
      font: 500 13px var(--ui-font); text-decoration: none !important; cursor: pointer;
      transition: background 140ms var(--ease-apple), color 140ms var(--ease-apple), border-color 140ms var(--ease-apple);
    }
    #volna-side > :is(a, button) svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 1.75; stroke-linecap: round; stroke-linejoin: round; flex: none; }
    #volna-side span { display: none; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    html.volna-labels #volna-side span { display: inline; }
    html.volna-labels #volna-side > :is(a, button) { justify-content: flex-start; padding: 0 12px; }
    #volna-side > :is(a, button):hover { background: rgba(255, 255, 255, 0.06); color: rgba(255, 255, 255, 0.96) !important; }
    #volna-side > :is(a, button).active {
      border-color: rgba(255, 255, 255, 0.16);
      background: linear-gradient(90deg, rgba(255, 255, 255, 0.11), rgba(255, 255, 255, 0.04));
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.1);
      color: #fff !important;
    }
    #volna-side > :is(a, button).active::before {
      content: ""; position: absolute; left: 4px; top: 50%;
      width: 3px; height: 16px; border-radius: 99px;
      background: var(--accent); transform: translateY(-50%);
    }
    #volna-open-now { margin-top: auto !important; }
    html:not(.volna-side) #volna-side {
      inset: auto auto 86px 14px; width: auto; height: auto;
      border-radius: 14px; padding: 5px; border: 1px solid var(--line-hi);
      box-shadow: 0 12px 30px rgba(0,0,0,0.45);
    }
    html:not(.volna-side) #volna-side > :not(#volna-gear) { display: none; }
    html:not(.volna-side) #volna-gear { width: 38px; height: 38px; margin: 0; }

    /* Модальные окна (Настройки, Статистика, Вход) */
    #volna-panel, #volna-stats, #volna-auth {
      position: fixed; inset: 0; margin: auto; z-index: 100000;
      border-radius: 20px;
      animation: volna-pop 220ms var(--ease-apple);
    }
    @keyframes volna-pop {
      from { opacity: 0; transform: scale(0.96) translateY(6px); }
      to { opacity: 1; transform: scale(1) translateY(0); }
    }
    #volna-panel { width: min(760px, 92vw); height: min(550px, 84vh); overflow: hidden; }
    #volna-panel aside {
      width: 214px; padding: 14px 10px;
      background: rgba(0, 0, 0, 0.24);
      border-right: 1px solid var(--line);
      display: flex; flex-direction: column; gap: 2px;
    }
    #volna-panel aside .p-head {
      font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.7px;
      color: rgba(255, 255, 255, 0.38); padding: 4px 10px 8px;
    }
    #volna-panel aside button {
      position: relative; display: flex; align-items: center; gap: 10px;
      text-align: left; border: 1px solid transparent; border-radius: 10px;
      padding: 8px 11px; background: none; color: rgba(255, 255, 255, 0.62);
      font: 500 13px var(--ui-font); cursor: pointer;
      transition: background 140ms ease, color 140ms ease, border-color 140ms ease;
    }
    #volna-panel aside button svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; flex: none; }
    #volna-panel aside button:hover { background: rgba(255, 255, 255, 0.06); color: #fff; }
    #volna-panel aside button.active {
      background: rgba(255, 255, 255, 0.11);
      border-color: rgba(255, 255, 255, 0.14);
      color: #fff;
    }
    #volna-panel aside button.active::before {
      content: ""; position: absolute; left: 3px; top: 50%;
      width: 3px; height: 15px; border-radius: 99px;
      background: var(--accent); transform: translateY(-50%);
    }
    #volna-panel aside #volna-reset { margin-top: auto; color: rgba(255, 255, 255, 0.5); }
    #volna-panel aside #volna-close {
      justify-content: center; background: #fff; color: #0e0e12; font-weight: 600; margin-top: 4px;
    }
    #volna-panel aside #volna-close:hover { background: #e8e8ee; color: #0e0e12; }

    #volna-panel main { flex: 1; overflow: auto; padding: 18px 24px 22px; }
    #volna-panel section { display: none; }
    #volna-panel section.active { display: block; animation: volna-fade 160ms ease; }
    @keyframes volna-fade { from { opacity: 0; transform: translateY(3px); } }
    #volna-panel h3 { color: #fff; font-size: 18px; font-weight: 650; letter-spacing: -0.25px; margin: 0 0 14px; }
    #volna-panel .group {
      background: rgba(255, 255, 255, 0.04);
      border: 1px solid var(--line);
      border-radius: 14px;
      padding: 2px 14px;
      margin-bottom: 12px;
    }
    #volna-panel label {
      display: flex; justify-content: space-between; align-items: center; gap: 16px;
      min-height: 44px; margin: 0; color: rgba(255, 255, 255, 0.9); font-size: 13px;
      border-bottom: 1px solid var(--line);
    }
    #volna-panel .group label:last-child { border-bottom: 0; }
    #volna-panel :is(select, input[type=text], input[type=range]) { width: 192px; margin: 0; accent-color: var(--accent); }
    #volna-panel :is(select, input[type=text]) {
      color: #fff; background: rgba(255, 255, 255, 0.08);
      border: 1px solid var(--line); border-radius: 9px;
      padding: 0 10px; box-sizing: border-box; height: 32px; font: 12.5px var(--ui-font);
    }
    #volna-panel select option { background: #18181c; color: #fff; }
    #volna-panel input[type=color] {
      width: 36px; height: 26px; border: 1px solid var(--line-hi);
      border-radius: 8px; background: transparent; padding: 2px; cursor: pointer;
    }
    /* Аккуратные переключатели iOS */
    #volna-panel input[type=checkbox] {
      appearance: none; width: 42px; height: 24px; margin: 0; flex: none;
      border-radius: 999px; background: rgba(255, 255, 255, 0.16);
      border: 1px solid rgba(255, 255, 255, 0.1);
      position: relative; cursor: pointer;
      transition: background 180ms ease;
    }
    #volna-panel input[type=checkbox]::after {
      content: ""; position: absolute; top: 2px; left: 2px; width: 18px; height: 18px;
      border-radius: 999px; background: #fff;
      box-shadow: 0 1px 4px rgba(0, 0, 0, 0.35);
      transition: left 200ms var(--ease-apple);
    }
    #volna-panel input[type=checkbox]:checked { background: #30d158; border-color: transparent; }
    #volna-panel input[type=checkbox]:checked::after { left: 20px; }

    #volna-panel section button, #volna-stats button, #volna-auth button {
      color: #0e0e12; background: #fff; border: 0; border-radius: 999px;
      padding: 9px 18px; margin: 10px 8px 0 0; cursor: pointer;
      font: 600 13px var(--ui-font);
      transition: transform 120ms var(--ease-snap), background 140ms ease;
    }
    #volna-panel section button:hover, #volna-stats button:hover, #volna-auth button:hover { background: #e8e8ee; }
    #volna-panel section button:active, #volna-stats button:active, #volna-auth button:active { transform: scale(0.96); }
    #volna-auth button.ghost, #volna-panel section button.ghost {
      color: #fff; background: rgba(255, 255, 255, 0.1);
      border: 1px solid var(--line-hi);
    }
    #volna-auth button.ghost:hover, #volna-panel section button.ghost:hover { background: rgba(255, 255, 255, 0.16); }

    #volna-stats :is(h2, h3, p), #volna-auth :is(h2, p) { color: #fff; margin: 10px 0 6px; }
    #volna-stats { display: none; width: min(460px, 90vw); height: min(580px, 84vh); overflow: auto; padding: 24px 26px; }
    #volna-stats .bars {
      display: flex; align-items: flex-end; gap: 10px; height: 120px;
      background: rgba(255, 255, 255, 0.04); border: 1px solid var(--line);
      border-radius: 14px; padding: 14px 12px 10px; margin: 12px 0;
      font-variant-numeric: tabular-nums;
    }
    #volna-stats .bars div { flex: 1; text-align: center; }
    #volna-stats .bars i { display: block; min-height: 4px; border-radius: 6px; background: var(--accent); }
    #volna-auth { width: min(450px, 92vw); height: fit-content; max-height: 86vh; overflow: auto; padding: 24px 26px; }
    #volna-auth p { color: rgba(255, 255, 255, 0.72); line-height: 1.5; font-size: 13px; }
    #volna-auth input {
      width: 100%; box-sizing: border-box; margin-top: 10px; padding: 9px 12px; border-radius: 10px;
      border: 1px solid var(--line-hi); background: rgba(0, 0, 0, 0.32); color: #fff;
      font: 13px Consolas, monospace;
    }
    #volna-auth-err { display: block; color: #ff6b81; margin-top: 8px; min-height: 16px; }
    html.volna-noanim * { transition: none !important; animation: none !important; }

    /* Скрытие баннеров, рекламных блоков, промо-треков и апселлов SoundCloud */
    html.volna-adblock :is(
      .l-product-banners, .header__upsellWrapper, .upsell, .upsellBanner, .sidebarUpsell,
      .l-upsell, .promotedTrack, .visualAd, .audioAd, .ad-wrapper, .ad-container, .adSlot,
      [class*="AdSlot"], [class*="adSlot"], [id*="google_ads"], [id*="div-gpt-ad"],
      iframe[src*="doubleclick"], iframe[src*="googlesyndication"], iframe[src*="adswizz"],
      .soundList__item:has(.sc-promoted-icon), .soundList__item:has([class*="promoted"])
    ) { display: none !important; }

    html.volna-mini, html.volna-mini body { overflow: hidden !important; margin: 0 !important; }
    html.volna-mini body { visibility: hidden; }
    html.volna-mini .playControls {
      visibility: visible !important; position: fixed !important;
      top: 0 !important; bottom: auto !important; left: 0 !important; right: 0 !important;
      max-width: none !important; width: 100% !important; height: 48px !important; border-radius: 0 !important;
    }
  `;

  // Статистика хранится только на этом компьютере.
  let stats = { days: {}, artists: {}, tracks: {} };
  try { Object.assign(stats, JSON.parse(localStorage.getItem("volna-stats") || "{}")); } catch {}
  const dayKey = (ago) => { const d = new Date(); d.setDate(d.getDate() - ago); return d.toLocaleDateString("sv"); };
  const clock = (s) => s >= 3600 ? `${(s / 3600).toFixed(1)} ч` : `${Math.round(s / 60)} мин`;

  function count(t) {
    for (const [group, key] of [["days", dayKey(0)], ["artists", t.artist], ["tracks", t.title]])
      stats[group][key] = (Object.hasOwn(stats[group], key) ? stats[group][key] : 0) + 1;
    try { localStorage.setItem("volna-stats", JSON.stringify(stats)); } catch {}
  }

  function showStats() {
    const box = $("#volna-stats");
    const el = (tag, text, cls) => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; return e; };
    const week = [6, 5, 4, 3, 2, 1, 0].map((ago) => [dayKey(ago), stats.days[dayKey(ago)] || 0]);
    const max = Math.max(1, ...week.map((d) => d[1]));
    const chart = el("div", "", "bars");
    for (const [day, sec] of week) {
      const col = el("div", ""), bar = el("i", "");
      bar.style.height = `${(sec / max) * 86}px`;
      col.title = clock(sec);
      col.append(bar, el("small", day.slice(8)));
      chart.append(col);
    }
    const close = el("button", "Закрыть");
    close.onclick = () => (box.style.display = "none");
    box.replaceChildren(el("h2", "Статистика прослушиваний"),
      el("p", `Сегодня: ${clock(week[6][1])} · За 7 дней: ${clock(week.reduce((a, d) => a + d[1], 0))}`), chart);
    for (const [name, group] of [["Топ артистов", "artists"], ["Топ треков", "tracks"]]) {
      box.append(el("h3", name));
      Object.entries(stats[group]).sort((a, b) => b[1] - a[1]).slice(0, 5)
        .forEach(([k, v], i) => box.append(el("p", `${i + 1}. ${k} · ${clock(v)}`)));
    }
    box.append(el("h3", "Недавнее"));
    let recent = [];
    try { recent = JSON.parse(localStorage.getItem("volna-history") || "[]"); } catch {}
    for (const name of recent.slice(0, 10)) box.append(el("p", name));
    box.append(close);
    box.style.display = "block";
  }

  function background(art) {
    let own = "";
    try { own = localStorage.getItem("volna-bg") || ""; } catch {}
    const src = cfg.bg === "own" ? own : cfg.bg === "art" ? art : "";
    const el = $("#volna-bg");
    if (el) el.style.backgroundImage = src ? `url("${src}")` : "";
  }

  // Свой фон уменьшаем, чтобы он поместился в память браузера.
  async function pick(file) {
    if (!file) return;
    try {
      const img = await createImageBitmap(file);
      const k = Math.min(1, 1920 / img.width);
      const c = document.createElement("canvas");
      c.width = img.width * k;
      c.height = img.height * k;
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      localStorage.setItem("volna-bg", c.toDataURL("image/jpeg", 0.85));
      cfg.bg = "own";
      $('[data-k="bg"]').value = "own";
      apply();
    } catch {
      $("#volna-file-status").textContent = "Не удалось сохранить картинку";
    }
  }

  const art = () => track()?.art.replace("t50x50", "t500x500") || "";

  function apply() {
    const root = document.documentElement;
    root.classList.toggle("volna-glass", cfg.glass);
    root.classList.toggle("volna-side", cfg.sidebar);
    root.classList.toggle("volna-labels", cfg.labels && cfg.sidebar);
    root.classList.toggle("volna-cards", cfg.cards);
    root.classList.toggle("volna-noanim", !cfg.anim);
    root.classList.toggle("volna-adblock", !!cfg.adblock);
    root.style.setProperty("--font", `"${cfg.font}"`);
    const vars = {
      accent: cfg.accent, radius: `${cfg.radius}px`, frost: `${cfg.frost}px`, tint: cfg.tint / 100,
      dim: cfg.dim / 100, "bg-blur": `${cfg.bgBlur}px`,
    };
    for (const [k, v] of Object.entries(vars)) root.style.setProperty(`--${k}`, v);
    background(art());
    try { localStorage.setItem("volna", JSON.stringify(cfg)); } catch {}
    post({ type: "window", top: cfg.top, zoom: cfg.zoom, tray: cfg.tray, adblock: !!cfg.adblock });
    syncIsland();
  }

  let lastIsland = "";
  function syncIsland(force = false) {
    const t = track();
    const bar = $(".playbackTimeline__progressWrapper");
    const playing = !!$(".playControl.playing");
    const payload = {
      type: "island",
      enabled: !!cfg.island,
      dock: cfg.islandDock,
      clock: !!cfg.islandClock,
      hover: !!cfg.islandHover,
      scale: cfg.islandScale,
      onlyPlaying: !!cfg.islandOnlyPlaying,
      accent: cfg.accent,
      playing,
      liked: !!$(".playbackSoundBadge__like.sc-button-selected"),
      title: t?.title || "",
      artist: t?.artist || "",
      art: t?.art ? t.art.replace("t50x50", "t200x200") : "",
      elapsed: +bar?.getAttribute("aria-valuenow") || 0,
      duration: +bar?.getAttribute("aria-valuemax") || 0,
    };
    const json = JSON.stringify(payload);
    if (force || json !== lastIsland) {
      lastIsland = json;
      window.ipc.postMessage(json);
    }
  }

  function track() {
    const link = $(".playbackSoundBadge__titleLink");
    if (!link) return null;
    const art = $(".playbackSoundBadge__avatar span")?.style.backgroundImage.match(/url\("(.+)"\)/)?.[1];
    return {
      type: "track", title: link.title, artist: $(".playbackSoundBadge__lightLink")?.title || "",
      art: art || "", accent: cfg.accent, seconds: cfg.seconds, corner: cfg.corner, side: cfg.side,
    };
  }
  window.volna = {
    panel() {
      const p = $("#volna-panel");
      if (!p) return;
      const open = p.style.display !== "flex";
      p.style.display = open ? "flex" : "none";
      if (open) post({ type: "adcount" });
    },
    now() { const t = track(); if (t) post(t); },
    setAdCount(n) { nativeAdBlocked = Number(n) || 0; updateAdCounter(); },
    showAuth(port) {
      const box = $("#volna-auth");
      if (!box) return;
      const addr = $("#volna-auth-port");
      if (addr && port) addr.textContent = `127.0.0.1:${port}`;
      const err = $("#volna-auth-err");
      if (err) err.textContent = "";
      box.style.display = "block";
    },
    hideAuth() { const box = $("#volna-auth"); if (box) box.style.display = "none"; },
    authError(msg) { const err = $("#volna-auth-err"); if (err) err.textContent = msg || ""; },
  };

  const AUTH_SELECTORS = [
    ".loginButton", ".signupButton", ".sc-button-login", ".sc-button-signup",
    ".frontHero__loginButton", ".frontHero__ctaButton", ".header__loginMenu button",
    ".header__loginMenu a", "a[href='/signin']", "a[href^='/signin?']",
    "a[href^='/signup']", "a[href^='/connect']", "a[href*='secure.soundcloud.com']",
  ].join(",");

  document.addEventListener("click", (e) => {
    const btn = e.target?.closest?.(AUTH_SELECTORS);
    if (!btn) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    post({ type: "login" });
  }, true);

  document.addEventListener("DOMContentLoaded", () => {
    const check = (k, name) => `<label>${name}<input type="checkbox" data-k="${k}"></label>`;
    const range = (k, name, max) => `<label>${name}<input type="range" min="0" max="${max}" data-k="${k}"></label>`;
    const select = (k, name, list) => `<label>${name}<select data-k="${k}">${list.map(([v, t]) => `<option value="${v}">${t}</option>`).join("")}</select></label>`;
    const grp = (inner) => `<div class="group">${inner}</div>`;
    document.head.insertAdjacentHTML("beforeend", `<style>${css}</style>`);
    const icon = (d) => `<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`;
    const item = (d, name, href, id, cls = "") => {
      const tag = href ? "a" : "button";
      return `<${tag} ${href ? `href="${href}"` : `id="${id}"`} class="${cls}${href === location.pathname ? " active" : ""}" title="${name}">${icon(d)}<span>${name}</span></${tag}>`;
    };
    const pages = [
      ["Внешний вид", "M12 3a9 9 0 1 0 9 9c0-.5-.4-1-1-1h-2.5a2.5 2.5 0 0 1 0-5H18a1 1 0 0 0 1-1 4 4 0 0 0-7-2z",
        grp(check("glass", "Liquid Glass (macOS / iOS 27)") + check("cards", "Карточки треков") + check("anim", "Плавные анимации"))
        + grp(range("frost", "Размытие стекла", 60) + range("tint", "Плотность стекла", 92) + range("radius", "Скругление", 24)
          + `<label>Цвет акцента<input type="color" data-k="accent"></label>`
          + select("font", "Шрифт", [["SF Pro Text", "SF Pro / Inter"], ["Segoe UI Variable", "Segoe UI Variable"], ["Bahnschrift", "Bahnschrift"], ["Georgia", "Georgia"]]))],
      ["Фон", "M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zm3 11l3-4 3 3 2-2 4 3",
        grp(select("bg", "Источник фона", [["art", "Обложка трека"], ["own", "Своя картинка"], ["none", "Тёмный фон"]])
          + `<label>Своя картинка<input type="file" id="volna-file" accept="image/*"></label><small id="volna-file-status"></small>`)
        + grp(range("bgBlur", "Размытие фона", 70) + range("dim", "Затемнение", 85))],
      ["Меню и окно", "M4 5h16v14H4zM9 5v14",
        grp(check("sidebar", "Боковая панель") + check("labels", "Подписи в меню") + check("tray", "Сворачивать в трей")
          + check("top", "Поверх всех окон") + select("zoom", "Масштаб", [[0.85, "85%"], [0.9, "90%"], [1, "100%"], [1.15, "115%"]]))],
      ["Dynamic Island", "M6 8h12a4 4 0 0 1 0 8H6a4 4 0 0 1 0-8z",
        grp(check("island", "Динамический остров (поверх всех окон)")
          + select("islandDock", "Крепление", [["float", "Парящий (iPhone)"], ["dock", "К верхнему краю (Notch)"]])
          + check("islandClock", "Часы в пилюле")
          + check("islandHover", "Раскрывать при наведении")
          + select("islandScale", "Размер острова", [[0.85, "85%"], [1, "100%"], [1.15, "115%"], [1.25, "125%"]])
          + check("islandOnlyPlaying", "Только во время игры"))
        + `<p style="opacity:.55;font-size:12px;margin:4px 4px">Сочетание <b>Ctrl+Alt+O</b> раскрывает или сворачивает остров из любого окна Windows.</p>`],
      ["Оверлей", "M5 6h14v9H5zM9 18h6",
        grp(check("popup", "Уведомление при смене трека") + select("side", "Сторона", [["right", "Справа"], ["left", "Слева"]])
          + select("corner", "Положение", [["top", "Сверху"], ["bottom", "Снизу"]]) + select("seconds", "Длительность", [[2, "2 с"], [4, "4 с"], [8, "8 с"], [15, "15 с"]]))],
      ["Воспроизведение", "M9 18V5l12-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zm12-2a3 3 0 1 1-6 0 3 3 0 0 1 6 0z",
        grp(check("adblock", "Блокировщик рекламы SoundCloud")
          + `<label>Заблокировано рекламных запросов<b id="volna-ad-count" style="color:var(--accent);font-variant-numeric:tabular-nums">0</b></label>`)
        + grp(`<label>Пропускать (через запятую)<input type="text" data-k="block" placeholder="артист, слово"></label>`
          + select("maxMin", "Пропускать длиннее", [[0, "Выкл"], [6, "6 мин"], [10, "10 мин"], [20, "20 мин"]])
          + select("sleep", "Таймер сна", [[0, "Выкл"], [15, "15 мин"], [30, "30 мин"], [60, "60 мин"]]))],
      ["Discord и аккаунт", "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-7 9a7 7 0 0 1 14 0",
        grp(check("discord", "Статус в Discord") + `<label>Application ID<input type="text" data-k="discordId"></label>`)
        + `<button id="volna-signup">Войти через браузер</button><button id="volna-logout" class="ghost">Выйти из аккаунта</button>`],
    ];
    document.body.insertAdjacentHTML("beforeend", `<div id="volna-bg"></div>
      <nav id="volna-side">
        <div class="volna-brand">
          <div class="volna-brand-left"><div class="volna-mark"><i></i><i></i><i></i></div><b class="volna-brand-name">Волна</b></div>
          <button id="volna-collapse" title="Свернуть / развернуть меню">${icon("M4 6h16M4 12h16M4 18h16")}</button>
        </div>
        ${item("M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z", "Главная", "/discover")}
        ${item("M4 6h16M4 12h16M4 18h10", "Лента", "/feed")}
        ${item("M5 4v16M10 4v16M15 5l5 15", "Библиотека", "/you/library")}
        ${item("M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-3 4.5 4.5 0 0 1 8 3c0 6-8 11-8 11z", "Лайки", "/you/likes")}
        <div class="volna-sep"></div>
        ${item("M9 18V5l11-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zm11-2a3 3 0 1 1-6 0 3 3 0 0 1 6 0z", "Сейчас играет", "", "volna-open-now", "last")}
        ${item("M5 20V10M12 20V4M19 20v-7", "Статистика", "", "volna-show-stats")}
        ${item("M4 7h10m4 0h2M4 17h4m4 0h8M16 4v6M10 14v6", "Настройки", "", "volna-gear")}
      </nav>
      <div id="volna-panel">
        <aside>
          <div class="p-head">Настройки</div>
          ${pages.map(([n, d], i) => `<button class="${i ? "" : "active"}">${icon(d)}${n}</button>`).join("")}
          <button id="volna-reset">Сбросить вид</button>
          <button id="volna-close">Готово</button>
        </aside>
        <main>${pages.map(([n, , html], i) => `<section class="${i ? "" : "active"}"><h3>${n}</h3>${html}</section>`).join("")}</main>
      </div>
      <div id="volna-stats"></div>
      <div id="volna-auth">
        <h2 style="margin-top:0">Вход через обычный браузер</h2>
        <p>Открыли страницу входа в вашем браузере (<code id="volna-auth-port">127.0.0.1:45821</code>). Войдите на SoundCloud и нажмите на панели закладок кнопку <b>«Вернуться в Волну»</b> — приложение войдёт в аккаунт автоматически.</p>
        <div>
          <button id="volna-auth-reopen">Открыть браузер ещё раз</button>
          <button id="volna-auth-close" class="ghost">Закрыть</button>
        </div>
        <hr style="border:0;border-top:1px solid rgba(255,255,255,.08);margin:16px 0 10px">
        <p style="margin:0">Резервный вход (если кука <code>HttpOnly</code>): вставьте значение <code>oauth_token</code> из кук браузера:</p>
        <input type="password" id="volna-token-input" placeholder="Вставьте oauth_token..." autocomplete="off">
        <small id="volna-auth-err"></small>
        <button id="volna-token-submit" style="margin-top:6px">Войти по токену</button>
      </div>`);
    const tabs = [...document.querySelectorAll("#volna-panel aside button:not([id])")];
    tabs.forEach((tab, i) => (tab.onclick = () =>
      document.querySelectorAll("#volna-panel section").forEach((sec, j) => {
        sec.classList.toggle("active", i === j);
        tabs[j].classList.toggle("active", i === j);
      })));
    $("#volna-collapse").onclick = () => {
      cfg.labels = !cfg.labels;
      const box = $('[data-k="labels"]');
      if (box) box.checked = cfg.labels;
      apply();
    };
    $("#volna-gear").onclick = window.volna.panel;
    $("#volna-close").onclick = window.volna.panel;
    $("#volna-show-stats").onclick = showStats;
    $("#volna-signup").onclick = () => { $("#volna-panel").style.display = "none"; post({ type: "login" }); };
    $("#volna-logout").onclick = () => { $("#volna-panel").style.display = "none"; post({ type: "logout" }); };
    $("#volna-auth-reopen").onclick = () => post({ type: "login" });
    $("#volna-auth-close").onclick = () => window.volna.hideAuth();
    const submitToken = () => {
      const val = $("#volna-token-input")?.value.trim();
      if (val) post({ type: "token", token: val });
      else window.volna.authError("Введите oauth_token");
    };
    $("#volna-token-submit").onclick = submitToken;
    $("#volna-token-input").addEventListener("keydown", (e) => { if (e.key === "Enter") submitToken(); });

    // Если SoundCloud открыл встроенный модальный iframe авторизации — закрываем его и уводим в браузер.
    new MutationObserver(() => {
      for (const frame of document.querySelectorAll("iframe[src*='secure.soundcloud.com']")) {
        const src = frame.getAttribute("src") || "";
        if (src.includes("prompt=none") || frame.dataset.volnaHandled) continue;
        const r = frame.getBoundingClientRect();
        if (!frame.closest(".modal, [role='dialog']") && (r.width < 80 || r.height < 80)) continue;
        frame.dataset.volnaHandled = "1";
        frame.closest(".modal")?.querySelector(".modal__closeButton")?.click();
        frame.remove();
        post({ type: "login" });
      }
    }).observe(document.body, { childList: true, subtree: true });

    $("#volna-file").onchange = (e) => pick(e.target.files[0]);
    $("#volna-reset").onclick = () => {
      const { discord, discordId } = cfg;
      cfg = { ...defaults, discord, discordId };
      apply();
      for (const el of document.querySelectorAll("#volna-panel [data-k]"))
        if (el.dataset.k !== "sleep") el[el.type === "checkbox" ? "checked" : "value"] = cfg[el.dataset.k];
    };
    let sleep;
    for (const el of document.querySelectorAll("#volna-panel [data-k]")) {
      const k = el.dataset.k, box = el.type === "checkbox";
      if (k !== "sleep") el[box ? "checked" : "value"] = cfg[k];
      el.oninput = () => {
        if (k === "sleep") {
          clearTimeout(sleep);
          if (+el.value) sleep = setTimeout(() => $(".playControl.playing")?.click(), el.value * 60000);
          return;
        }
        cfg[k] = box ? el.checked : typeof defaults[k] === "number" ? +el.value : el.value;
        apply();
      };
    }
    apply();
    let last = "", lastStatus = "", ticks = 0;
    setInterval(() => {
      const t = track();
      const playing = !!$(".playControl.playing");
      if (t && playing) count(t);
      background(t?.art.replace("t50x50", "t500x500") || "");
      const status = JSON.stringify({
        type: "presence", on: cfg.discord && playing && !!t,
        id: cfg.discordId.trim(), title: t?.title || "", artist: t?.artist || "",
      });
      if (status !== lastStatus || ++ticks % 15 === 0) { lastStatus = status; window.ipc.postMessage(status); }
      if (t && t.title !== last) { last = t.title; if (cfg.popup) post(t); }
      // Резервная защита: если аудиореклама пробилась в плеер — приглушаем и пропускаем.
      if (cfg.adblock && $(".playControls.m-ad, .playbackSoundBadge.m-ad, .audioAd")) {
        for (const a of document.querySelectorAll("audio, video")) { a.muted = true; if (isFinite(a.duration)) a.currentTime = a.duration; }
        $(".skipControl__next")?.click();
      }
      syncIsland();
    }, 1000);
  });

  // Полноэкранный плеер «Сейчас играет», история и автопропуск.
  document.addEventListener("DOMContentLoaded", () => {
    document.head.insertAdjacentHTML("beforeend", `<style>
      #volna-now {
        display: none; position: fixed; inset: 0; z-index: 100001;
        background: #08080a; color: #fff; font: 14px var(--ui-font); overflow: hidden;
      }
      #volna-now.open { display: grid; place-items: center; animation: volna-in 260ms var(--ease-apple); }
      @keyframes volna-in { from { opacity: 0; transform: scale(1.03); } }
      #volna-now .back {
        position: absolute; inset: -100px; background: center / cover;
        filter: blur(70px) saturate(1.35) brightness(0.42);
      }
      #volna-now .card {
        position: relative; width: min(396px, 88vw); padding: 28px; text-align: center; border-radius: 28px;
        background: rgba(20, 20, 24, 0.72);
        backdrop-filter: blur(40px) saturate(175%); -webkit-backdrop-filter: blur(40px) saturate(175%);
        border: 1px solid rgba(255, 255, 255, 0.16);
        box-shadow: 0 30px 80px rgba(0, 0, 0, 0.56), inset 0 1px 0 rgba(255, 255, 255, 0.2);
      }
      #volna-now img {
        width: 100%; max-height: 44vh; aspect-ratio: 1; object-fit: cover; border-radius: 18px;
        box-shadow: 0 18px 44px rgba(0, 0, 0, 0.5);
      }
      #volna-now h2 { color: #fff; margin: 18px 0 4px; font-size: 19px; font-weight: 650; letter-spacing: -0.25px; }
      #volna-now p { color: rgba(255, 255, 255, 0.58); margin: 0 0 16px; font-size: 14px; }
      #volna-now progress { width: 100%; height: 5px; accent-color: var(--accent); border-radius: 99px; }
      #volna-now button {
        width: 44px; height: 44px; margin: 14px 5px 0; border: 1px solid rgba(255,255,255,0.12);
        border-radius: 50%; cursor: pointer; color: #fff; background: rgba(255, 255, 255, 0.09);
        font-size: 17px; transition: transform 120ms var(--ease-snap), background 140ms ease;
      }
      #volna-now button:hover { background: rgba(255, 255, 255, 0.16); }
      #volna-now button:active { transform: scale(0.93); }
      #volna-now button.main {
        width: 58px; height: 58px; background: #fff; color: #0e0e12; border: 0;
        box-shadow: 0 8px 22px rgba(0, 0, 0, 0.35);
      }
    </style>`);
    document.body.insertAdjacentHTML("beforeend", `<div id="volna-now"><div class="back"></div><div class="card">
      <img alt=""><h2></h2><p></p><progress value="0" max="1"></progress>
      <button data-c=".skipControl__previous">⏮</button><button class="main" data-c=".playControl">⏯</button><button data-c=".skipControl__next">⏭</button>
      <div><button data-c=".playbackSoundBadge__like" title="Лайк">♥</button><button id="volna-copy" title="Скопировать ссылку">⧉</button><button id="volna-hide" title="Закрыть">✕</button></div>
    </div></div>`);
    const now = $("#volna-now"), part = (q) => now.querySelector(q);
    for (const b of now.querySelectorAll("[data-c]")) b.onclick = () => $(b.dataset.c)?.click();
    $("#volna-open-now").onclick = () => { now.classList.add("open"); update(); };
    $("#volna-hide").onclick = () => now.classList.remove("open");
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") now.classList.remove("open"); });
    $("#volna-copy").onclick = () => {
      const href = $(".playbackSoundBadge__titleLink")?.href;
      if (href) navigator.clipboard.writeText(href.split("?")[0]).then(() => ($("#volna-copy").textContent = "✓"));
    };

    let previous = "", skips = 0;
    function update() {
      const t = track();
      if (!t) return;
      const bar = $(".playbackTimeline__progressWrapper");
      const length = +bar?.getAttribute("aria-valuemax") || 0;
      if (now.classList.contains("open")) {
        const src = t.art.replace("t50x50", "t500x500");
        if (part("img").getAttribute("src") !== src) {
          part("img").src = src;
          part(".back").style.backgroundImage = `url("${src}")`;
        }
        part("h2").textContent = t.title;
        part("p").textContent = t.artist;
        part("progress").max = length || 1;
        part("progress").value = +bar?.getAttribute("aria-valuenow") || 0;
      }
      if (!$(".playControl.playing") || !length) return;
      const text = `${t.artist} ${t.title}`.toLowerCase();
      const blocked = cfg.block.toLowerCase().split(",").map((w) => w.trim()).filter(Boolean).some((w) => text.includes(w))
        || (cfg.maxMin && length > cfg.maxMin * 60);
      const name = `${t.artist} — ${t.title}`;
      if (blocked) {
        if (skips < 10) { skips++; $(".skipControl__next")?.click(); }
        return;
      }
      skips = 0;
      $("#volna-copy").textContent = "⧉";
      if (name === previous) return;
      previous = name;
      try {
        const list = JSON.parse(localStorage.getItem("volna-history") || "[]");
        if (list[0] !== name) localStorage.setItem("volna-history", JSON.stringify([name, ...list].slice(0, 30)));
      } catch {}
    }
    setInterval(update, 1000);
  });
})();
