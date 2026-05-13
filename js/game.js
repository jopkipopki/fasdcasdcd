/* ============================================================
 * game.js — основная логика: рендер, открытие кейсов, рулетка,
 * инвентарь, апгрейд, статистика, лента дропов.
 * ============================================================ */

(() => {
    'use strict';

    // ==================== Состояние ====================
    const state = {
        currentCase: null,
        spinning: false,
        spinCount: 1,
        fastMode: false,
        upgradeFrom: null,     // id предмета инвентаря
        upgradeTo: null,       // id целевого предмета
        filter: 'all',
        adOpensCounter: 0,     // счётчик для показа полноэкранной рекламы
    };

    // ==================== DOM ====================
    const $ = (s) => document.querySelector(s);
    const $$ = (s) => Array.from(document.querySelectorAll(s));

    const els = {
        loading: $('#loading-screen'),
        balance: $('#balance'),
        playerName: $('#player-name'),
        playerAvatar: $('#player-avatar'),
        rewardBtn: $('#reward-btn'),
        // views
        navBtns: $$('.nav-btn'),
        views: $$('.view'),
        // cases
        casesGrid: $('#cases-grid'),
        filterChips: $$('.chip'),
        // drops feed
        dropsFeed: $('#drops-feed'),
        // open modal
        openModal: $('#open-modal'),
        openTitle: $('#open-title'),
        openClose: $('#open-close'),
        rouletteTrack: $('#roulette-track'),
        contentsGrid: $('#contents-grid'),
        dropResult: $('#drop-result'),
        spinBtn: $('#spin-btn'),
        spinPrice: $('#spin-price'),
        countSelector: $('#count-selector'),
        fastToggle: $('#fast-toggle'),
        fastLabel: $('#fast-label'),
        // inventory
        invCount: $('#inv-count'),
        invTotal: $('#inv-total'),
        inventoryGrid: $('#inventory-grid'),
        sellAllBtn: $('#sell-all-btn'),
        // upgrade
        upgradeFromSlot: $('#upgrade-from'),
        upgradeToSlot: $('#upgrade-to'),
        upgradeInv: $('#upgrade-inventory'),
        upgradeTargets: $('#upgrade-targets'),
        upgradeChance: $('#upgrade-chance'),
        upgradeMulti: $('#upgrade-multi'),
        upgradeBtn: $('#upgrade-btn'),
        upgradeWheel: document.querySelector('.upgrade-wheel'),
        // stats
        statOpened: $('#stat-opened'),
        statSpent: $('#stat-spent'),
        statEarned: $('#stat-earned'),
        statBest: $('#stat-best'),
        statRare: $('#stat-rare'),
        statProfit: $('#stat-profit'),
        // item modal
        itemModal: $('#item-modal'),
        itemModalContent: $('#item-modal-content'),
        itemClose: $('#item-close'),
        // toast
        toast: $('#toast'),
        homeBtn: $('#home-btn'),
    };

    // ==================== Утилиты ====================
    function fmt(n) {
        n = Math.round(n);
        if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M';
        if (n >= 10000) return (n / 1000).toFixed(1) + 'K';
        return n.toLocaleString('ru-RU');
    }

    function rarityColor(key) {
        return (RARITIES[key] && RARITIES[key].color) || RARITIES.common.color;
    }

    function showToast(text, kind = '') {
        els.toast.textContent = text;
        els.toast.className = 'toast show ' + kind;
        clearTimeout(showToast._t);
        showToast._t = setTimeout(() => {
            els.toast.classList.remove('show');
        }, 2200);
    }

    function pickItemFromCase(caseDef) {
        // Выбираем редкость по взвешенной случайной величине
        const r = Math.random();
        let acc = 0;
        let chosenRarity = 'common';
        for (const rarity of RARITY_ORDER) {
            const p = caseDef.chances[rarity] || 0;
            if (p <= 0) continue;
            acc += p;
            if (r < acc) { chosenRarity = rarity; break; }
        }
        // Если в этой редкости нет предметов — откатываемся на ближайшую существующую
        let pool = ITEMS[chosenRarity];
        if (!pool || pool.length === 0) {
            for (let i = RARITY_ORDER.indexOf(chosenRarity); i >= 0; i--) {
                const r = RARITY_ORDER[i];
                if (ITEMS[r] && ITEMS[r].length) { pool = ITEMS[r]; break; }
            }
        }
        return pool[Math.floor(Math.random() * pool.length)];
    }

    // ==================== Топбар / баланс / игрок ====================
    function renderBalance(pulse = false) {
        const save = Storage.get();
        els.balance.textContent = fmt(save.balance);
        if (pulse) {
            els.balance.parentElement.classList.remove('pulse');
            void els.balance.parentElement.offsetWidth;
            els.balance.parentElement.classList.add('pulse');
        }
    }

    function renderPlayer() {
        const info = Yandex.getPlayerInfo();
        els.playerName.textContent = info.name || 'Игрок';
        if (info.avatar) {
            els.playerAvatar.textContent = '';
            els.playerAvatar.style.backgroundImage = `url(${info.avatar})`;
        } else {
            els.playerAvatar.textContent = (info.name || '?').charAt(0).toUpperCase();
        }
    }

    // ==================== Лента дропов ====================
    const feedMaxItems = 20;
    function pushToFeed(item) {
        const card = document.createElement('div');
        card.className = 'drop-card';
        card.style.setProperty('border-top-color', rarityColor(item.rarity));
        card.innerHTML = `
            <div class="drop-card-img">${item.icon}</div>
            <div class="drop-card-name">${item.name}</div>
        `;
        els.dropsFeed.prepend(card);
        while (els.dropsFeed.children.length > feedMaxItems) {
            els.dropsFeed.removeChild(els.dropsFeed.lastChild);
        }
    }

    // Начальное заполнение ленты случайными "чужими" дропами
    function seedFeed() {
        for (let i = 0; i < 12; i++) {
            const caseDef = CASES[Math.floor(Math.random() * CASES.length)];
            pushToFeed(pickItemFromCase(caseDef));
        }
    }

    // ==================== Каталог кейсов ====================
    function renderCases() {
        const filtered = state.filter === 'all'
            ? CASES
            : CASES.filter(c => c.category === state.filter);
        els.casesGrid.innerHTML = '';
        filtered.forEach(c => {
            const card = document.createElement('div');
            card.className = 'case-card';
            card.style.setProperty('--case-color', c.color);
            card.innerHTML = `
                <div class="case-card-img">${c.icon}</div>
                <div class="case-card-name">${c.name}</div>
                <div class="case-card-desc">${c.desc}</div>
                <div class="case-card-price"><span style="color:${c.color}">◆</span> ${fmt(c.price)}</div>
            `;
            card.addEventListener('click', () => openCaseModal(c));
            els.casesGrid.appendChild(card);
        });
    }

    // ==================== Модалка открытия ====================
    function openCaseModal(caseDef) {
        state.currentCase = caseDef;
        state.spinCount = 1;
        els.openTitle.textContent = caseDef.name + ' кейс';
        els.dropResult.innerHTML = '';
        // Кнопки x1/x2...
        els.countSelector.querySelectorAll('.count-btn').forEach(b => {
            b.classList.toggle('active', Number(b.dataset.count) === 1);
        });
        updateSpinButton();
        renderContents(caseDef);
        renderRouletteIdle(caseDef);
        els.openModal.classList.add('open');
    }
    function closeOpenModal() {
        if (state.spinning) return;
        state.currentCase = null;
        els.openModal.classList.remove('open');
    }

    function renderContents(caseDef) {
        // Показываем наиболее ценные предметы из редкостей с ненулевой вероятностью
        const entries = [];
        for (const rarity of RARITY_ORDER) {
            const chance = caseDef.chances[rarity];
            if (!chance || !ITEMS[rarity]) continue;
            ITEMS[rarity].forEach(item => {
                entries.push({ item, perItemChance: chance / ITEMS[rarity].length });
            });
        }
        entries.sort((a, b) => b.item.price - a.item.price);
        els.contentsGrid.innerHTML = '';
        entries.slice(0, 18).forEach(({ item, perItemChance }) => {
            const div = document.createElement('div');
            div.className = 'content-item';
            div.style.setProperty('--item-color', rarityColor(item.rarity));
            div.innerHTML = `
                <div class="img">${item.icon}</div>
                <div class="name">${item.name}</div>
                <div class="chance">${(perItemChance * 100).toFixed(2)}% · ${fmt(item.price)} ◆</div>
            `;
            els.contentsGrid.appendChild(div);
        });
    }

    function renderRouletteIdle(caseDef) {
        // Статичная лента из случайных предметов для визуала
        els.rouletteTrack.style.transition = 'none';
        els.rouletteTrack.style.transform = 'translateX(0px)';
        els.rouletteTrack.innerHTML = '';
        for (let i = 0; i < 30; i++) {
            els.rouletteTrack.appendChild(makeRouletteItem(pickItemFromCase(caseDef)));
        }
    }

    function makeRouletteItem(item) {
        const el = document.createElement('div');
        el.className = 'roulette-item';
        el.style.setProperty('--item-color', rarityColor(item.rarity));
        el.innerHTML = `
            <div class="roulette-item-img">${item.icon}</div>
            <div class="roulette-item-name">${item.name}</div>
        `;
        return el;
    }

    function updateSpinButton() {
        if (!state.currentCase) return;
        const total = state.currentCase.price * state.spinCount;
        els.spinPrice.textContent = fmt(total);
        const save = Storage.get();
        els.spinBtn.disabled = save.balance < total || state.spinning;
    }

    // ==================== Спин рулетки ====================
    const ITEM_W = 140; // ширина карточки + gap
    const ITEM_GAP = 6;
    const ITEM_FULL = ITEM_W + ITEM_GAP;

    async function spin() {
        if (state.spinning || !state.currentCase) return;
        const save = Storage.get();
        const caseDef = state.currentCase;
        const totalCost = caseDef.price * state.spinCount;
        if (save.balance < totalCost) {
            showToast('Недостаточно монет', 'error');
            return;
        }
        state.spinning = true;
        Storage.addBalance(-totalCost);
        renderBalance(true);
        updateSpinButton();
        els.dropResult.innerHTML = '';

        const winners = [];
        for (let i = 0; i < state.spinCount; i++) {
            winners.push(pickItemFromCase(caseDef));
        }

        if (state.fastMode) {
            // Мгновенный режим — без анимации
            await sleep(120);
            finishSpin(winners, caseDef);
            return;
        }

        // Строим длинную ленту так, чтобы в конце оказался победитель спина №0
        const trackLen = 60;
        const winnerIndex = 52; // позиция выигрышной карточки
        const items = [];
        for (let i = 0; i < trackLen; i++) {
            if (i === winnerIndex) items.push(winners[0]);
            else items.push(pickItemFromCase(caseDef));
        }
        els.rouletteTrack.style.transition = 'none';
        els.rouletteTrack.style.transform = 'translateX(0px)';
        els.rouletteTrack.innerHTML = '';
        items.forEach(it => els.rouletteTrack.appendChild(makeRouletteItem(it)));

        // forced reflow
        void els.rouletteTrack.offsetWidth;

        const trackWidth = els.rouletteTrack.parentElement.clientWidth;
        const centerOffset = trackWidth / 2 - ITEM_W / 2;
        // небольшая случайная "доводка", чтобы рулетка остановилась не ровно по центру
        const jitter = (Math.random() * 0.8 - 0.4) * ITEM_W;
        const target = -(winnerIndex * ITEM_FULL) + centerOffset + jitter;

        const duration = 4200;
        els.rouletteTrack.style.transition = `transform ${duration}ms cubic-bezier(0.12, 0.72, 0.18, 1.0)`;
        els.rouletteTrack.style.transform = `translateX(${target}px)`;

        await sleep(duration + 150);

        finishSpin(winners, caseDef);
    }

    function finishSpin(winners, caseDef) {
        // Добавляем в инвентарь и статистику
        let totalValue = 0;
        winners.forEach(item => {
            Storage.addItem(item.id, 1);
            totalValue += item.price;
            pushToFeed(item);
        });
        Storage.trackOpen({ casePrice: caseDef.price * state.spinCount, drops: winners });

        // Рендерим результат
        els.dropResult.innerHTML = '';
        winners.forEach((item, idx) => {
            const card = document.createElement('div');
            card.className = 'drop-result-card';
            card.style.setProperty('--item-color', rarityColor(item.rarity));
            card.style.animationDelay = (idx * 0.08) + 's';
            card.innerHTML = `
                <div class="img">${item.icon}</div>
                <div class="name">${item.name}</div>
                <div class="price">${fmt(item.price)} ◆</div>
                <div class="actions">
                    <button class="mini-btn keep">В инвентарь</button>
                    <button class="mini-btn sell">Продать</button>
                </div>
            `;
            card.querySelector('.sell').addEventListener('click', () => {
                Storage.removeItem(item.id, 1);
                Storage.addBalance(item.price);
                renderBalance(true);
                card.querySelector('.actions').innerHTML = '<span style="color:var(--green);font-size:11px;">Продано</span>';
            });
            card.querySelector('.keep').addEventListener('click', () => {
                card.querySelector('.actions').innerHTML = '<span style="color:var(--accent);font-size:11px;">Сохранено</span>';
            });
            els.dropResult.appendChild(card);
        });

        state.spinning = false;
        updateSpinButton();

        // Анимация пополнения баланса в топбаре
        renderBalance(false);

        // Каждое 3-е открытие — пытаемся показать полноэкранную рекламу
        state.adOpensCounter++;
        if (state.adOpensCounter >= 3) {
            state.adOpensCounter = 0;
            Yandex.showFullscreenAd();
        }

        // Обновляем отображение инвентаря / статистики "про запас"
        renderInventory();
        renderStats();
    }

    function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

    // ==================== Инвентарь ====================
    function getInventoryEntries() {
        const save = Storage.get();
        return save.inventory
            .map(entry => ({ ...entry, item: ITEM_BY_ID[entry.id] }))
            .filter(e => e.item)
            .sort((a, b) => b.item.price - a.item.price);
    }

    function renderInventory() {
        const entries = getInventoryEntries();
        els.invCount.textContent = entries.reduce((s, e) => s + e.count, 0);
        els.invTotal.textContent = fmt(entries.reduce((s, e) => s + e.item.price * e.count, 0));

        els.inventoryGrid.innerHTML = '';
        if (entries.length === 0) {
            els.inventoryGrid.innerHTML = '<div class="empty-state">Инвентарь пуст. Откройте кейс, чтобы получить первый предмет.</div>';
            return;
        }
        entries.forEach(({ item, count }) => {
            const el = document.createElement('div');
            el.className = 'inv-item';
            el.style.setProperty('--item-color', rarityColor(item.rarity));
            el.innerHTML = `
                ${count > 1 ? `<div class="count-badge">×${count}</div>` : ''}
                <div class="img">${item.icon}</div>
                <div class="name">${item.name}</div>
                <div class="price">${fmt(item.price)} ◆</div>
                <div class="inv-actions">
                    <button class="mini-btn info">Инфо</button>
                    <button class="mini-btn sell">Продать</button>
                </div>
            `;
            el.querySelector('.info').addEventListener('click', (e) => {
                e.stopPropagation();
                openItemModal(item, count);
            });
            el.querySelector('.sell').addEventListener('click', (e) => {
                e.stopPropagation();
                Storage.removeItem(item.id, 1);
                Storage.addBalance(item.price);
                renderBalance(true);
                renderInventory();
                renderUpgradeLists();
                showToast(`Продано за ${fmt(item.price)} ◆`, 'success');
            });
            els.inventoryGrid.appendChild(el);
        });
    }

    function sellAll() {
        const entries = getInventoryEntries();
        if (entries.length === 0) {
            showToast('Нечего продавать');
            return;
        }
        let total = 0;
        entries.forEach(({ item, count }) => {
            total += item.price * count;
            Storage.removeItem(item.id, count);
        });
        Storage.addBalance(total);
        renderBalance(true);
        renderInventory();
        renderUpgradeLists();
        showToast(`Продано всё на ${fmt(total)} ◆`, 'success');
    }

    // ==================== Модалка предмета ====================
    function openItemModal(item, count) {
        const rarity = RARITIES[item.rarity] || RARITIES.common;
        els.itemModalContent.style.setProperty('--item-color', rarity.color);
        els.itemModalContent.innerHTML = `
            <div class="big-img">${item.icon}</div>
            <div class="big-name">${item.name}</div>
            <div class="big-rarity" style="color:${rarity.color}">${rarity.name}</div>
            <div class="big-price"><span style="color:${rarity.color}">◆</span> ${fmt(item.price)}</div>
            ${count > 1 ? `<div style="color:var(--text-dim);font-size:13px;">В инвентаре: ×${count}</div>` : ''}
            <div class="actions">
                <button class="btn-secondary" id="mod-sell-one">Продать 1 (${fmt(item.price)} ◆)</button>
                ${count > 1 ? `<button class="btn-primary" id="mod-sell-all">Продать все (${fmt(item.price * count)} ◆)</button>` : ''}
            </div>
        `;
        const selOne = $('#mod-sell-one');
        const selAll = $('#mod-sell-all');
        if (selOne) selOne.addEventListener('click', () => {
            Storage.removeItem(item.id, 1);
            Storage.addBalance(item.price);
            renderBalance(true);
            renderInventory();
            renderUpgradeLists();
            closeItemModal();
        });
        if (selAll) selAll.addEventListener('click', () => {
            const total = item.price * count;
            Storage.removeItem(item.id, count);
            Storage.addBalance(total);
            renderBalance(true);
            renderInventory();
            renderUpgradeLists();
            closeItemModal();
        });
        els.itemModal.classList.add('open');
    }
    function closeItemModal() { els.itemModal.classList.remove('open'); }

    // ==================== Апгрейд ====================
    function renderUpgradeLists() {
        // Левая панель: предметы из инвентаря
        const entries = getInventoryEntries();
        els.upgradeInv.innerHTML = '';
        if (entries.length === 0) {
            els.upgradeInv.innerHTML = '<div class="empty-state">Инвентарь пуст</div>';
        } else {
            entries.forEach(({ item, count }) => {
                const el = document.createElement('div');
                el.className = 'inv-item';
                el.style.setProperty('--item-color', rarityColor(item.rarity));
                if (state.upgradeFrom === item.id) el.classList.add('selected');
                el.innerHTML = `
                    ${count > 1 ? `<div class="count-badge">×${count}</div>` : ''}
                    <div class="img">${item.icon}</div>
                    <div class="name">${item.name}</div>
                    <div class="price">${fmt(item.price)} ◆</div>
                `;
                el.addEventListener('click', () => {
                    state.upgradeFrom = state.upgradeFrom === item.id ? null : item.id;
                    renderUpgradeLists();
                });
                els.upgradeInv.appendChild(el);
            });
        }
        renderUpgradeSlot(els.upgradeFromSlot, state.upgradeFrom);

        // Правая панель: возможные цели — предметы с большей ценой
        els.upgradeTargets.innerHTML = '';
        const fromItem = state.upgradeFrom ? ITEM_BY_ID[state.upgradeFrom] : null;
        if (!fromItem) {
            els.upgradeTargets.innerHTML = '<div class="empty-state">Сначала выберите свой предмет</div>';
        } else {
            const candidates = [];
            for (const rarity of RARITY_ORDER) {
                (ITEMS[rarity] || []).forEach(it => {
                    if (it.price > fromItem.price && it.price <= fromItem.price * 15) {
                        candidates.push(it);
                    }
                });
            }
            candidates.sort((a, b) => a.price - b.price);
            candidates.slice(0, 60).forEach(item => {
                const el = document.createElement('div');
                el.className = 'inv-item';
                el.style.setProperty('--item-color', rarityColor(item.rarity));
                if (state.upgradeTo === item.id) el.classList.add('selected');
                el.innerHTML = `
                    <div class="img">${item.icon}</div>
                    <div class="name">${item.name}</div>
                    <div class="price">${fmt(item.price)} ◆</div>
                `;
                el.addEventListener('click', () => {
                    state.upgradeTo = state.upgradeTo === item.id ? null : item.id;
                    renderUpgradeLists();
                });
                els.upgradeTargets.appendChild(el);
            });
        }
        renderUpgradeSlot(els.upgradeToSlot, state.upgradeTo);
        updateUpgradeWheel();
    }

    function renderUpgradeSlot(slotEl, itemId) {
        if (!itemId) {
            slotEl.innerHTML = `<div class="empty-slot">—</div>`;
            return;
        }
        const item = ITEM_BY_ID[itemId];
        if (!item) { slotEl.innerHTML = `<div class="empty-slot">—</div>`; return; }
        slotEl.innerHTML = `
            <div class="inv-item" style="--item-color:${rarityColor(item.rarity)};">
                <div class="img" style="font-size:40px">${item.icon}</div>
                <div class="name">${item.name}</div>
                <div class="price">${fmt(item.price)} ◆</div>
            </div>
        `;
    }

    function calcUpgradeChance() {
        const from = state.upgradeFrom ? ITEM_BY_ID[state.upgradeFrom] : null;
        const to = state.upgradeTo ? ITEM_BY_ID[state.upgradeTo] : null;
        if (!from || !to) return { chance: 0, multi: 0 };
        const multi = to.price / from.price;
        // Шанс ~ 1/multi с комиссией 0.9
        const chance = Math.min(0.9, Math.max(0.01, 0.9 / multi));
        return { chance, multi };
    }

    function updateUpgradeWheel() {
        const { chance, multi } = calcUpgradeChance();
        if (!multi) {
            els.upgradeChance.textContent = '—';
            els.upgradeMulti.textContent = 'x—';
            els.upgradeBtn.disabled = true;
            els.upgradeWheel.style.background = `conic-gradient(var(--accent) 0deg, var(--bg-2) 0deg)`;
            return;
        }
        const pct = chance * 100;
        els.upgradeChance.textContent = pct.toFixed(1) + '%';
        els.upgradeMulti.textContent = 'x' + multi.toFixed(2);
        els.upgradeBtn.disabled = false;
        const deg = Math.round(chance * 360);
        els.upgradeWheel.style.background = `conic-gradient(var(--accent) ${deg}deg, var(--bg-2) ${deg}deg)`;
    }

    async function runUpgrade() {
        const from = state.upgradeFrom ? ITEM_BY_ID[state.upgradeFrom] : null;
        const to = state.upgradeTo ? ITEM_BY_ID[state.upgradeTo] : null;
        if (!from || !to) return;
        const { chance } = calcUpgradeChance();
        els.upgradeBtn.disabled = true;
        els.upgradeWheel.classList.add('spinning');
        // Удаляем исходный предмет сразу
        Storage.removeItem(from.id, 1);
        await sleep(1500);
        els.upgradeWheel.classList.remove('spinning');
        const success = Math.random() < chance;
        if (success) {
            Storage.addItem(to.id, 1);
            showToast(`Удача! Вы получили ${to.name}`, 'success');
            pushToFeed(to);
        } else {
            showToast('Не повезло, предмет сгорел', 'error');
        }
        state.upgradeFrom = null;
        state.upgradeTo = null;
        renderBalance();
        renderInventory();
        renderUpgradeLists();
    }

    // ==================== Статистика ====================
    function renderStats() {
        const st = Storage.get().stats;
        els.statOpened.textContent = fmt(st.opened);
        els.statSpent.textContent = fmt(st.spent);
        els.statEarned.textContent = fmt(st.earned);
        els.statRare.textContent = fmt(st.rare);
        els.statProfit.textContent = fmt(st.earned - st.spent);
        if (st.bestDropId && ITEM_BY_ID[st.bestDropId]) {
            const it = ITEM_BY_ID[st.bestDropId];
            els.statBest.innerHTML = `${it.icon} <span style="font-size:14px;color:${rarityColor(it.rarity)}">${it.name}</span>`;
        } else {
            els.statBest.textContent = '—';
        }
    }

    // ==================== Переключение видов ====================
    function switchView(name) {
        els.navBtns.forEach(b => b.classList.toggle('active', b.dataset.view === name));
        els.views.forEach(v => v.classList.toggle('active', v.id === 'view-' + name));
        if (name === 'inventory') renderInventory();
        if (name === 'upgrade') renderUpgradeLists();
        if (name === 'stats') renderStats();
    }

    // ==================== Reward-реклама: бесплатные монеты ====================
    const REWARD_AMOUNT = 500;
    const REWARD_COOLDOWN_MS = 2 * 60 * 1000; // 2 минуты

    function updateRewardBtn() {
        const save = Storage.get();
        const now = Date.now();
        const diff = save.lastReward + REWARD_COOLDOWN_MS - now;
        if (diff <= 0) {
            els.rewardBtn.disabled = false;
            els.rewardBtn.querySelector('.reward-text').textContent = `+${REWARD_AMOUNT}`;
        } else {
            els.rewardBtn.disabled = true;
            const sec = Math.ceil(diff / 1000);
            const mm = Math.floor(sec / 60);
            const ss = sec % 60;
            els.rewardBtn.querySelector('.reward-text').textContent = `${mm}:${String(ss).padStart(2,'0')}`;
        }
    }

    function claimReward() {
        const save = Storage.get();
        if (Date.now() - save.lastReward < REWARD_COOLDOWN_MS) return;
        els.rewardBtn.disabled = true;
        Yandex.showRewardedAd({
            onReward: () => {
                Storage.addBalance(REWARD_AMOUNT);
                Storage.setLastReward(Date.now());
                renderBalance(true);
                showToast(`+${REWARD_AMOUNT} ◆ получены!`, 'success');
                updateRewardBtn();
            },
            onClose: () => updateRewardBtn(),
            onError: () => {
                showToast('Реклама недоступна, попробуйте позже', 'error');
                updateRewardBtn();
            },
        });
    }

    // ==================== События ====================
    function bindEvents() {
        // Переключение вкладок
        els.navBtns.forEach(btn => {
            btn.addEventListener('click', () => switchView(btn.dataset.view));
        });
        els.homeBtn.addEventListener('click', () => switchView('cases'));

        // Фильтр кейсов
        els.filterChips.forEach(chip => {
            chip.addEventListener('click', () => {
                els.filterChips.forEach(c => c.classList.remove('active'));
                chip.classList.add('active');
                state.filter = chip.dataset.filter;
                renderCases();
            });
        });

        // Модалка открытия
        els.openClose.addEventListener('click', closeOpenModal);
        els.openModal.querySelector('.modal-backdrop').addEventListener('click', closeOpenModal);
        els.spinBtn.addEventListener('click', spin);
        els.countSelector.querySelectorAll('.count-btn').forEach(b => {
            b.addEventListener('click', () => {
                if (state.spinning) return;
                els.countSelector.querySelectorAll('.count-btn').forEach(x => x.classList.remove('active'));
                b.classList.add('active');
                state.spinCount = Number(b.dataset.count);
                updateSpinButton();
            });
        });
        els.fastToggle.addEventListener('click', () => {
            state.fastMode = !state.fastMode;
            els.fastLabel.textContent = 'Быстрое открытие: ' + (state.fastMode ? 'ВКЛ' : 'ВЫКЛ');
        });

        // Инвентарь
        els.sellAllBtn.addEventListener('click', sellAll);

        // Апгрейд
        els.upgradeBtn.addEventListener('click', runUpgrade);

        // Модалка предмета
        els.itemClose.addEventListener('click', closeItemModal);
        els.itemModal.querySelector('.modal-backdrop').addEventListener('click', closeItemModal);

        // Reward
        els.rewardBtn.addEventListener('click', claimReward);

        // Клавиша Esc
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                if (els.itemModal.classList.contains('open')) closeItemModal();
                else if (els.openModal.classList.contains('open')) closeOpenModal();
            }
        });

        // Пауза/возобновление (для паузы анимаций при сворачивании)
        Yandex.onPauseResume(
            () => { /* можно ставить игру на паузу */ },
            () => { updateRewardBtn(); renderBalance(); }
        );
    }

    // ==================== Старт ====================
    async function boot() {
        bindEvents();
        seedFeed();

        // SDK инициализируется параллельно
        await Yandex.init();

        // Загрузка сохранения (из облака или LS)
        await Storage.init();

        renderPlayer();
        renderBalance();
        renderCases();
        renderInventory();
        renderStats();
        renderUpgradeLists();
        updateRewardBtn();

        // Таймер cooldown'а кнопки reward
        setInterval(updateRewardBtn, 1000);

        // Имитируем чужие дропы в фоне, чтобы лента "жила"
        setInterval(() => {
            if (document.hidden) return;
            const caseDef = CASES[Math.floor(Math.random() * CASES.length)];
            pushToFeed(pickItemFromCase(caseDef));
        }, 3500);

        // Скрываем splash
        setTimeout(() => {
            els.loading.classList.add('hidden');
            setTimeout(() => els.loading.style.display = 'none', 600);
        }, 400);
    }

    document.addEventListener('DOMContentLoaded', boot);
})();
