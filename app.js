document.addEventListener('DOMContentLoaded', function () {
    const ASSISTANT_URL = 'https://botpress.cloud';

    const defaultBookmarks = [
        { title: 'Feixi', url: 'https://wixsite.com' },
        { title: 'Feixi Видео', url: 'https://wixsite.com' },
        { title: 'Feixi Музыка', url: 'https://wixsite.com' },
        { title: 'Feixi Игры', url: 'https://wixsite.com' }
    ];

    const defaultQuickLinks = [
        { title: 'Feixi', url: 'https://wixsite.com', icon: '🌐' },
        { title: 'Feixi Видео', url: 'https://wixsite.com', icon: '🎬' },
        { title: 'Feixi Музыка', url: 'https://wixsite.com', icon: '🎵' },
        { title: 'Feixi Игры', url: 'https://wixsite.com', icon: '🎮' }
    ];

    const defaultSideApps = [
        { id: 'sa-ai', title: 'Feixi Assistant', url: ASSISTANT_URL, icon: '✨' },
        { id: 'sa-fx', title: 'Feixi', url: 'https://wixsite.com', icon: '🚀' },
        { id: 'sa-tg', title: 'Telegram', url: 'https://telegram.org', icon: '✈️' }
    ];

    function safeLoad(key, fallback) {
        try {
            const raw = localStorage.getItem(key);
            return raw ? JSON.parse(raw) : fallback;
        } catch (e) {
            return fallback;
        }
    }

    let savedBookmarks = safeLoad('feixi_mob_bm', defaultBookmarks);
    let quickLinks = safeLoad('feixi_mob_quick', defaultQuickLinks);
    let sideApps = safeLoad('feixi_mob_sideapps', defaultSideApps);
    let historyList = safeLoad('feixi_mob_hist', []);
    let settings = safeLoad('feixi_mob_set', {
        theme: 'dark',
        engine: 'yandex',
        externalBrowserForBlocked: true
    });

    const engines = {
        yandex: { name: 'Яндекс', url: 'https://ya.ru' },
        rusite: { name: 'РуСайт', url: 'https://google.com' },
        google: { name: 'Google', url: 'https://google.com' },
        duckduckgo: { name: 'DuckDuckGo', url: 'https://duckduckgo.com' }
    };

  // 1. Убираем botpress.cloud из списка iframe:
    const allowedFrames = ['wixsite.com', 'wikipedia.org', 'openstreetmap.org'];
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

// 2. В функции openAssistant ставим false вместо true:
function openAssistant(q) {
    if (q.trim() && navigator.clipboard) navigator.clipboard.writeText(q.trim()).catch(() => {});
    navigateTo(ASSISTANT_URL, false);

    let tabs = [];
    let activeTabId = null;
    let idCounter = 0;
    let isEditingQuick = false;
    let activeSideAppId = sideApps[0] ? sideApps[0].id : null;
    const sideFrames = {};

    const viewport = document.getElementById('viewport');
    const homeScreen = document.getElementById('homeScreen');
    const addressInput = document.getElementById('addressInput');
    const starBtn = document.getElementById('starBtn');
    const engineSelect = document.getElementById('engineSelect');
    const modalSheet = document.getElementById('modalSheet');
    const sheetTitle = document.getElementById('sheetTitle');
    const sheetBody = document.getElementById('sheetBody');
    const sideDrawerBackdrop = document.getElementById('sideDrawerBackdrop');

    function applySettings() {
        document.documentElement.setAttribute('data-theme', settings.theme);
        engineSelect.value = settings.engine;
        localStorage.setItem('feixi_mob_set', JSON.stringify(settings));
    }

    function getFavicon(url) {
        try {
            const host = new URL(url).hostname;
            return 'https://google.com' + host + '&sz=64';
        } catch (e) {
            return '';
        }
    }

    function createTab(url) {
        idCounter++;
        const id = 't-' + idCounter;
        const iframe = document.createElement('iframe');
        viewport.appendChild(iframe);
        const tab = { id: id, title: 'Новая вкладка', url: '', iframe: iframe };
        tabs.push(tab);
        switchTab(id);
        if (url) navigateTo(url, false);
    }

    function switchTab(id) {
        activeTabId = id;
        const tab = getActiveTab();
        tabs.forEach(function (t) { t.iframe.classList.remove('active'); });
        if (!tab || !tab.url) {
            homeScreen.classList.add('active');
            addressInput.value = '';
        } else {
            homeScreen.classList.remove('active');
            tab.iframe.classList.add('active');
            addressInput.value = tab.url;
        }
        document.getElementById('tabCounterBadge').textContent = tabs.length;
        updateStar();
    }

    function closeTab(id) {
        const idx = tabs.findIndex(function (t) { return t.id === id; });
        if (idx === -1) return;
        tabs[idx].iframe.remove();
        tabs.splice(idx, 1);
        if (tabs.length === 0) {
            createTab('');
        } else if (activeTabId === id) {
            switchTab(tabs[Math.max(0, idx - 1)].id);
        } else {
            document.getElementById('tabCounterBadge').textContent = tabs.length;
        }
    }
    function canEmbedInIframe(url) {
        try {
            const host = new URL(url).hostname.toLowerCase();
            return allowedFrames.some(function (d) { return host.includes(d); });
        } catch (e) {
            return false;
        }
    }

    async function openInCustomTabs(url) {
        if (isIOS) {
            const a = document.createElement('a');
            a.href = url;
            a.target = '_blank';
            a.rel = 'noopener';
            document.body.appendChild(a);
            a.click();
            a.remove();
            return;
        }
        try {
            if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Browser) {
                await window.Capacitor.Plugins.Browser.open({
                    url: url,
                    toolbarColor: '#121212'
                });
                return;
            }
        } catch (e) {}
        window.open(url, '_blank');
    }

    function navigateTo(raw, forceIframe) {
        const tab = getActiveTab();
        if (!tab) return;
        let target = raw.trim();
        if (!target) {
            goHome();
            return;
        }
        const isUrl = /^(https?:\/\/)?([\w-]+\.)+[\w-]+(\/.*)?$/i.test(target);
        let title = target;
        if (isUrl) {
            if (!/^https?:\/\//i.test(target)) target = 'https://' + target;
            try { title = new URL(target).hostname.replace('www.', ''); } catch (e) {}
        } else {
            title = target;
            target = (engines[settings.engine] || engines.yandex) + encodeURIComponent(target);
        }
        const time = new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
        historyList.unshift({ title: title, url: target, time: time });
        if (historyList.length > 80) historyList.pop();
        localStorage.setItem('feixi_mob_hist', JSON.stringify(historyList));

        if (!forceIframe && settings.external && (!canEmbedInIframe(target) || isIOS)) {
            openInCustomTabs(target);
            return;
        }

        tab.url = target;
        tab.title = title;
        homeScreen.classList.remove('active');
        tab.iframe.classList.add('active');
        tab.iframe.src = target;
        addressInput.value = target;
        updateStar();
    }

    function openAssistant(query) {
        const q = query.trim();
        if (q && navigator.clipboard) {
            navigator.clipboard.writeText(q).catch(function () {});
        }
        navigateTo(ASSISTANT_URL, false);
    }
    
    function openAssistant(query) {
        const q = query.trim();
        if (q && navigator.clipboard) {
            navigator.clipboard.writeText(q).catch(function () {});
        }
        navigateTo(ASSISTANT_URL, true);
    }

    function goHome() {
        const tab = getActiveTab();
        if (!tab) return;
        tab.url = '';
        tab.title = 'Новая вкладка';
        tab.iframe.src = 'about:blank';
        tab.iframe.classList.remove('active');
        homeScreen.classList.add('active');
        addressInput.value = '';
        updateStar();
    }

    function renderQuickGrid() {
        const grid = document.getElementById('quickGrid');
        grid.classList.toggle('editing', isEditingQuick);
        grid.innerHTML = '';

        quickLinks.forEach(function (item, idx) {
            const card = document.createElement('div');
            card.className = 'bm-card';

            const iconEl = document.createElement('span');
            iconEl.className = 'bm-icon';
            if (item.icon) {
                iconEl.textContent = item.icon;
            } else {
                const fav = getFavicon(item.url);
                if (fav) {
                    const img = document.createElement('img');
                    img.src = fav;
                    img.onerror = function () { iconEl.textContent = '🌐'; };
                    iconEl.appendChild(img);
                } else {
                    iconEl.textContent = '🌐';
                }
            }

            const nameEl = document.createElement('span');
            nameEl.className = 'bm-name';
            nameEl.textContent = item.title;

            const controls = document.createElement('div');
            controls.className = 'bm-controls';

            const editBtn = document.createElement('button');
            editBtn.type = 'button';
            editBtn.className = 'bm-ctrl-btn';
            editBtn.textContent = '✎';
            editBtn.onclick = function (e) {
                e.stopPropagation();
                openSiteEditor('quick-edit', idx);
            };

            const delBtn = document.createElement('button');
            delBtn.type = 'button';
            delBtn.className = 'bm-ctrl-btn';
            delBtn.style.color = '#ef4444';
            delBtn.textContent = '✕';
            delBtn.onclick = function (e) {
                e.stopPropagation();
                quickLinks.splice(idx, 1);
                localStorage.setItem('feixi_mob_quick', JSON.stringify(quickLinks));
                renderQuickGrid();
                  document.getElementById('toggleEditQuickBtn').onclick = function () {
        isEditingQuick = !isEditingQuick;
        document.getElementById('toggleEditQuickBtn').textContent = isEditingQuick ? 'Готово' : 'Изменить';
        renderQuickGrid();
    };

    function renderSideApps() {
        const strip = document.getElementById('sideAppsStrip');
        strip.innerHTML = '';

        sideApps.forEach(function (app) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'side-app-icon' + (app.id === activeSideAppId ? ' active' : '');
            if (app.icon) {
                btn.textContent = app.icon;
            } else {
                const fav = getFavicon(app.url);
                if (fav) {
                    const img = document.createElement('img');
                    img.src = fav;
                    img.onerror = function () { btn.textContent = app.title[0].toUpperCase(); };
                    btn.appendChild(img);
                } else {
                    btn.textContent = app.title[0].toUpperCase();
                }
            }
            btn.onclick = function () { selectSideApp(app.id); };
            strip.appendChild(btn);
        });

        const addBtn = document.createElement('button');
        addBtn.type = 'button';
        addBtn.className = 'side-app-icon';
        addBtn.textContent = '+';
        addBtn.style.fontSize = '20px';
        addBtn.onclick = function () { openSiteEditor('side-add', -1); };
        strip.appendChild(addBtn);
    }

    function selectSideApp(appId) {
        const app = sideApps.find(function (a) { return a.id === appId; });
        if (!app) return;
        activeSideAppId = appId;
        document.getElementById('sideAppTitle').textContent = app.title;

        Object.values(sideFrames).forEach(function (f) { f.classList.remove('active'); });
        if (!sideFrames[appId]) {
            const fr = document.createElement('iframe');
            fr.src = app.url;
            document.getElementById('sideAppFrameWrap').appendChild(fr);
            sideFrames[appId] = fr;
        }
        sideFrames[appId].classList.add('active');
        renderSideApps();
    }

    document.getElementById('sidebarOpenBtn').onclick = function () {
        sideDrawerBackdrop.classList.add('open');
        renderSideApps();
        if (activeSideAppId) selectSideApp(activeSideAppId);
    };

    document.getElementById('sideDrawerCloseBtn').onclick = function () {
        sideDrawerBackdrop.classList.remove('open');
    };

    sideDrawerBackdrop.onclick = function (e) {
        if (e.target === sideDrawerBackdrop) sideDrawerBackdrop.classList.remove('open');
    };

    document.getElementById('sideAppOpenTabBtn').onclick = function () {
        const app = sideApps.find(function (a) { return a.id === activeSideAppId; });
        if (app) {
            sideDrawerBackdrop.classList.remove('open');
            navigateTo(app.url, false);
        }
    };

    document.getElementById('sideAppDeleteBtn').onclick = function () {
        if (!activeSideAppId || sideApps.length <= 1) return;
        if (sideFrames[activeSideAppId]) {
            sideFrames[activeSideAppId].remove();
            delete sideFrames[activeSideAppId];
        }
        sideApps = sideApps.filter(function (a) { return a.id !== activeSideAppId; });
        localStorage.setItem('feixi_mob_sideapps', JSON.stringify(sideApps));
        activeSideAppId = sideApps[0] ? sideApps[0].id : null;
        renderSideApps();
        if (activeSideAppId) selectSideApp(activeSideAppId);
    };

    function openSiteEditor(mode, index) {
        modalSheet.classList.add('open');
        sheetBody.innerHTML = '';

        let initialTitle = '';
        let initialUrl = '';
        if (mode === 'quick-edit' && quickLinks[index]) {
            sheetTitle.textContent = 'Изменить сайт в табло';
            initialTitle = quickLinks[index].title;
            initialUrl = quickLinks[index].url;
        } else if (mode === 'side-add') {
            sheetTitle.textContent = 'Добавить приложение в панель';
        } else {
            sheetTitle.textContent = 'Добавить сайт в табло';
        }

        const nameField = document.createElement('input');
        nameField.type = 'text';
        nameField.className = 'modal-field';
        nameField.placeholder = 'Название (например, YouTube)';
        nameField.value = initialTitle;

        const urlField = document.createElement('input');
        urlField.type = 'text';
        urlField.className = 'modal-field';
        urlField.placeholder = 'Адрес сайта (например, https://youtube.com)';
        urlField.value = initialUrl;

        const saveBtn = document.createElement('button');
        saveBtn.type = 'button';
        saveBtn.className = 'primary-btn';
        saveBtn.textContent = 'Сохранить';
        saveBtn.onclick = function () {
            const title = nameField.value.trim();
            let url = urlField.value.trim();
            if (!title || !url) return;
            if (!/^https?:\/\//i.test(url)) url = 'https://' + url;

            if (mode === 'quick-add') {
                quickLinks.push({ title: title, url: url, icon: '' });
                localStorage.setItem('feixi_mob_quick', JSON.stringify(quickLinks));
                renderQuickGrid();
            } else if (mode === 'quick-edit' && index >= 0) {
                quickLinks[index] = { title: title, url: url, icon: '' };
                localStorage.setItem('feixi_mob_quick', JSON.stringify(quickLinks));
                renderQuickGrid();
            } else if (mode === 'side-add') {
                const newApp = { id: 'sa-' + Date.now(), title: title, url: url, icon: '' };
                sideApps.push(newApp);
                localStorage.setItem('feixi_mob_sideapps', JSON.stringify(sideApps));
                renderSideApps();
                selectSideApp(newApp.id);
            }
            closeSheet();
        };

        sheetBody.appendChild(nameField);
        sheetBody.appendChild(urlField);
        sheetBody.appendChild(saveBtn);
    }

    function toggleBookmark() {
        const tab = getActiveTab();
        if (!tab || !tab.url) return;
        const idx = savedBookmarks.findIndex(function (b) { return b.url === tab.url; });
        if (idx !== -1) {
            savedBookmarks.splice(idx, 1);
        } else {
            savedBookmarks.push({ title: tab.title, url: tab.url });
        }
        localStorage.setItem('feixi_mob_bm', JSON.stringify(savedBookmarks));
        updateStar();
    }

    function updateStar() {
        const tab = getActiveTab();
        if (!tab || !tab.url) {
            starBtn.classList.remove('active');
            starBtn.textContent = '☆';
            return;
        }
        const exists = savedBookmarks.some(function (b) { return b.url === tab.url; });
        starBtn.classList.toggle('active', exists);
        starBtn.textContent = exists ? '★' : '☆';
    }

    function openSheet(mode) {
        modalSheet.classList.add('open');
        sheetBody.innerHTML = '';

        if (mode === 'tabs') {
            sheetTitle.textContent = 'Открытые вкладки (' + tabs.length + ')';
            const newBtn = document.createElement('button');
            newBtn.type = 'button';
            newBtn.className = 'primary-btn';
            newBtn.textContent = '+ Новая вкладка';
            newBtn.onclick = function () { createTab(''); closeSheet(); };
            sheetBody.appendChild(newBtn);

            tabs.forEach(function (t) {
                const row = document.createElement('div');
                row.className = 'sheet-item' + (t.id === activeTabId ? ' active-tab' : '');

                const info = document.createElement('div');
                info.className = 'sheet-item-info';
                info.onclick = function () { switchTab(t.id); closeSheet(); };

                const titleEl = document.createElement('div');
                titleEl.className = 'sheet-item-title';
                titleEl.textContent = t.title;

                const subEl = document.createElement('div');
                subEl.className = 'sheet-item-sub';
                subEl.textContent = t.url || 'Стартовая страница';

                info.appendChild(titleEl);
                info.appendChild(subEl);

                const delBtn = document.createElement('button');
                delBtn.type = 'button';
                delBtn.style.cssText = 'background:none;border:none;color:var(--text-muted);font-size:20px;padding:4px 8px;';
                delBtn.textContent = '×';
                delBtn.onclick = function (e) {
                    e.stopPropagation();
                    closeTab(t.id);
                    openSheet('tabs');
                };

                row.appendChild(info);
                row.appendChild(delBtn);
                sheetBody.appendChild(row);
            });
        }

        if (mode === 'menu') {
            sheetTitle.textContent = 'Feixi Mobile 1.4';
            const navRow = document.createElement('div');
            navRow.style.cssText = 'display:grid; grid-template-columns: 1fr 1fr; gap: 10px;';

            const bmBtn = document.createElement('button');
            bmBtn.type = 'button';
            bmBtn.className = 'primary-btn';
            bmBtn.textContent = '⭐ Закладки';
            bmBtn.onclick = function () { openSheet('bookmarks'); };

            const histBtn = document.createElement('button');
            histBtn.type = 'button';
            histBtn.className = 'primary-btn';
            histBtn.textContent = '🕒 История';
            histBtn.onclick = function () { openSheet('history'); };

            navRow.appendChild(bmBtn);
            navRow.appendChild(histBtn);
            sheetBody.appendChild(navRow);

            const themeBlock = document.createElement('div');
                      const themeBlock = document.createElement('div');
            themeBlock.className = 'sheet-item';

            const lbl = document.createElement('span');
            lbl.textContent = 'Тема оформления';

            const sel = document.createElement('select');
            sel.className = 'engine-select';
            const themes = [
                { v: 'dark', t: 'Тёмная' },
                { v: 'blue', t: 'Ночная синяя' },
                { v: 'light', t: 'Светлая' }
            ];
            themes.forEach(function (opt) {
                const o = document.createElement('option');
                o.value = opt.v;
                o.textContent = opt.t;
                if (settings.theme === opt.v) o.selected = true;
                sel.appendChild(o);
            });
            sel.onchange = function (e) {
                settings.theme = e.target.value;
                applySettings();
            };

            themeBlock.appendChild(lbl);
            themeBlock.appendChild(sel);
            sheetBody.appendChild(themeBlock);
        }

        if (mode === 'bookmarks') {
            sheetTitle.textContent = 'Закладки';
            savedBookmarks.forEach(function (bm, idx) {
                const row = document.createElement('div');
                row.className = 'sheet-item';

                const info = document.createElement('div');
                info.className = 'sheet-item-info';
                info.onclick = function () { navigateTo(bm.url, false); closeSheet(); };

                const t = document.createElement('div');
                t.className = 'sheet-item-title';
                t.textContent = bm.title;

                const s = document.createElement('div');
                s.className = 'sheet-item-sub';
                s.textContent = bm.url;

                info.appendChild(t);
                info.appendChild(s);

                const del = document.createElement('button');
                del.type = 'button';
                del.style.cssText = 'background:none;border:none;color:#ef4444;font-size:18px;padding:4px 8px;';
                del.textContent = '×';
                del.onclick = function (e) {
                    e.stopPropagation();
                    savedBookmarks.splice(idx, 1);
                    localStorage.setItem('feixi_mob_bm', JSON.stringify(savedBookmarks));
                    openSheet('bookmarks');
                };

                row.appendChild(info);
                row.appendChild(del);
                sheetBody.appendChild(row);
            });
        }

        if (mode === 'history') {
            sheetTitle.textContent = 'История';
            if (historyList.length > 0) {
                const clear = document.createElement('button');
                clear.type = 'button';
                clear.className = 'danger-btn';
                clear.textContent = 'Очистить историю';
                clear.onclick = function () {
                    historyList = new Array();
                    localStorage.setItem('feixi_mob_hist', '[]');
                    openSheet('history');
                };
                sheetBody.appendChild(clear);
            } else {
                const empty = document.createElement('div');
                empty.style.cssText = 'color:var(--text-muted);font-size:14px;';
                empty.textContent = 'История пуста.';
                sheetBody.appendChild(empty);
            }
            historyList.forEach(function (h) {
                const row = document.createElement('div');
                row.className = 'sheet-item';
                row.onclick = function () { navigateTo(h.url, false); closeSheet(); };

                const info = document.createElement('div');
                info.className = 'sheet-item-info';

                const t = document.createElement('div');
                t.className = 'sheet-item-title';
                t.textContent = h.title;

                const s = document.createElement('div');
                s.className = 'sheet-item-sub';
                s.textContent = h.time + ' • ' + h.url;

                info.appendChild(t);
                info.appendChild(s);
                row.appendChild(info);
                sheetBody.appendChild(row);
            });
        }
    }

    function closeSheet() {
        modalSheet.classList.remove('open');
    }

    document.getElementById('homeSearchForm').onsubmit = function (e) {
        e.preventDefault();
        navigateTo(document.getElementById('homeSearchInput').value, false);
        document.getElementById('homeSearchInput').value = '';
    };

    document.getElementById('assistantSearchForm').onsubmit = function (e) {
        e.preventDefault();
        openAssistant(document.getElementById('assistantSearchInput').value);
        document.getElementById('assistantSearchInput').value = '';
    };

    addressInput.onkeydown = function (e) {
        if (e.key === 'Enter') navigateTo(addressInput.value, false);
    };

    engineSelect.onchange = function (e) {
        settings.engine = e.target.value;
        applySettings();
    };

    starBtn.onclick = toggleBookmark;
    document.getElementById('homeLogoBtn').onclick = goHome;
    document.getElementById('homeBtn').onclick = goHome;
    document.getElementById('reloadBtn').onclick = function () {
        const tab = getActiveTab();
        if (tab && tab.url) tab.iframe.src = tab.url;
    };
    document.getElementById('backBtn').onclick = function () {
        const tab = getActiveTab();
        if (tab && tab.url) {
            try { tab.iframe.contentWindow.history.back(); } catch (e) { goHome(); }
        }
    };
    document.getElementById('tabsBtn').onclick = function () { openSheet('tabs'); };
    document.getElementById('menuBtn').onclick = function () { openSheet('menu'); };
    document.getElementById('sheetCloseBtn').onclick = closeSheet;
    modalSheet.onclick = function (e) { if (e.target === modalSheet) closeSheet(); };

    applySettings();
    renderQuickGrid();
    createTab('');
});
            };

            controls.appendChild(editBtn);
            controls.appendChild(delBtn);
            card.appendChild(iconEl);
            card.appendChild(nameEl);
            card.appendChild(controls);

            card.onclick = function () {
                if (!isEditingQuick) navigateTo(item.url, false);
            };
            grid.appendChild(card);
        });

        const addCard = document.createElement('div');
        addCard.className = 'bm-card';
        addCard.style.borderStyle = 'dashed';
        const addIcon = document.createElement('span');
        addIcon.className = 'bm-icon';
        addIcon.textContent = '➕';
        const addName = document.createElement('span');
        addName.className = 'bm-name';
        addName.textContent = 'Добавить сайт';
        addCard.appendChild(addIcon);
        addCard.appendChild(addName);
        addCard.onclick = function () { openSiteEditor('quick-add', -1); };
        grid.appendChild(addCard);
    }

