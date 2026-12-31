document.addEventListener('DOMContentLoaded', function () {
    const WIX = 'https://feixi1.' + 'https://wixsite.com';
    const ASSISTANT_URL = 'https://cdn.' + 'botpress.cloud/webchat/v3.7/shareable.html?configUrl=https://bpcontent.cloud';

    const defaultQuick = [
        { title: 'Feixi', url: WIX + 'feixi', icon: '🌐' },
        { title: 'Feixi Видео', url: WIX + 'fevideo', icon: '🎬' },
        { title: 'Feixi Музыка', url: WIX + 'feixi-music', icon: '🎵' },
        { title: 'Feixi Игры', url: WIX + 'feixi-games', icon: '🎮' }
    ];

    const defaultSide = [
        { id: 'sa-ai', title: 'Feixi Assistant', url: ASSISTANT_URL, icon: '✨' },
        { id: 'sa-fx', title: 'Feixi', url: WIX + 'feixi', icon: '🚀' },
        { id: 'sa-tg', title: 'Telegram', url: 'https://web.' + 'telegram.org', icon: '✈️' }
    ];

    function load(k, def) {
        try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : def; } catch (e) { return def; }
    }

    let bookmarks = load('feixi_mob_bm', defaultQuick.map(x => ({ title: x.title, url: x.url })));
    let quickLinks = load('feixi_mob_quick', defaultQuick);
    let sideApps = load('feixi_mob_sideapps', defaultSide);
    let historyList = load('feixi_mob_hist', new Array());
    let settings = load('feixi_mob_set', { theme: 'dark', engine: 'yandex', external: true });

    const engines = {
        yandex: 'https://ya.' + 'ru/search/?text=',
        rusite: 'https://cse.' + 'https://google.com',
        google: 'https://www.' + 'https://google.com',
        duckduckgo: 'https://duckduckgo.' + 'com/?q='
    };

    const allowedFrames = ['wixsite.com', 'wikipedia.org', 'openstreetmap.org'];
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    let tabs = new Array(), activeTabId = null, idCounter = 0, isEditingQuick = false;
    let activeSideId = sideApps[0] ? sideApps[0].id : null;
    const sideFrames = {};
    const $ = id => document.getElementById(id);
    const viewport = $('viewport'), homeScreen = $('homeScreen'), addressInput = $('addressInput');
    const starBtn = $('starBtn'), engineSelect = $('engineSelect'), modalSheet = $('modalSheet');
    const sheetTitle = $('sheetTitle'), sheetBody = $('sheetBody'), sideBackdrop = $('sideDrawerBackdrop');

    function applySettings() {
        document.documentElement.setAttribute('data-theme', settings.theme);
        engineSelect.value = settings.engine;
        localStorage.setItem('feixi_mob_set', JSON.stringify(settings));
    }

    function getFavicon(url) {
        try { return 'https://www.' + 'https://google.com' + new URL(url).hostname + '&sz=64'; } catch (e) { return ''; }
    }

    function getActiveTab() { return tabs.find(t => t.id === activeTabId); }

    function createTab(url) {
        const id = 't-' + (++idCounter), iframe = document.createElement('iframe');
        viewport.appendChild(iframe);
        tabs.push({ id, title: 'Новая вкладка', url: '', iframe });
        switchTab(id);
        if (url) navigateTo(url, false);
    }

    function switchTab(id) {
        activeTabId = id;
        const tab = getActiveTab();
        tabs.forEach(t => t.iframe.classList.remove('active'));
        if (!tab || !tab.url) {
            homeScreen.classList.add('active');
            addressInput.value = '';
        } else {
            homeScreen.classList.remove('active');
            tab.iframe.classList.add('active');
            addressInput.value = tab.url;
        }
        $('tabCounterBadge').textContent = tabs.length;
        updateStar();
    }
    function closeTab(id) {
        const idx = tabs.findIndex(t => t.id === id);
        if (idx === -1) return;
        tabs[idx].iframe.remove();
        tabs.splice(idx, 1);
        if (!tabs.length) createTab('');
        else if (activeTabId === id) switchTab(tabs[Math.max(0, idx - 1)].id);
        else $('tabCounterBadge').textContent = tabs.length;
    }

    async function openExternal(url) {
        if (isIOS) {
            const a = document.createElement('a'); a.href = url; a.target = '_blank'; a.rel = 'noopener';
            document.body.appendChild(a); a.click(); a.remove(); return;
        }
        try {
            if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Browser) {
                await window.Capacitor.Plugins.Browser.open({ url, toolbarColor: '#121212' }); return;
            }
        } catch (e) {}
        window.open(url, '_blank');
    }

    function navigateTo(raw, forceFrame) {
        const tab = getActiveTab();
        if (!tab) return;
        let target = raw.trim();
        if (!target) { goHome(); return; }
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
        historyList.unshift({ title, url: target, time });
        if (historyList.length > 80) historyList.pop();
        localStorage.setItem('feixi_mob_hist', JSON.stringify(historyList));
        let canFrame = false;
        try { const h = new URL(target).hostname.toLowerCase(); canFrame = allowedFrames.some(d => h.includes(d)); } catch (e) {}
        if (!forceFrame && settings.external && (!canFrame || isIOS)) { openExternal(target); return; }
        tab.url = target; tab.title = title;
        homeScreen.classList.remove('active'); tab.iframe.classList.add('active');
        tab.iframe.src = target; addressInput.value = target; updateStar();
    }

    function openAssistant(q) {
        if (q.trim() && navigator.clipboard) navigator.clipboard.writeText(q.trim()).catch(() => {});
        navigateTo(ASSISTANT_URL, false);
    }

    function goHome() {
        const tab = getActiveTab();
        if (!tab) return;
        tab.url = ''; tab.title = 'Новая вкладка'; tab.iframe.src = 'about:blank';
        tab.iframe.classList.remove('active'); homeScreen.classList.add('active');
        addressInput.value = ''; updateStar();
    }

    function mkEl(tag, cls, txt) {
        const el = document.createElement(tag);
        if (cls) el.className = cls;
        if (txt !== undefined) el.textContent = txt;
        return el;
    }

    function renderQuickGrid() {
        const grid = $('quickGrid');
        grid.classList.toggle('editing', isEditingQuick);
        grid.innerHTML = '';
        quickLinks.forEach((item, idx) => {
            const card = mkEl('div', 'bm-card');
            const ic = mkEl('span', 'bm-icon', item.icon || '🌐');
            if (!item.icon && getFavicon(item.url)) {
                const img = mkEl('img'); img.src = getFavicon(item.url);
                img.onerror = () => { ic.textContent = '🌐'; };
                ic.textContent = ''; ic.appendChild(img);
            }
            const ctrls = mkEl('div', 'bm-controls');
            const ed = mkEl('button', 'bm-ctrl-btn', '✎'); ed.type = 'button';
            ed.onclick = e => { e.stopPropagation(); openEditor('quick-edit', idx); };
            const dl = mkEl('button', 'bm-ctrl-btn', '✕'); dl.type = 'button'; dl.style.color = '#ef4444';
            dl.onclick = e => { e.stopPropagation(); quickLinks.splice(idx, 1); localStorage.setItem('feixi_mob_quick', JSON.stringify(quickLinks)); renderQuickGrid(); };
            ctrls.append(ed, dl);
            card.append(ic, mkEl('span', 'bm-name', item.title), ctrls);
            card.onclick = () => { if (!isEditingQuick) navigateTo(item.url, false); };
            grid.appendChild(card);
        });
        const add = mkEl('div', 'bm-card'); add.style.borderStyle = 'dashed';
        add.append(mkEl('span', 'bm-icon', '➕'), mkEl('span', 'bm-name', 'Добавить сайт'));
        add.onclick = () => openEditor('quick-add', -1);
        grid.appendChild(add);
    }

    function renderSideApps() {
        const strip = $('sideAppsStrip');
        strip.innerHTML = '';
        sideApps.forEach(app => {
            const btn = mkEl('button', 'side-app-icon' + (app.id === activeSideId ? ' active' : ''), app.icon || app.title[0].toUpperCase());
            btn.type = 'button';
            if (!app.icon && getFavicon(app.url)) {
                const img = mkEl('img'); img.src = getFavicon(app.url);
                img.onerror = () => { btn.textContent = app.title[0].toUpperCase(); };
                btn.textContent = ''; btn.appendChild(img);
            }
            btn.onclick = () => selectSideApp(app.id);
            strip.appendChild(btn);
        });
        const add = mkEl('button', 'side-app-icon', '+'); add.type = 'button'; add.style.fontSize = '20px';
        add.onclick = () => openEditor('side-add', -1);
        strip.appendChild(add);
    }

    function selectSideApp(id) {
        const app = sideApps.find(a => a.id === id);
        if (!app) return;
        if (isIOS) { sideBackdrop.classList.remove('open'); openExternal(app.url); return; }
        activeSideId = id;
        $('sideAppTitle').textContent = app.title;
        Object.values(sideFrames).forEach(f => f.classList.remove('active'));
        if (!sideFrames[id]) {
            const fr = mkEl('iframe'); fr.src = app.url;
            $('sideAppFrameWrap').appendChild(fr);
            sideFrames[id] = fr;
        }
        sideFrames[id].classList.add('active');
        renderSideApps();
    }

    function openEditor(mode, idx) {
        modalSheet.classList.add('open');
        sheetBody.innerHTML = '';
        sheetTitle.textContent = mode === 'quick-edit' ? 'Изменить сайт' : (mode === 'side-add' ? 'Добавить в панель' : 'Добавить в табло');
        const nf = mkEl('input', 'modal-field'); nf.placeholder = 'Название';
        const uf = mkEl('input', 'modal-field'); uf.placeholder = 'Адрес (https://...)';
        if (mode === 'quick-edit' && quickLinks[idx]) { nf.value = quickLinks[idx].title; uf.value = quickLinks[idx].url; }
        const sb = mkEl('button', 'primary-btn', 'Сохранить'); sb.type = 'button';
        sb.onclick = () => {
            const title = nf.value.trim(); let url = uf.value.trim();
            if (!title || !url) return;
            if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
            if (mode === 'quick-add') { quickLinks.push({ title, url, icon: '' }); localStorage.setItem('feixi_mob_quick', JSON.stringify(quickLinks)); renderQuickGrid(); }
            else if (mode === 'quick-edit') { quickLinks[idx] = { title, url, icon: '' }; localStorage.setItem('feixi_mob_quick', JSON.stringify(quickLinks)); renderQuickGrid(); }
            else if (mode === 'side-add') { const na = { id: 'sa-' + Date.now(), title, url, icon: '' }; sideApps.push(na); localStorage.setItem('feixi_mob_sideapps', JSON.stringify(sideApps)); renderSideApps(); selectSideApp(na.id); }
            closeSheet();
        };
        sheetBody.append(nf, uf, sb);
    }

    function updateStar() {
        const tab = getActiveTab();
        if (!tab || !tab.url) { starBtn.classList.remove('active'); starBtn.textContent = '☆'; return; }
        const ex = bookmarks.some(b => b.url === tab.url);
        starBtn.classList.toggle('active', ex); starBtn.textContent = ex ? '★' : '☆';
    }

    function closeSheet() { modalSheet.classList.remove('open'); }

    function openSheet(mode) {
        modalSheet.classList.add('open'); sheetBody.innerHTML = '';
        if (mode === 'tabs') {
            sheetTitle.textContent = 'Вкладки (' + tabs.length + ')';
            const nb = mkEl('button', 'primary-btn', '+ Новая вкладка'); nb.type = 'button';
            nb.onclick = () => { createTab(''); closeSheet(); };
            sheetBody.appendChild(nb);
            tabs.forEach(t => {
                const row = mkEl('div', 'sheet-item' + (t.id === activeTabId ? ' active-tab' : ''));
                const inf = mkEl('div', 'sheet-item-info');
                inf.append(mkEl('div', 'sheet-item-title', t.title), mkEl('div', 'sheet-item-sub', t.url || 'Главная'));
                inf.onclick = () => { switchTab(t.id); closeSheet(); };
                const dl = mkEl('button', '', '×'); dl.type = 'button'; dl.style.cssText = 'background:none;border:none;color:var(--text-muted);font-size:20px;padding:4px 8px;';
                dl.onclick = e => { e.stopPropagation(); closeTab(t.id); openSheet('tabs'); };
                row.append(inf, dl); sheetBody.appendChild(row);
            });
        } else if (mode === 'menu') {
            sheetTitle.textContent = 'Feixi Mobile 1.4';
            const nr = mkEl('div'); nr.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:10px;';
            const b1 = mkEl('button', 'primary-btn', '⭐ Закладки'); b1.type = 'button'; b1.onclick = () => openSheet('bookmarks');
            const b2 = mkEl('button', 'primary-btn', '🕒 История'); b2.type = 'button'; b2.onclick = () => openSheet('history');
            nr.append(b1, b2); sheetBody.appendChild(nr);
            const tb = mkEl('div', 'sheet-item');
            const sel = mkEl('select', 'engine-select');
            const ths = [{ v: 'dark', t: 'Тёмная' }, { v: 'blue', t: 'Ночная синяя' }, { v: 'light', t: 'Светлая' }];
            ths.forEach(opt => { const o = mkEl('option', '', opt.t); o.value = opt.v; if (settings.theme === opt.v) o.selected = true; sel.appendChild(o); });
            sel.onchange = e => { settings.theme = e.target.value; applySettings(); };
            tb.append(mkEl('span', '', 'Тема'), sel); sheetBody.appendChild(tb);
                        const iosBtn = mkEl('button', 'primary-btn', '📲 Установить на iPhone');
            iosBtn.type = 'button';
            iosBtn.style.marginTop = '4px';
            iosBtn.onclick = function () { openSheet('ios-help'); };
            sheetBody.appendChild(iosBtn);
        } else if (mode === 'ios-help') {
            sheetTitle.textContent = 'Установка на iPhone';
            const steps = [
                '1. Откройте этот сайт в стандартном браузере Safari на iPhone.',
                '2. Нажмите внизу экрана кнопку «Поделиться» (квадрат со стрелкой вверх).',
                '3. Пролистайте меню вниз и выберите «На экран „Домой“».',
                '4. Нажмите «Добавить» — иконка Feixi Browser появится на рабочем столе без App Store.'
            ];
            steps.forEach(function (txt) {
                const card = mkEl('div', 'sheet-item');
                card.appendChild(mkEl('div', 'sheet-item-title', txt));
                card.firstChild.style.whiteSpace = 'normal';
                sheetBody.appendChild(card);
            });
            const backMenu = mkEl('button', 'primary-btn', '← Назад в меню');
            backMenu.type = 'button';
            backMenu.onclick = function () { openSheet('menu'); };
            sheetBody.appendChild(backMenu);
        } else {
            sheetTitle.textContent = mode === 'bookmarks' ? 'Закладки' : 'История';
            const list = mode === 'bookmarks' ? bookmarks : historyList;
            if (!list.length) sheetBody.appendChild(mkEl('div', 'sheet-item-sub', 'Пусто'));
            list.forEach((it, idx) => {
                const row = mkEl('div', 'sheet-item');
                const inf = mkEl('div', 'sheet-item-info');
                inf.append(mkEl('div', 'sheet-item-title', it.title), mkEl('div', 'sheet-item-sub', (it.time ? it.time + ' • ' : '') + it.url));
                inf.onclick = () => { navigateTo(it.url, false); closeSheet(); };
                row.appendChild(inf);
                if (mode === 'bookmarks') {
                    const dl = mkEl('button', '', '×'); dl.type = 'button'; dl.style.cssText = 'background:none;border:none;color:#ef4444;font-size:18px;padding:4px 8px;';
                    dl.onclick = e => { e.stopPropagation(); bookmarks.splice(idx, 1); localStorage.setItem('feixi_mob_bm', JSON.stringify(bookmarks)); openSheet('bookmarks'); };
                    row.appendChild(dl);
                }
                sheetBody.appendChild(row);
            });
        }
    }

    $('toggleEditQuickBtn').onclick = () => { isEditingQuick = !isEditingQuick; $('toggleEditQuickBtn').textContent = isEditingQuick ? 'Готово' : 'Изменить'; renderQuickGrid(); };
    $('sidebarOpenBtn').onclick = () => { sideBackdrop.classList.add('open'); renderSideApps(); if (activeSideId) selectSideApp(activeSideId); };
    $('sideDrawerCloseBtn').onclick = () => sideBackdrop.classList.remove('open');
    sideBackdrop.onclick = e => { if (e.target === sideBackdrop) sideBackdrop.classList.remove('open'); };
    $('sideAppOpenTabBtn').onclick = () => { const a = sideApps.find(x => x.id === activeSideId); if (a) { sideBackdrop.classList.remove('open'); navigateTo(a.url, false); } };
    $('sideAppDeleteBtn').onclick = () => {
        if (!activeSideId || sideApps.length <= 1) return;
        if (sideFrames[activeSideId]) { sideFrames[activeSideId].remove(); delete sideFrames[activeSideId]; }
        sideApps = sideApps.filter(a => a.id !== activeSideId);
        localStorage.setItem('feixi_mob_sideapps', JSON.stringify(sideApps));
        activeSideId = sideApps[0].id; renderSideApps(); selectSideApp(activeSideId);
    };
    starBtn.onclick = () => { const t = getActiveTab(); if (!t || !t.url) return; const i = bookmarks.findIndex(b => b.url === t.url); if (i !== -1) bookmarks.splice(i, 1); else bookmarks.push({ title: t.title, url: t.url }); localStorage.setItem('feixi_mob_bm', JSON.stringify(bookmarks)); updateStar(); };
    $('homeSearchForm').onsubmit = e => { e.preventDefault(); navigateTo($('homeSearchInput').value, false); $('homeSearchInput').value = ''; };
    $('assistantSearchForm').onsubmit = e => { e.preventDefault(); openAssistant($('assistantSearchInput').value); $('assistantSearchInput').value = ''; };
    addressInput.onkeydown = e => { if (e.key === 'Enter') navigateTo(addressInput.value, false); };
    engineSelect.onchange = e => { settings.engine = e.target.value; applySettings(); };
    $('homeLogoBtn').onclick = goHome; $('homeBtn').onclick = goHome;
    $('reloadBtn').onclick = () => { const t = getActiveTab(); if (t && t.url) t.iframe.src = t.url; };
    $('backBtn').onclick = () => { const t = getActiveTab(); if (t && t.url) { try { t.iframe.contentWindow.history.back(); } catch (e) { goHome(); } } };
    $('tabsBtn').onclick = () => openSheet('tabs'); $('menuBtn').onclick = () => openSheet('menu');
    $('sheetCloseBtn').onclick = closeSheet; modalSheet.onclick = e => { if (e.target === modalSheet) closeSheet(); };
    applySettings(); renderQuickGrid(); createTab('');
});
