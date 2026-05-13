/* ============================================================
 * yandex.js — тонкая обёртка над Yandex Games SDK.
 * Если SDK недоступен (локальная отладка), методы тихо fallback'ятся.
 * ============================================================ */

const Yandex = (() => {
    let ysdk = null;
    let player = null;
    let ready = false;
    let readyCallbacks = [];

    // Ожидание загрузки SDK
    function waitForSdk(timeoutMs = 5000) {
        return new Promise((resolve) => {
            if (typeof YaGames === 'undefined') {
                // SDK не подгрузился (офлайн-режим / локальная отладка)
                const start = Date.now();
                const timer = setInterval(() => {
                    if (typeof YaGames !== 'undefined') {
                        clearInterval(timer);
                        resolve(true);
                    } else if (Date.now() - start > timeoutMs) {
                        clearInterval(timer);
                        resolve(false);
                    }
                }, 100);
            } else {
                resolve(true);
            }
        });
    }

    async function init() {
        const ok = await waitForSdk();
        if (!ok) {
            console.warn('[Yandex] SDK not available, running in standalone mode.');
            ready = true;
            readyCallbacks.forEach(cb => cb(false));
            readyCallbacks = [];
            return false;
        }
        try {
            ysdk = await YaGames.init();
            // Сообщаем платформе что игра готова
            try { ysdk.features.LoadingAPI?.ready(); } catch (_) {}
            // Пытаемся получить игрока
            try {
                player = await ysdk.getPlayer({ scopes: false });
            } catch (e) {
                console.warn('[Yandex] getPlayer failed', e);
            }
            ready = true;
            readyCallbacks.forEach(cb => cb(true));
            readyCallbacks = [];
            return true;
        } catch (e) {
            console.error('[Yandex] init failed', e);
            ready = true;
            readyCallbacks.forEach(cb => cb(false));
            readyCallbacks = [];
            return false;
        }
    }

    function onReady(cb) {
        if (ready) cb(!!ysdk);
        else readyCallbacks.push(cb);
    }

    // ------ Игрок ------
    function getPlayerInfo() {
        if (!player) return { name: 'Гость', avatar: null, mode: 'lite' };
        try {
            const mode = player.getMode && player.getMode();
            return {
                name: player.getName && player.getName() ? player.getName() : 'Игрок',
                avatar: player.getPhoto && player.getPhoto('medium'),
                mode: mode || 'lite',
            };
        } catch (_) {
            return { name: 'Игрок', avatar: null, mode: 'lite' };
        }
    }

    async function loadData() {
        if (!player || !player.getData) return null;
        try {
            const data = await player.getData(['save']);
            return data && data.save ? data.save : null;
        } catch (e) {
            console.warn('[Yandex] loadData failed', e);
            return null;
        }
    }

    async function saveData(save) {
        if (!player || !player.setData) return false;
        try {
            await player.setData({ save }, true);
            return true;
        } catch (e) {
            console.warn('[Yandex] saveData failed', e);
            return false;
        }
    }

    // ------ Реклама ------
    function showFullscreenAd(callbacks = {}) {
        if (!ysdk || !ysdk.adv) return;
        try {
            ysdk.adv.showFullscreenAdv({ callbacks });
        } catch (e) {
            console.warn('[Yandex] fullscreen adv failed', e);
        }
    }

    function showRewardedAd({ onReward, onOpen, onClose, onError } = {}) {
        if (!ysdk || !ysdk.adv) {
            // В standalone-режиме: эмулируем выдачу награды, чтобы кнопка не ломалась при отладке
            setTimeout(() => onReward && onReward(), 200);
            setTimeout(() => onClose && onClose(), 400);
            return;
        }
        try {
            ysdk.adv.showRewardedVideo({
                callbacks: {
                    onOpen: () => onOpen && onOpen(),
                    onRewarded: () => onReward && onReward(),
                    onClose: () => onClose && onClose(),
                    onError: (e) => onError && onError(e),
                },
            });
        } catch (e) {
            console.warn('[Yandex] rewarded adv failed', e);
            onError && onError(e);
        }
    }

    // ------ Игровая пауза (для системных событий) ------
    function onPauseResume(onPause, onResume) {
        if (!ysdk || !ysdk.EVENTS) return;
        try {
            ysdk.on && ysdk.on(ysdk.EVENTS.GAME_API_PAUSE, onPause);
            ysdk.on && ysdk.on(ysdk.EVENTS.GAME_API_RESUME, onResume);
        } catch (_) {}
    }

    return {
        init,
        onReady,
        getPlayerInfo,
        loadData,
        saveData,
        showFullscreenAd,
        showRewardedAd,
        onPauseResume,
        get isConnected() { return !!ysdk; },
    };
})();
