/* ============================================================
 * data.js — определения предметов, редкостей и кейсов.
 * Предметы абстрактные (оружие/скины вымышленные), без реальных
 * игровых брендов, чтобы соответствовать требованиям Яндекс.Игр.
 * ============================================================ */

// Редкости — от обычной до запредельной
const RARITIES = {
    common:       { key: 'common',       name: 'Обычный',      color: '#9ca3af' },
    uncommon:     { key: 'uncommon',     name: 'Необычный',    color: '#3b82f6' },
    rare:         { key: 'rare',         name: 'Редкий',       color: '#8b5cf6' },
    mythical:     { key: 'mythical',     name: 'Мифический',   color: '#d946ef' },
    legendary:    { key: 'legendary',    name: 'Легендарный',  color: '#ef4444' },
    ancient:      { key: 'ancient',      name: 'Древний',      color: '#f59e0b' },
    exceedingly:  { key: 'exceedingly',  name: 'Исключительный',color: '#fde047' },
    contraband:   { key: 'contraband',   name: 'Контрабанда',  color: '#22d3ee' },
};

// Категории предметов с набором иконок-эмодзи
const ITEM_POOLS = {
    pistol:   ['🔫'],
    rifle:    ['🪖'],
    knife:    ['🗡️', '🔪', '⚔️'],
    gloves:   ['🧤'],
    sticker:  ['✨', '🌟', '💫'],
    gem:      ['💎', '🔷', '🔶'],
    chest:    ['🏆', '👑'],
    aux:      ['🛡️', '🎯', '🔥', '⚡', '❄️'],
};

// Генератор имени предмета: [префикс] + [база] + [суффикс]
const NAME_PREFIX = ['Неон', 'Кибер', 'Инферно', 'Астра', 'Эхо', 'Стелс', 'Призрак', 'Солнце',
                     'Лёд', 'Гроза', 'Нова', 'Вихрь', 'Зенит', 'Рубин', 'Титан', 'Оникс'];
const NAME_SUFFIX = ['I', 'II', 'III', 'Pro', 'X', 'Z', 'Ultra', 'Plus', 'Neo', ''];

function buildItemSet(category, baseName, rarity, basePrice, count = 4) {
    const icons = ITEM_POOLS[category] || ['📦'];
    const items = [];
    for (let i = 0; i < count; i++) {
        const prefix = NAME_PREFIX[(i * 3 + baseName.length) % NAME_PREFIX.length];
        const suffix = NAME_SUFFIX[(i + baseName.length) % NAME_SUFFIX.length];
        const price = Math.round(basePrice * (0.7 + Math.random() * 0.6));
        items.push({
            id: `${category}_${baseName}_${i}`.toLowerCase().replace(/\s+/g, '_'),
            name: `${prefix} ${baseName}${suffix ? ' ' + suffix : ''}`,
            icon: icons[i % icons.length],
            rarity: rarity,
            price: price,
        });
    }
    return items;
}

// Все предметы сгруппированы по редкости. Стоимость примерная.
const ITEMS = {
    common: [
        ...buildItemSet('pistol', 'Пистолет',  'common', 12, 6),
        ...buildItemSet('aux',    'Патрон',    'common', 10, 4),
    ],
    uncommon: [
        ...buildItemSet('pistol', 'Пистолет',  'uncommon', 35, 5),
        ...buildItemSet('rifle',  'Автомат',   'uncommon', 45, 5),
    ],
    rare: [
        ...buildItemSet('rifle',  'Винтовка',  'rare', 120, 5),
        ...buildItemSet('pistol', 'Магнум',    'rare', 140, 4),
    ],
    mythical: [
        ...buildItemSet('rifle',  'Дробовик',  'mythical', 380, 4),
        ...buildItemSet('gem',    'Кристалл',  'mythical', 420, 3),
    ],
    legendary: [
        ...buildItemSet('knife',  'Клинок',    'legendary', 1200, 4),
        ...buildItemSet('gloves', 'Перчатки',  'legendary', 1400, 3),
    ],
    ancient: [
        ...buildItemSet('knife',  'Меч',       'ancient', 3800, 3),
        ...buildItemSet('gem',    'Рубин',     'ancient', 4500, 2),
    ],
    exceedingly: [
        ...buildItemSet('chest',  'Трофей',    'exceedingly', 14000, 2),
    ],
    contraband: [
        {
            id: 'contraband_golden_key',
            name: 'Золотой ключ',
            icon: '🗝️',
            rarity: 'contraband',
            price: 42000,
        },
        {
            id: 'contraband_dragon',
            name: 'Дракон',
            icon: '🐉',
            rarity: 'contraband',
            price: 88000,
        },
    ],
};

// Быстрый поиск предмета по id
const ITEM_BY_ID = {};
Object.values(ITEMS).forEach(list => list.forEach(it => { ITEM_BY_ID[it.id] = it; }));

/**
 * Кейс: цена, иконка, цвет акцента и распределение вероятностей по редкостям.
 * Суммы chances должны быть равны 1.
 */
const CASES = [
    {
        id: 'starter',
        name: 'Стартовый',
        desc: 'Идеален для первых открытий',
        icon: '📦',
        color: '#9ca3af',
        price: 25,
        category: 'cheap',
        chances: {
            common: 0.7995,
            uncommon: 0.18,
            rare: 0.02,
            mythical: 0.0004,
            legendary: 0.0001,
        },
    },
    {
        id: 'night',
        name: 'Ночной',
        desc: 'Тёмные тона, яркие дропы',
        icon: '🌙',
        color: '#6366f1',
        price: 75,
        category: 'cheap',
        chances: {
            common: 0.55,
            uncommon: 0.32,
            rare: 0.12,
            mythical: 0.009,
            legendary: 0.0009,
            ancient: 0.0001,
        },
    },
    {
        id: 'neon',
        name: 'Неоновый',
        desc: 'Кислотные предметы средней редкости',
        icon: '💿',
        color: '#22d3ee',
        price: 180,
        category: 'mid',
        chances: {
            common: 0.35,
            uncommon: 0.40,
            rare: 0.20,
            mythical: 0.042,
            legendary: 0.007,
            ancient: 0.001,
        },
    },
    {
        id: 'fire',
        name: 'Огненный',
        desc: 'Горячие предметы, редкие клинки',
        icon: '🔥',
        color: '#ef4444',
        price: 400,
        category: 'mid',
        chances: {
            common: 0.20,
            uncommon: 0.35,
            rare: 0.30,
            mythical: 0.11,
            legendary: 0.035,
            ancient: 0.0045,
            exceedingly: 0.0005,
        },
    },
    {
        id: 'ice',
        name: 'Ледяной',
        desc: 'Холодные скины и кристаллы',
        icon: '❄️',
        color: '#38bdf8',
        price: 650,
        category: 'mid',
        chances: {
            common: 0.10,
            uncommon: 0.30,
            rare: 0.35,
            mythical: 0.18,
            legendary: 0.05,
            ancient: 0.018,
            exceedingly: 0.002,
        },
    },
    {
        id: 'gold',
        name: 'Золотой',
        desc: 'Дорогие клинки и перчатки',
        icon: '💰',
        color: '#f59e0b',
        price: 1500,
        category: 'expensive',
        chances: {
            uncommon: 0.20,
            rare: 0.40,
            mythical: 0.28,
            legendary: 0.09,
            ancient: 0.027,
            exceedingly: 0.003,
        },
    },
    {
        id: 'dragon',
        name: 'Драконий',
        desc: 'Шанс на контрабанду',
        icon: '🐲',
        color: '#a855f7',
        price: 3500,
        category: 'expensive',
        chances: {
            rare: 0.30,
            mythical: 0.40,
            legendary: 0.20,
            ancient: 0.08,
            exceedingly: 0.018,
            contraband: 0.002,
        },
    },
    {
        id: 'royal',
        name: 'Королевский',
        desc: 'Топовый кейс для охотников за редкостями',
        icon: '👑',
        color: '#fde047',
        price: 8000,
        category: 'expensive',
        chances: {
            mythical: 0.40,
            legendary: 0.35,
            ancient: 0.20,
            exceedingly: 0.045,
            contraband: 0.005,
        },
    },
];

const CASE_BY_ID = {};
CASES.forEach(c => { CASE_BY_ID[c.id] = c; });

// Список доступных редкостей для удобства
const RARITY_ORDER = [
    'common', 'uncommon', 'rare', 'mythical',
    'legendary', 'ancient', 'exceedingly', 'contraband',
];
