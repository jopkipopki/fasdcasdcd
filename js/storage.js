/* ============================================================
 * storage.js — локальное сохранение + синхронизация с облаком Яндекса.
 * Формат сохранения:
 *   {
 *     balance: number,
 *     inventory: [{ id, count }],
 *     stats: { opened, spent, earned, rare, bestDropId, bestDropPrice },
 *     lastReward: number (timestamp ms),
 *     version: 1
 *   }
 * ============================================================ */

const Storage = (() => {
    const LS_KEY = 'caseRoulette:v1';
    const DEFAULT_SAVE = {
        version: 1,
        balance: 1000,           // стартовый баланс
        inventory: [],           // [{ id, count }]
        stats: {
            opened: 0,
            spent: 0,
            earned: 0,
            rare: 0,
            bestDropId: null,
            bestDropPrice: 0,
        },
        lastReward: 0,           // время последнего получения reward-монет
    };

    let current = null;
    let saveTimer = null;

    function loadLocal() {
        try {
            const raw = localStorage.getItem(LS_KEY);
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            return migrate(parsed);
        } catch (_) {
            return null;
        }
    }

    function saveLocal(data) {
        try {
            localStorage.setItem(LS_KEY, JSON.stringify(data));
        } catch (_) {}
    }

    function migrate(data) {
        // На будущее — здесь будут миграции версий
        const merged = { ...DEFAULT_SAVE, ...data };
        merged.stats = { ...DEFAULT_SAVE.stats, ...(data.stats || {}) };
        merged.inventory = Array.isArray(data.inventory) ? data.inventory : [];
        return merged;
    }

    async function init() {
        // Пытаемся подтянуть облачное сохранение, если игрок авторизован
        const cloud = await Yandex.loadData();
        const local = loadLocal();
        if (cloud && local) {
            // Выбираем более "продвинутое" сохранение по количеству открытий
            const cloudOpened = cloud.stats?.opened || 0;
            const localOpened = local.stats?.opened || 0;
            current = cloudOpened >= localOpened ? migrate(cloud) : local;
        } else if (cloud) {
            current = migrate(cloud);
        } else if (local) {
            current = local;
        } else {
            current = { ...DEFAULT_SAVE };
        }
        saveLocal(current);
        return current;
    }

    function get() { return current; }

    // Сохранение с дебаунсом: локально сразу, в облако через 2с тишины
    function save() {
        if (!current) return;
        saveLocal(current);
        if (saveTimer) clearTimeout(saveTimer);
        saveTimer = setTimeout(() => {
            Yandex.saveData(current);
        }, 2000);
    }

    // Немедленное сохранение в облако (например, при важном событии)
    function saveNow() {
        if (!current) return;
        saveLocal(current);
        Yandex.saveData(current);
    }

    // ------ Операции ------
    function addBalance(delta) {
        current.balance = Math.max(0, Math.round(current.balance + delta));
        save();
    }

    function addItem(itemId, count = 1) {
        const existing = current.inventory.find(i => i.id === itemId);
        if (existing) existing.count += count;
        else current.inventory.push({ id: itemId, count });
        save();
    }

    function removeItem(itemId, count = 1) {
        const idx = current.inventory.findIndex(i => i.id === itemId);
        if (idx === -1) return false;
        current.inventory[idx].count -= count;
        if (current.inventory[idx].count <= 0) {
            current.inventory.splice(idx, 1);
        }
        save();
        return true;
    }

    function trackOpen({ casePrice, drops }) {
        current.stats.opened += drops.length;
        current.stats.spent += casePrice;
        drops.forEach(item => {
            current.stats.earned += item.price;
            const rarity = item.rarity;
            if (['mythical', 'legendary', 'ancient', 'exceedingly', 'contraband'].includes(rarity)) {
                current.stats.rare += 1;
            }
            if (item.price > current.stats.bestDropPrice) {
                current.stats.bestDropPrice = item.price;
                current.stats.bestDropId = item.id;
            }
        });
        save();
    }

    function setLastReward(ts) {
        current.lastReward = ts;
        save();
    }

    function reset() {
        current = { ...DEFAULT_SAVE };
        saveLocal(current);
        Yandex.saveData(current);
    }

    return {
        init, get, save, saveNow,
        addBalance, addItem, removeItem,
        trackOpen, setLastReward, reset,
    };
})();
