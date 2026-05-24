// ====================================
// БАЗА ДАННЫХ УМЕНИЙ
// ====================================
const SKILLS_DB = {
    "Speak Language (Ship Dialect)": {
        image: "../../skills/img_speak.png",
        description: "Знание диалектов космических кораблей"
    },
    "Navigation (Stellar)": {
        image: "../../skills/img_nav.png",
        description: "Навигация среди звёздных маршрутов"
    },
    "Forbidden Lore (Warp)": {
        image: "../../skills/img_warp.png",
        description: "Познания о варпе и его сущностях"
    },
    "Dodge +20": {
        image: "../../skills/img_dodge.png",
        description: "Повышенная реакция и способность уклоняться от атак"
    }
};

// ====================================
// БАЗА ДАННЫХ ТАЛАНТОВ
// ====================================
const TALENTS_DB = {
    "Void Accustomed": {
        image: "../../talents/img_void.png",
        description: "Нет штрафов в невесомости"
    },
    "Charmed": {
        image: "../../talents/img_charm.png",
        description: "Шанс избежать эффекта на 9 при броске d10"
    },
    "Strong Mind": {
        image: "../../talents/img_mind.png",
        description: "+10 к тестам Силы Воли против психоэффектов"
    },
    "Favoured by Fate": {
        image: "../../talents/img_fate.png",
        description: "Дополнительное постоянное очко Судьбы"
    }
};

// ====================================
// БАЗА ДАННЫХ МАЛЫХ ПСИХОСИЛ
// ====================================
const MINOR_PSYCHIC_DB = {
    "Аура страха": {
        image: "../../../small_psy/fear.png",
        threshold: "7",
        time: "Полное действие",
        sustain: "Да",
        range: "Сам",
        description: "Придает пользователю Рейтинг Страха 2, внушая ужас врагам."
    },
    "Белый шум": {
        image: "../../../small_psy/noise.png",
        threshold: "8",
        time: "Полное действие",
        sustain: "Да",
        range: "10 м",
        description: "Искажает варп и сенсоры, снижая шанс обнаружения."
    },
    "Предчувствие": {
        image: "../../../small_psy/img_presense.png",
        threshold: "6",
        time: "Частичное действие",
        sustain: "Да",
        range: "Сам",
        description: "+10 к Тестам Уклонения и Парирования."
    },
    "Забудь меня": {
        image: "../../../small_psy/forget.png",
        threshold: "6",
        time: "Частичное действие",
        sustain: "Нет",
        range: "10 м",
        description: "Цель мгновенно забывает пользователя на короткое время."
    }
};

// ====================================
// БАЗА ДАННЫХ ПСИХОСИЛ
// ====================================
const PSYCHIC_DB = {
    "Силовая стрела": {
        image: "../../../psy/arrow.png",
        threshold: "13",
        time: "Частичное действие",
        sustain: "Нет",
        range: "10м × БСВ",
        description: "Наносит 1d10 + БСВ ударного урона."
    },
    "Психический клинок": {
        image: "../../../psy/img_blade.png",
        threshold: "19",
        time: "Частичное действие",
        sustain: "Да",
        range: "Сам",
        description: "Создает энергетическое оружие, наносящее мощный резаный урон."
    },
    "Психическое сдавливание": {
        image: "../../../psy/img_crush.png",
        threshold: "17",
        time: "Частичное действие",
        sustain: "Нет",
        range: "10 м",
        description: "Давит врагов телекинетической силой, нанося урон."
    },
    "Регенерация": {
        image: "../../../psy/regen.png",
        threshold: "23",
        time: "Полное действие",
        sustain: "Да",
        range: "Сам",
        description: "Исцеляет 1d5 ран за раунд, восстанавливает усталость."
    }
};

// ====================================
// БАЗА ДАННЫХ ОРУЖИЯ
// ====================================
const WEAPONS_DB = {
    "Лазган Инквизитора": {
        image: "../../../weapon/lasgun.png",
        range: "100",
        damage: "1d10+3 Э",
        penetration: "0",
        weight: "1.5",
        price: "75",
        availability: "Средняя",
        slot: "левая рука",
        description: "Лёгкое, надёжное лазерное оружие"
    },
    "Силовой меч Инквизитора": {
        image: "../../../weapon/img_sword.png",
        range: "Ближний бой",
        damage: "1d10+5 Э",
        penetration: "5",
        weight: "3",
        price: "2500",
        availability: "Раритет",
        slot: "нет",
        description: "Силовое, парализующее оружие"
    },
    "Спенсер": {
        image: "../../../weapon/img_spencer.png",
        range: "3",
        damage: "3к10+5У",
        penetration: "2",
        weight: "1",
        price: "—",
        availability: "Уникальное",
        slot: "нет",
        description: "Взрывное оружие, игнорирует лёгкую броню"
    }
};

// ====================================
// БАЗА ДАННЫХ БРОНИ
// ====================================
const ARMOR_DB = {
    "Ячеистый боевой плащ": {
        image: "../../../other/img_meshcloak.png",
        type: "Ячеистая",
        coverage: "Всё тело",
        ap: "4",
        weight: "1.5",
        price: "350",
        availability: "Раритет",
        slot: "нет",
        description: "Лёгкая броня, защищающая всё тело"
    }
};

// ====================================
// БАЗА ДАННЫХ ВЕЩЕЙ
// ====================================
const ITEMS_DB = {
    "Инсигния Инквизитора": {
        image: "../../other/img_insignia.png",
        slot: "нет",
        description: "Символ власти, удостоверяющий полномочия."
    },
    "Вокс-бусина": {
        image: "../../other/img_vox.png",
        slot: "нет",
        description: "Средство связи с союзниками."
    },
    "Фокус Варпа": {
        image: "../../other/img_focus.png",
        slot: "нет",
        description: "Усиливает восприятие имматериума (+1 Пси-рейтинг)."
    }
};