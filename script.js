let characterData = {};

    function parseData(input) {
        if (!input || !input.trim()) {
            console.error('Файл char.txt пуст или не содержит данных');
            return;
        }

        characterData = {};
        const sections = input.split(/(?:^|\n)\s*(?=(Общее|Характеристики|Умения|Таланты|Малые психосилы|Психосилы|Оружие|Броня|Вещи|Заметки)\s*:)/);

        sections.forEach(section => {
            const lines = section.trim().split('\n');
            const sectionName = lines[0].replace(':', '').trim();
            
            if (sectionName === 'Общее') {
                characterData.general = parseGeneral(lines.slice(1));
            } else if (sectionName === 'Характеристики') {
                characterData.characteristics = parseCharacteristics(lines.slice(1));
            } else if (sectionName === 'Умения') {
                // ИЗМЕНЕНО: используем parseNameList если database доступна
                characterData.skills = typeof SKILLS_DB !== 'undefined' ? parseNameList(lines.slice(1), SKILLS_DB) : parseItems(lines.slice(1));
            } else if (sectionName === 'Таланты') {
                // ИЗМЕНЕНО: используем parseNameList если database доступна
                characterData.talents = typeof TALENTS_DB !== 'undefined' ? parseNameList(lines.slice(1), TALENTS_DB) : parseItems(lines.slice(1));
            } else if (sectionName === 'Малые психосилы') {
                // ИЗМЕНЕНО: используем parseNameList если database доступна
                characterData.minorPsychic = typeof MINOR_PSYCHIC_DB !== 'undefined' ? parseNameList(lines.slice(1), MINOR_PSYCHIC_DB) : parsePsychic(lines.slice(1));
            } else if (sectionName === 'Психосилы') {
                // ИЗМЕНЕНО: используем parseNameList если database доступна
                characterData.psychic = typeof PSYCHIC_DB !== 'undefined' ? parseNameList(lines.slice(1), PSYCHIC_DB) : parsePsychic(lines.slice(1));
            } else if (sectionName === 'Оружие') {
                // ИЗМЕНЕНО: используем parseNameList если database доступна
                characterData.weapons = typeof WEAPONS_DB !== 'undefined' ? parseNameList(lines.slice(1), WEAPONS_DB) : parseWeapons(lines.slice(1));
            } else if (sectionName === 'Броня') {
                // ИЗМЕНЕНО: используем parseNameList если database доступна
                characterData.armor = typeof ARMOR_DB !== 'undefined' ? parseNameList(lines.slice(1), ARMOR_DB) : parseArmor(lines.slice(1));
            } else if (sectionName === 'Вещи') {
                // ИЗМЕНЕНО: используем parseNameList если database доступна
                characterData.items = typeof ITEMS_DB !== 'undefined' ? parseNameList(lines.slice(1), ITEMS_DB) : parseGenericItems(lines.slice(1));
            } else if (sectionName === 'Заметки') {
                characterData.notes = lines.slice(1).join('\n').trim();
            }
        });

        renderCharacter();
    }

    function parseGeneral(lines) {
        const general = {};
        lines.forEach(line => {
            if (line.includes('[') && line.includes(']')) {
                general.portrait = line.match(/\[(.*?)\]/)[1];
            } else if (line.includes(':')) {
                const [key, value] = line.split(':').map(s => s.trim());
                general[key] = value;
            }
        });
        return general;
    }

    function parseCharacteristics(lines) {
        const chars = {};
        lines.forEach(line => {
            if (line.includes(':')) {
                const [key, value] = line.split(':').map(s => s.trim());
                chars[key] = value;
            }
        });
        return chars;
    }

    // НОВАЯ ФУНКЦИЯ: Парсит список имён и ищет данные в базе
    function parseNameList(lines, database) {
        return lines
            .filter(line => {
                const trimmed = line.trim();
                return trimmed && !trimmed.includes(':') && !trimmed.includes('|');
            })
            .map(line => {
                const name = line.trim();
                const dbEntry = database[name];
                
                if (!dbEntry) {
                    console.warn(`⚠️ Элемент "${name}" не найден в базе данных`);
                    return {
                        name: name,
                        image: '',
                        description: 'Описание отсутствует'
                    };
                }
                
                return {
                    name: name,
                    ...dbEntry
                };
            });
    }

    function parseItems(lines) {
        return lines.filter(line => line.includes('|')).map(line => {
            const parts = line.split('|').map(s => s.trim());
            return {
                name: parts[0],
                image: parts[1]?.match(/\[(.*?)\]/)?.[1] || '',
                description: parts[2] || ''
            };
        });
    }

    function parsePsychic(lines) {
        return lines.filter(line => line.includes('|')).map(line => {
            const parts = line.split('|').map(s => s.trim());
            return {
                name: parts[0],
                image: parts[1]?.match(/\[(.*?)\]/)?.[1] || '',
                threshold: parts[2] || '',
                time: parts[3] || '',
                sustain: parts[4] || '',
                range: parts[5] || '',
                description: parts[6] || ''
            };
        });
    }

    function parseWeapons(lines) {
        return lines.filter(line => line.includes('|')).map(line => {
            const parts = line.split('|').map(s => s.trim());
            return {
                name: parts[0],
                image: parts[1]?.match(/\[(.*?)\]/)?.[1] || '',
                range: parts[2] || '',
                damage: parts[3] || '',
                penetration: parts[4] || '',
                weight: parts[5] || '',
                price: parts[6] || '',
                availability: parts[7] || '',
                slot: parts[8] || 'нет',
                description: parts[9] || ''
            };
        });
    }

    function parseArmor(lines) {
        return lines.filter(line => line.includes('|')).map(line => {
            const parts = line.split('|').map(s => s.trim());
            return {
                name: parts[0],
                image: parts[1]?.match(/\[(.*?)\]/)?.[1] || '',
                type: parts[2] || '',
                coverage: parts[3] || '',
                ap: parts[4] || '',
                weight: parts[5] || '',
                price: parts[6] || '',
                availability: parts[7] || '',
                slot: parts[8] || 'нет',
                description: parts[9] || ''
            };
        });
    }

    function parseGenericItems(lines) {
        return lines.filter(line => line.includes('|')).map(line => {
            const parts = line.split('|').map(s => s.trim());
            return {
                name: parts[0],
                image: parts[1]?.match(/\[(.*?)\]/)?.[1] || '',
                slot: parts[2] || 'нет',
                description: parts[3] || ''
            };
        });
    }

    function renderCharacter() {
        if (characterData.general) renderGeneral();
        if (characterData.characteristics) renderCharacteristics();
        if (characterData.skills) renderSkills();
        if (characterData.talents) renderTalents();
        if (characterData.minorPsychic) renderMinorPsychic();
        if (characterData.psychic) renderPsychic();
        if (characterData.weapons) renderWeapons();
        if (characterData.armor) renderArmor();
        if (characterData.items) renderItems();
        if (characterData.notes) renderNotes();
        
        renderSlots();
    }

    function renderGeneral() {
        const container = document.getElementById('generalInfo');
        const g = characterData.general;

        const nameTitle = document.getElementById('characterName');
        if (nameTitle && g['Имя Фамилия']) {
            nameTitle.textContent = `☩ ${g['Имя Фамилия'].toUpperCase()} ☩`;
        }
        
        let html = '';
        if (g.portrait) {
            html += `<img src="${g.portrait}" alt="Портрет" class="portrait" onerror="this.src='data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%22300%22 height=%22300%22><rect fill=%22%23222%22 width=%22300%22 height=%22300%22/><text x=%2250%%22 y=%2250%%22 font-size=%2220%22 fill=%22%23666%22 text-anchor=%22middle%22 dy=%22.3em%22>Нет изображения</text></svg>'">`;
        }
        
        Object.entries(g).forEach(([key, value]) => {
            if (key !== 'portrait' && key !== 'Имя Фамилия') {
                html += `
                    <div class="info-item">
                        <span class="label">${key}:</span>
                        <span class="value">${value}</span>
                    </div>
                `;
            }
        });
        
        container.innerHTML = html;
    }

    function renderCharacteristics() {
        const container = document.getElementById('characteristics');
        const chars = characterData.characteristics;
        
        let html = '';
        Object.entries(chars).forEach(([key, value]) => {
            html += `
                <div class="char-item">
                    <div class="char-label">${key}</div>
                    <div class="char-value">${value}</div>
                </div>
            `;
        });
        
        container.innerHTML = html;
    }

    function renderSkills() {
        const container = document.getElementById('skills');
        const skills = characterData.skills;
        
        let html = '';
        skills.forEach((skill, index) => {
            html += `
                <div class="skill-item" onclick="showSkillModal(${index})">
                    <img src="${skill.image}" alt="${skill.name}" onerror="this.src='data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2250%22 height=%2250%22><rect fill=%22%23333%22 width=%2250%22 height=%2250%22/></svg>'">
                    <div class="name">${skill.name}</div>
                </div>
            `;
        });
        
        container.innerHTML = html;
    }

    function renderTalents() {
        const container = document.getElementById('talents');
        const talents = characterData.talents;
        
        let html = '';
        talents.forEach((talent, index) => {
            html += `
                <div class="talent-item" onclick="showTalentModal(${index})">
                    <img src="${talent.image}" alt="${talent.name}" onerror="this.src='data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2250%22 height=%2250%22><rect fill=%22%23333%22 width=%2250%22 height=%2250%22/></svg>'">
                    <div class="name">${talent.name}</div>
                </div>
            `;
        });
        
        container.innerHTML = html;
    }

    function renderMinorPsychic() {
        const container = document.getElementById('minorPsychic');
        const powers = characterData.minorPsychic;
        
        let html = '';
        powers.forEach((power, index) => {
            html += `
                <div class="psychic-item" onclick="showPsychicModal(${index}, true)">
                    <img src="${power.image}" alt="${power.name}" onerror="this.src='data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2280%22 height=%2280%22><rect fill=%22%23333%22 width=%2280%22 height=%2280%22/></svg>'">
                </div>
            `;
        });
        
        container.innerHTML = html;
    }

    function renderPsychic() {
        const container = document.getElementById('psychic');
        const powers = characterData.psychic;
        
        let html = '';
        powers.forEach((power, index) => {
            html += `
                <div class="psychic-item" onclick="showPsychicModal(${index}, false)">
                    <img src="${power.image}" alt="${power.name}" onerror="this.src='data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2280%22 height=%2280%22><rect fill=%22%23333%22 width=%2280%22 height=%2280%22/></svg>'">
                </div>
            `;
        });
        
        container.innerHTML = html;
    }

    function renderWeapons() {
        const container = document.getElementById('weapons');
        const weapons = characterData.weapons;
        
        let html = '';
        weapons.forEach((weapon, index) => {
            html += `
                <div class="item-card" onclick="showWeaponModal(${index})">
                    <img src="${weapon.image}" alt="${weapon.name}" onerror="this.src='data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2280%22 height=%2280%22><rect fill=%22%23333%22 width=%2280%22 height=%2280%22/></svg>'">
                </div>
            `;
        });
        
        container.innerHTML = html;
    }

    function renderArmor() {
        const container = document.getElementById('armor');
        const armor = characterData.armor;
        
        let html = '';
        armor.forEach((item, index) => {
            html += `
                <div class="item-card" onclick="showArmorModal(${index})">
                    <img src="${item.image}" alt="${item.name}" onerror="this.src='data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2280%22 height=%2280%22><rect fill=%22%23333%22 width=%2280%22 height=%2280%22/></svg>'">
                </div>
            `;
        });
        
        container.innerHTML = html;
    }

    function renderItems() {
        const container = document.getElementById('items');
        const items = characterData.items;
        
        let html = '';
        items.forEach((item, index) => {
            html += `
                <div class="item-card" onclick="showItemModal(${index})">
                    <img src="${item.image}" alt="${item.name}" onerror="this.src='data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2280%22 height=%2280%22><rect fill=%22%23333%22 width=%2280%22 height=%2280%22/></svg>'">
                </div>
            `;
        });
        
        container.innerHTML = html;
    }

    function renderNotes() {
        const container = document.getElementById('notes');
        container.innerHTML = characterData.notes;
    }

    function renderSlots() {
        const slots = document.querySelectorAll('.slot');
        slots.forEach(slot => {
            const slotName = slot.dataset.slot.toLowerCase();
            slot.classList.remove('filled');
            slot.innerHTML = `<span class="slot-label">${slot.dataset.slot}</span>`;
        });

        // Заполняем слоты оружием
        if (characterData.weapons) {
            characterData.weapons.forEach((weapon, index) => {
                const slotName = weapon.slot.toLowerCase();
                const slotElement = document.querySelector(`.slot[data-slot="${slotName}"]`);
                if (slotElement && slotName !== 'нет') {
                    slotElement.classList.add('filled');
                    slotElement.innerHTML = `
                        <img src="${weapon.image}" alt="${weapon.name}" onerror="this.src='data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%22100%22 height=%22100%22><rect fill=%22%23333%22 width=%22100%22 height=%22100%22/></svg>'">
                        <span class="slot-label">${slotName}</span>
                    `;
                    slotElement.onclick = () => showWeaponModal(index);
                }
            });
        }

        // Заполняем слоты броней
        if (characterData.armor) {
            characterData.armor.forEach((armor, index) => {
                const slotName = armor.slot.toLowerCase();
                const slotElement = document.querySelector(`.slot[data-slot="${slotName}"]`);
                if (slotElement && slotName !== 'нет' && !slotElement.classList.contains('filled')) {
                    slotElement.classList.add('filled');
                    slotElement.innerHTML = `
                        <img src="${armor.image}" alt="${armor.name}" onerror="this.src='data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%22100%22 height=%22100%22><rect fill=%22%23333%22 width=%22100%22 height=%22100%22/></svg>'">
                        <span class="slot-label">${slotName}</span>
                    `;
                    slotElement.onclick = () => showArmorModal(index);
                }
            });
        }

        // Заполняем слоты вещами
        if (characterData.items) {
            characterData.items.forEach((item, index) => {
                const slotName = item.slot.toLowerCase();
                const slotElement = document.querySelector(`.slot[data-slot="${slotName}"]`);
                if (slotElement && slotName !== 'нет' && !slotElement.classList.contains('filled')) {
                    slotElement.classList.add('filled');
                    slotElement.innerHTML = `
                        <img src="${item.image}" alt="${item.name}" onerror="this.src='data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%22100%22 height=%22100%22><rect fill=%22%23333%22 width=%22100%22 height=%22100%22/></svg>'">
                        <span class="slot-label">${slotName}</span>
                    `;
                    slotElement.onclick = () => showItemModal(index);
                }
            });
        }
    }

    function showSkillModal(index) {
        const skill = characterData.skills[index];
        const modalBody = document.getElementById('modalBody');
        
        modalBody.innerHTML = `
            <div class="modal-header">
                <img src="${skill.image}" alt="${skill.name}" onerror="this.src='data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2280%22 height=%2280%22><rect fill=%22%23333%22 width=%2280%22 height=%2280%22/></svg>'">
                <h2>${skill.name}</h2>
            </div>
            <div class="modal-body">
                <div class="modal-description">${skill.description}</div>
            </div>
        `;
        
        document.getElementById('modal').classList.add('active');
    }

    function showTalentModal(index) {
        const talent = characterData.talents[index];
        const modalBody = document.getElementById('modalBody');
        
        modalBody.innerHTML = `
            <div class="modal-header">
                <img src="${talent.image}" alt="${talent.name}" onerror="this.src='data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2280%22 height=%2280%22><rect fill=%22%23333%22 width=%2280%22 height=%2280%22/></svg>'">
                <h2>${talent.name}</h2>
            </div>
            <div class="modal-body">
                <div class="modal-description">${talent.description}</div>
            </div>
        `;
        
        document.getElementById('modal').classList.add('active');
    }

    function showPsychicModal(index, isMinor) {
        const power = isMinor ? characterData.minorPsychic[index] : characterData.psychic[index];
        const modalBody = document.getElementById('modalBody');
        
        modalBody.innerHTML = `
            <div class="modal-header">
                <img src="${power.image}" alt="${power.name}" onerror="this.src='data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2280%22 height=%2280%22><rect fill=%22%23333%22 width=%2280%22 height=%2280%22/></svg>'">
                <h2>${power.name}</h2>
            </div>
            <div class="modal-body">
                <div class="modal-param">
                    <span class="param-label">Порог:</span>
                    <span class="param-value">${power.threshold}</span>
                </div>
                <div class="modal-param">
                    <span class="param-label">Время:</span>
                    <span class="param-value">${power.time}</span>
                </div>
                <div class="modal-param">
                    <span class="param-label">Поддержание:</span>
                    <span class="param-value">${power.sustain}</span>
                </div>
                <div class="modal-param">
                    <span class="param-label">Дистанция:</span>
                    <span class="param-value">${power.range}</span>
                </div>
                <div class="modal-description">${power.description}</div>
            </div>
        `;
        
        document.getElementById('modal').classList.add('active');
    }

    function showWeaponModal(index) {
        const weapon = characterData.weapons[index];
        const modalBody = document.getElementById('modalBody');
        
        modalBody.innerHTML = `
            <div class="modal-header">
                <img src="${weapon.image}" alt="${weapon.name}" onerror="this.src='data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2280%22 height=%2280%22><rect fill=%22%23333%22 width=%2280%22 height=%2280%22/></svg>'">
                <h2>${weapon.name}</h2>
            </div>
            <div class="modal-body">
                <div class="modal-param">
                    <span class="param-label">Дистанция:</span>
                    <span class="param-value">${weapon.range}</span>
                </div>
                <div class="modal-param">
                    <span class="param-label">Урон:</span>
                    <span class="param-value">${weapon.damage}</span>
                </div>
                <div class="modal-param">
                    <span class="param-label">Пробивание:</span>
                    <span class="param-value">${weapon.penetration}</span>
                </div>
                <div class="modal-param">
                    <span class="param-label">Вес:</span>
                    <span class="param-value">${weapon.weight}</span>
                </div>
                <div class="modal-param">
                    <span class="param-label">Цена:</span>
                    <span class="param-value">${weapon.price}</span>
                </div>
                <div class="modal-param">
                    <span class="param-label">Доступность:</span>
                    <span class="param-value">${weapon.availability}</span>
                </div>
                <div class="modal-description">${weapon.description}</div>
            </div>
        `;
        
        document.getElementById('modal').classList.add('active');
    }

    function showArmorModal(index) {
        const armor = characterData.armor[index];
        const modalBody = document.getElementById('modalBody');
        
        modalBody.innerHTML = `
            <div class="modal-header">
                <img src="${armor.image}" alt="${armor.name}" onerror="this.src='data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2280%22 height=%2280%22><rect fill=%22%23333%22 width=%2280%22 height=%2280%22/></svg>'">
                <h2>${armor.name}</h2>
            </div>
            <div class="modal-body">
                <div class="modal-param">
                    <span class="param-label">Тип брони:</span>
                    <span class="param-value">${armor.type}</span>
                </div>
                <div class="modal-param">
                    <span class="param-label">Покрытие:</span>
                    <span class="param-value">${armor.coverage}</span>
                </div>
                <div class="modal-param">
                    <span class="param-label">ОБ:</span>
                    <span class="param-value">${armor.ap}</span>
                </div>
                <div class="modal-param">
                    <span class="param-label">Вес:</span>
                    <span class="param-value">${armor.weight}</span>
                </div>
                <div class="modal-param">
                    <span class="param-label">Цена:</span>
                    <span class="param-value">${armor.price}</span>
                </div>
                <div class="modal-param">
                    <span class="param-label">Доступность:</span>
                    <span class="param-value">${armor.availability}</span>
                </div>
                <div class="modal-description">${armor.description}</div>
            </div>
        `;
        
        document.getElementById('modal').classList.add('active');
    }

    function showItemModal(index) {
        const item = characterData.items[index];
        const modalBody = document.getElementById('modalBody');
        
        modalBody.innerHTML = `
            <div class="modal-header">
                <img src="${item.image}" alt="${item.name}" onerror="this.src='data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2280%22 height=%2280%22><rect fill=%22%23333%22 width=%2280%22 height=%2280%22/></svg>'">
                <h2>${item.name}</h2>
            </div>
            <div class="modal-body">
                <div class="modal-description">${item.description}</div>
            </div>
        `;
        
        document.getElementById('modal').classList.add('active');
    }

    function closeModal() {
        document.getElementById('modal').classList.remove('active');
    }

    // Закрытие модального окна при клике вне его
    window.onclick = function(event) {
        const modal = document.getElementById('modal');
        if (event.target === modal) {
            closeModal();
        }
    }

// Выравнивание высоты верхних блоков
    function alignTopBlocks() {
        const blocks = [
            document.getElementById('generalBlock'),
            document.getElementById('characteristicsBlock'),
            document.querySelector('.character-slots')
        ];
        
        if (!blocks.every(b => b)) return;
        
        blocks.forEach(b => b.style.height = 'auto');
        
        setTimeout(() => {
            const maxH = Math.max(...blocks.map(b => b.offsetHeight));
            blocks.forEach(b => b.style.height = maxH + 'px');
        }, 300);
    }

    // Автозагрузка из char.js
    window.onload = function() {
        if (typeof CHARACTER_DATA !== 'undefined') {
            parseData(CHARACTER_DATA);
            setTimeout(alignTopBlocks, 500);
        }
    };

    // Выравнивание при изменении размера окна
    window.addEventListener('resize', () => setTimeout(alignTopBlocks, 100));