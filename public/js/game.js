const chatWindow = document.getElementById('chat-window');
const userInput = document.getElementById('user-input');
const sendBtn = document.getElementById('send-btn');

let currentBestiary = {};
let scenarioId = "";

let currentEvents = [];
let currentQuests = {};
let currentInventory = {};
let currentLocation = "알 수 없음";
let discoveredLocations = [];
let currentEquipment = { "무기": "없음", "방어구": "없음", "장신구": "없음" };

let currentHp = 100;
let maxHp = 100;
let currentGold = 0;
let currentSkills = ['기본 공격'];
let currentCharacters = {};
let currentParty = [];

const diceBox = document.getElementById('dice-box');
const diceStatus = document.getElementById('dice-status');

function renderBestiary() {
    const listEl = document.getElementById('bestiary-list');
    if (!listEl) return;

    const entries = Object.entries(currentBestiary);
    if (entries.length === 0) {
        listEl.innerHTML = "<div style='text-align:center; color:#666; padding:20px;'>등록된 몬스터가 없습니다.</div>";
        return;
    }

    listEl.innerHTML = entries.map(([name, info]) => `
        <div style="background:white; border:1px solid #ddd; border-radius:6px; padding:10px; margin-bottom:8px; display:flex; justify-content:space-between; align-items:center; box-shadow: 0 2px 4px rgba(0,0,0,0.05);">
            <div>
                <strong style="color:#8e44ad; font-size:1.1rem;">${name}</strong>
                <div style="font-size:0.85rem; color:#444; margin-top:4px;">
                    ❤️ HP: ${info.hp} | ⚔️ ATK: ${info.attack} | 🛡️ DEF: ${info.defense}
                </div>
                <div style="font-size:0.8rem; color:#e67e22; margin-top:2px;">
                    💰 ${info.gold}G | 🎁 ${info.loot || '없음'}
                </div>
            </div>
            <div style="font-size:0.7rem; color:#999; text-align:right;">
                시스템용 태그:<br>[전투시작: ${name}]
            </div>
        </div>
    `).join('');
}

// 전투 팝업창 변수
let combatWindow = null;

function updateEnemyUI(enemyData) {
    if (enemyData) {
        if (!combatWindow || combatWindow.closed) {
            combatWindow = window.open('/combat.html', 'CombatPopup', 'width=900,height=750,left=200,top=100,resizable=yes');
        }
    } else {
        if (combatWindow && !combatWindow.closed) {
            combatWindow.close();
            combatWindow = null;
        }
    }
}

window.getPlayerStats = function() {
    let totalAtk = 5;
    let totalDef = 5;

    if (currentEquipment) {
        for (let part in currentEquipment) {
            let item = currentEquipment[part];
            if (item && item !== "없음") {
                let atkMatch = item.match(/공격\s*\+?\s*(\d+)/);
                if (atkMatch) totalAtk += parseInt(atkMatch[1], 10);

                let defMatch = item.match(/방어\s*\+?\s*(\d+)/);
                if (defMatch) totalDef += parseInt(defMatch[1], 10);
            }
        }
    }
    return { attack: totalAtk, defense: totalDef };
};

window.currentHp = currentHp;
window.maxHp = maxHp;
window.currentInventory = currentInventory;
window.getPlayerHp = function() {
    return {
        hp: typeof currentHp !== 'undefined' ? currentHp : 100,
        maxHp: typeof maxHp !== 'undefined' ? maxHp : 100
    };
};

window.getPlayerInventory = function() {
    return typeof currentInventory !== 'undefined' ? currentInventory : {};
};

window.finishCombat = function(enemyName, result, finalHp, usedItemsTag = "") {
    window.currentEnemy = null;
    currentHp = finalHp;
    window.currentHp = finalHp;

    let actionText = "";
    let hpTag = `[체력: ${finalHp}]`;
    let itemTag = usedItemsTag ? ` ${usedItemsTag}` : "";

    if (result === 'kill') {
        actionText = `[시스템] 로컬 전투 승리! 플레이어가 직접 ${enemyName}의 체력을 0 미만으로 깎아 처치했습니다. (남은 내 체력: ${finalHp}) 마스터는 전투 마무리를 멋지게 묘사하고, [전투종료] 태그와 함께 도감 전리품과 ${hpTag}${itemTag} 태그를 반드시 출력해 주세요.`;
    } else if (result === 'capture') {
        actionText = `[시스템] 로컬 전투 생포! 플레이어가 ${enemyName}의 체력을 완벽하게 계산해 기절시켰습니다! (남은 내 체력: ${finalHp}) 마스터는 생포 과정을 묘사하고, [전투종료]와 함께 [아이템획득: 포획된 ${enemyName}|1], ${hpTag}${itemTag} 태그를 출력해 주세요.`;
    } else if (result === 'lose') {
        actionText = `[시스템] 로컬 전투 패배... 플레이어가 ${enemyName}의 공격을 받고 체력이 0이 되어 쓰러졌습니다. 마스터는 캐릭터가 기절하거나 참혹하게 패배한 상황을 묘사하고, 페널티 상황을 연출해 주세요. [전투종료] 및 ${hpTag}${itemTag} 태그를 반드시 출력해 주세요.`;
    } else if (result === 'run') {
        actionText = `[시스템] 로컬 전투 도주! 플레이어가 ${enemyName}에게서 도망쳤습니다. (남은 내 체력: ${finalHp}) 상황을 묘사하고 [전투종료] 처리해 주세요. ${hpTag}${itemTag}`;
    }

    const chatInput = document.getElementById('chat-input') || document.querySelector('input[type="text"], textarea');
    if (chatInput) chatInput.value = actionText;

    if (typeof send === 'function') send();
    else {
        const sendBtn = document.querySelector('button[onclick="send()"]');
        if (sendBtn) sendBtn.click();
    }
};

function openBestiaryModal() {
    renderBestiary();
    document.getElementById('bestiary-modal').style.display = 'flex';
}

async function addNewMonster() {
    const name = document.getElementById('new-mob-name').value.trim();
    const hp = document.getElementById('new-mob-hp').value;
    const atk = document.getElementById('new-mob-atk').value;
    const def = document.getElementById('new-mob-def').value;
    const loot = document.getElementById('new-mob-loot').value.trim();
    const gold = document.getElementById('new-mob-gold').value;

    if (!name || !hp || !atk || !def) {
        alert("몬스터의 이름과 필수 능력치를 모두 입력해주세요!");
        return;
    }

    try {
        await Api.addBestiary(scenarioId, { name, hp, attack: atk, defense: def, loot, gold });
        alert(`[${name}] 등록 완료!`);
        currentBestiary[name] = { hp, attack: atk, defense: def, loot, gold };
        renderBestiary();
    } catch (err) {
        console.error(err);
    }
}

function updatePlayerImageUI(url) {
    const profileImg = document.getElementById('player-profile-img');
    if (profileImg && url) {
        profileImg.src = url;
    }
}

async function generatePlayerImage() {
    if (!scenarioId) return;
    if (!confirm("주인공 설정을 바탕으로 초상화를 그려낼까요?")) return;

    const loader = document.getElementById('profile-loading');
    loader.style.display = 'flex';

    try {
        const data = await Api.generatePlayerImage(scenarioId);
        updatePlayerImageUI(data.playerImageUrl);
        addMessage("시스템", "당신의 초상화가 완성되었습니다.");
    } catch (err) {
        console.error(err);
        alert("사진 생성 중 오류가 발생했습니다.");
    } finally {
        loader.style.display = 'none';
    }
}

function openInventoryModal() {
    document.getElementById('inventory-modal').style.display = 'flex';
    renderInventoryContent();
}

function closeInventoryModal() {
    document.getElementById('inventory-modal').style.display = 'none';
}

function updateBestiaryUI() {
    const bestiaryList = document.getElementById('bestiary-list');
    if (!bestiaryList) return;

    bestiaryList.innerHTML = '';

    if (Object.keys(currentBestiary).length === 0) {
        bestiaryList.innerHTML = '<div style="padding: 10px; color: #95a5a6;">아직 등록된 몬스터가 없습니다.</div>';
        return;
    }

    for (let name in currentBestiary) {
        let stat = currentBestiary[name];
        let itemStr = `<div style="background: #34495e; margin: 5px 0; padding: 10px; border-radius: 5px; border-left: 4px solid #e74c3c;">
            <strong style="color: #f1c40f;">${name}</strong><br>
            <span style="font-size: 0.9em; color: #ecf0f1;">
                ❤️체력: ${stat.hp} | ⚔️공격: ${stat.attack} | 🛡️방어: ${stat.defense}<br>
                🎁전리품: ${stat.loot} (${stat.gold}G)
            </span>
        </div>`;
        bestiaryList.innerHTML += itemStr;
    }
}

function animateDice(finalValue) {
    if (!diceBox || !diceStatus) return;
    diceBox.classList.add('rolling');
    diceStatus.innerText = "운명을 결정하는 중...";
    diceStatus.style.color = "#333";

    let count = 0;
    const interval = setInterval(() => {
        diceBox.innerText = Math.floor(Math.random() * 20) + 1;
        count++;
        if (count > 12) {
            clearInterval(interval);
            diceBox.classList.remove('rolling');
            diceBox.innerText = finalValue;
            diceStatus.innerText = finalValue >= 10 ? "판정 성공! 🎉" : "판정 실패... 💀";
            diceBox.style.background = finalValue >= 10 ? "#4CAF50" : "#F44336";
            diceBox.style.color = "white";

            setTimeout(() => {
                diceBox.style.background = "white";
                diceBox.style.color = "black";
            }, 3000);
        }
    }, 50);
}

function renderStatusWindowUI() {
    const hpBar = document.getElementById('hp-bar');
    const goldValue = document.getElementById('gold-value');
    const skillListModal = document.getElementById('skill-list-modal');

    if (hpBar) {
        let safeHp = Math.max(0, Math.min(currentHp, maxHp));
        let hpPercent = (safeHp / maxHp) * 100;
        hpBar.style.width = hpPercent + '%';
        hpBar.innerText = `${safeHp} / ${maxHp}`;
    }

    if (goldValue) goldValue.innerText = `${currentGold} G`;

    if (skillListModal) {
        skillListModal.innerHTML = currentSkills.length > 0
            ? currentSkills.map(skill => `<li style="margin-bottom: 10px; border-bottom: 1px dashed #ccc; padding-bottom: 5px; color: #2c3e50;">🔹 ${skill}</li>`).join('')
            : "<li style='color:#777; font-weight:normal;'>아직 습득한 스킬이 없습니다.</li>";
    }
}

function openSkillModal() {
    document.getElementById('skill-modal').style.display = 'flex';
    renderStatusWindowUI();
}

function closeSkillModal() {
    document.getElementById('skill-modal').style.display = 'none';
}

function renderMapContent() {
    const locListEl = document.getElementById('location-list-right');
    if (!locListEl) return;
    if (discoveredLocations && discoveredLocations.length > 0) {
        locListEl.innerHTML = discoveredLocations.map(loc => {
            if (loc === currentLocation) {
                return `<li style="color: var(--accent-blue-gray); font-weight: bold; list-style: none;"><span style="margin-right: 8px;">▶</span>${loc}</li>`;
            } else {
                return `<li style="color: #666; list-style: none;"><span style="margin-right: 8px; opacity: 0.5;">▷</span>${loc}</li>`;
            }
        }).join('');
    } else {
        locListEl.innerHTML = "<li style='color:#777; list-style:none;'>발견된 지역 없음</li>";
    }
}

function renderStatusContent() {
    const eventList = document.getElementById('event-list-modal');
    eventList.innerHTML = currentEvents.length > 0
        ? currentEvents.map(e => `<li>- ${e}</li>`).join('')
        : "<li style='color:#777;'>아직 기록된 주요 사건이 없습니다.</li>";

    const questList = document.getElementById('quest-list-modal');
    const questEntries = Object.entries(currentQuests);

    if (questEntries.length > 0) {
        questList.innerHTML = questEntries.map(([title, content]) => {
            const isCompleted = content.startsWith('✅');
            const style = isCompleted
                ? 'background: #d5d5d5; border-left: 4px solid #999; opacity: 0.7; text-decoration: line-through;'
                : 'background: #fff; border-left: 4px solid var(--accent-blue-gray);';
            const titleColor = isCompleted ? '#555' : '#111';

            return `
                <div style="${style} padding: 10px; margin-bottom: 10px; border-radius: 4px; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
                    <strong style="color: ${titleColor}; font-size: 1em;">${title}</strong><br>
                    <span style="color: #444; font-size: 0.9em;">${content}</span>
                </div>
            `;
        }).join('');
    } else {
        questList.innerHTML = "<p style='color: #777;'>진행 중인 퀘스트가 없습니다.</p>";
    }
    const characterList = document.getElementById('character-list-modal');
    if (characterList) {
        const charEntries = Object.entries(currentCharacters || {});
        if (charEntries.length > 0) {
            characterList.innerHTML = charEntries.map(([name, info]) => {
                const isComrade = currentParty.includes(name);
                const borderCol = isComrade ? "#3498db" : "#2c3e50";
                const badge = isComrade ? `<span style="background:#3498db; color:white; padding:2px 6px; border-radius:10px; font-size:0.7em; margin-left:5px;">🤝 파티원</span>` : '';

                const location = info.location || "알 수 없음";
                const desc = info.desc || info || "정보 없음";
                const relation = info.relation || "알 수 없음";

                return `
                <div style="background: #fff; border-left: 5px solid ${borderCol}; padding: 12px; margin-bottom: 12px; border-radius: 6px; box-shadow: 0 2px 5px rgba(0,0,0,0.08);">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px; border-bottom:1px dashed #eee; padding-bottom:5px;">
                        <strong style="color: #111; font-size: 1.1em;">${name} ${badge}</strong>
                        <span style="font-size: 0.8em; color: #7f8c8d; background:#ecf0f1; padding:2px 8px; border-radius:12px;">📍 ${location}</span>
                    </div>
                    <div style="font-size: 0.9em; color: #444; line-height: 1.5;">
                        <div style="margin-bottom: 4px;"><strong>ℹ️ 정보:</strong> ${desc}</div>
                        <div><strong>❤️ 관계:</strong> <span style="color:#d35400;">${relation}</span></div>
                    </div>
                </div>
            `}).join('');
        } else {
            characterList.innerHTML = "<p style='color: #777; margin-top:10px;'>아직 만난 인물이 없습니다.</p>";
        }
    }
}

function renderInventoryContent() {
    const invGrid = document.getElementById('inventory-grid-modal');
    const slots = ["투구", "갑옷", "상의", "하의", "악세사리", "무기"];

    const parseItemStr = (str) => {
        if (!str || str === "없음") return null;
        let tag = "";
        let stats = "";
        let namePart = str.trim();

        const tagMatch = namePart.match(/\[(.*?)\]/);
        if (tagMatch) {
            tag = tagMatch[1].trim();
            namePart = namePart.replace(tagMatch[0], "").trim();
        }

        const statsMatch = namePart.match(/\((.*?)\)/);
        if (statsMatch) {
            stats = statsMatch[1].trim();
            namePart = namePart.replace(statsMatch[0], "").trim();
        }

        return { tag: tag, name: namePart, stats: stats };
    };

    if (currentEquipment) {
        slots.forEach(part => {
            const slotEl = document.getElementById(`slot-${part}`);
            if (!slotEl) return;

            const rawItem = currentEquipment[part] || "없음";
            const itemData = parseItemStr(rawItem);

            if (itemData) {
                slotEl.classList.add('filled');
                slotEl.setAttribute('draggable', 'true');
                slotEl.setAttribute('ondragstart', `handleEquipDragStart(event, '${part}')`);
                slotEl.innerHTML = `
                    <div style="font-size: 1.2rem; margin-bottom: 2px;">✨</div>
                    <div style="font-size: 0.8rem; word-break: keep-all; font-weight: bold; color: #333;">${itemData.name}</div>
                    ${itemData.stats ? `<div style="font-size: 0.65rem; color: #d35400; font-weight: bold; margin-top: 2px;">${itemData.stats}</div>` : ''}
                `;
            } else {
                slotEl.classList.remove('filled');
                slotEl.removeAttribute('draggable');
                slotEl.innerHTML = `<span style="opacity: 0.5;">${part}</span>`;
            }
        });
    }

    if (invGrid) {
        const invEntries = Object.entries(currentInventory || {});
        invGrid.innerHTML = invEntries.length > 0
            ? invEntries.map(([rawName, count]) => {
                const itemData = parseItemStr(rawName) || { tag: "", name: rawName, stats: "" };

                const statsHtml = itemData.stats ? `<div style="font-size:0.65rem; color:#d35400; font-weight:bold; margin-top:3px; word-break:keep-all;">${itemData.stats}</div>` : '';

                return `
                    <div draggable="true" ondragstart="handleDragStart(event, '${rawName.replace(/'/g, "\\'")}')"
                         style="background: #fff; border: 2px solid #5D4037; border-radius: 8px; padding: 8px 5px; text-align: center; cursor: grab; position: relative; box-shadow: 0 4px 6px rgba(0,0,0,0.2); display: flex; flex-direction: column; justify-content: center; align-items: center;">
                        <div style="font-size: 1.3rem;">📦</div>
                        <div style="font-weight: bold; font-size: 0.85rem; line-height: 1.2; color: #333; margin-top: 4px;">${itemData.name}</div>
                        ${statsHtml}
                        <div style="position: absolute; top: -5px; right: -5px; background: #5D4037; color: white; border-radius: 50%; width: 20px; height: 20px; font-size: 0.7rem; font-weight: bold; line-height: 20px;">${count}</div>
                    </div>
                `;
            }).join('')
            : "";
    }
}

function handleDragStart(event, itemName) {
    event.dataTransfer.setData("text/plain", "EQUIP:" + itemName);
    event.target.style.opacity = '0.5';
}

function handleDragOver(event) {
    event.preventDefault();
}

async function handleDrop(event, part) {
    event.preventDefault();
    const data = event.dataTransfer.getData("text/plain");
    if (!data || !data.startsWith("EQUIP:")) return;

    const newItemName = data.split("EQUIP:")[1];

    const tagMatch = newItemName.match(/^\[(.*?)\]/);
    if (tagMatch) {
        const itemTag = tagMatch[1];
        if (itemTag !== part) {
            alert(`❌ [${itemTag}] 전용 아이템입니다. [${part}] 슬롯에는 장착할 수 없습니다!`);
            return;
        }
    } else {
        const isConfirmed = confirm(`장비 부위 정보가 없는 아이템입니다. 강제로 [${part}] 슬롯에 장착하시겠습니까?\n(포션 같은 소모품이라면 '취소'를 눌러주세요)`);
        if (!isConfirmed) return;
    }

    const oldItemName = currentEquipment[part] && currentEquipment[part] !== "없음" ? currentEquipment[part] : null;

    if (!currentEquipment) currentEquipment = {};
    if (!currentInventory) currentInventory = {};

    if (oldItemName) {
        currentInventory[oldItemName] = (currentInventory[oldItemName] || 0) + 1;
    }
    if (currentInventory[newItemName]) {
        currentInventory[newItemName] -= 1;
        if (currentInventory[newItemName] <= 0) delete currentInventory[newItemName];
    }

    currentEquipment[part] = newItemName;
    renderInventoryContent();

    try {
        const data = await Api.equip(scenarioId, part, newItemName);
        currentEquipment = data.equipment || { "투구": "없음", "갑옷": "없음", "상의": "없음", "하의": "없음", "악세사리": "없음", "무기": "없음" };
        currentInventory = data.inventory || {};
        renderInventoryContent();
    } catch (err) {
        console.error("장착 통신 에러:", err);
        alert("장비 장착 중 오류가 발생했습니다.");
    }
}

function handleEquipDragStart(event, part) {
    event.dataTransfer.setData("text/plain", "UNEQUIP:" + part);
    event.target.style.opacity = '0.5';
}

async function handleUnequipDrop(event) {
    event.preventDefault();
    const data = event.dataTransfer.getData("text/plain");

    if (!data || !data.startsWith("UNEQUIP:")) return;

    const part = data.split("UNEQUIP:")[1];
    const itemToUnequip = currentEquipment[part];

    if (!itemToUnequip || itemToUnequip === "없음") return;

    if (!currentEquipment) currentEquipment = {};
    if (!currentInventory) currentInventory = {};

    currentInventory[itemToUnequip] = (currentInventory[itemToUnequip] || 0) + 1;
    currentEquipment[part] = "없음";
    renderInventoryContent();

    try {
        const data = await Api.equip(scenarioId, part, "없음");
        currentEquipment = data.equipment || { "무기": "없음", "방어구": "없음", "장신구": "없음" };
        currentInventory = data.inventory || {};
        renderInventoryContent();
    } catch (err) {
        console.error("해제 통신 에러:", err);
        alert("장비 해제 중 오류가 발생했습니다.");
    }
}

function updateAllPanels() {
    renderStatusContent();
    renderInventoryContent();
    renderMapContent();
    renderStatusWindowUI();
}

window.onload = async () => {
    const urlParts = window.location.pathname.split('/');
    scenarioId = urlParts[urlParts.length - 1];

    if (!scenarioId || scenarioId === 'game') {
        console.error("❌ 시나리오 ID를 찾을 수 없습니다.");
        return;
    }

    await loadScenarioInfo();
    await loadHistory();
};

async function loadScenarioInfo() {
    try {
        const data = await Api.getScenario(scenarioId);

        if (data.title) {
            document.getElementById('player-name').innerText = data.title;
        }

        currentBestiary = data.bestiary || {};
        window.currentEnemy = data.currentEnemy || null;
        updateEnemyUI(window.currentEnemy);
        currentEvents = data.questLines || [];
        currentQuests = data.quests || {};
        currentInventory = data.inventory || {};
        currentEquipment = data.equipment || { "무기": "없음", "방어구": "없음", "장신구": "없음" };
        currentBestiary = data.bestiary || {};
        currentCharacters = data.characters || {};
        currentParty = data.party || [];

        if (data.currentLocation) currentLocation = data.currentLocation;
        if (data.discoveredLocations) discoveredLocations = data.discoveredLocations;
        if (typeof updateBestiaryUI === 'function') updateBestiaryUI();
        if (typeof updateEnemyUI === 'function') updateEnemyUI(window.currentEnemy);

        if (data.hp !== undefined) currentHp = data.hp;
        if (data.maxHp !== undefined) maxHp = data.maxHp;
        if (data.gold !== undefined) currentGold = data.gold;
        if (data.skills) {
            currentSkills = data.skills;
            window.currentSkills = data.skills;
        }
        if (data.playerImageUrl) updatePlayerImageUI(data.playerImageUrl);

        updateAllPanels();
    } catch (err) {
        console.error("시나리오 정보 로드 실패", err);
    }
}

function addMessage(sender, text, isImage = false) {
    if (typeof text === 'string' && text.startsWith('[시스템]')) {
        return;
    }

    const div = document.createElement('div');
    div.className = `msg ${sender === '마스터' ? 'master' : 'player'}`;

    if (isImage || (typeof text === 'string' && text.startsWith('http'))) {
        const imgSrc = text.includes('<img') ? text.match(/src=["']([^"']+)["']/)[1] : text;
        div.innerHTML = `<strong>${sender}</strong>: <br><img src="${imgSrc}" onclick="window.open(this.src)" style="cursor:pointer;">`;
    } else {
        div.innerText = `${sender}: ${text}`;
    }

    chatWindow.appendChild(div);
    chatWindow.scrollTop = chatWindow.scrollHeight;
}

async function loadHistory() {
    try {
        const history = await Api.getChatHistory(scenarioId);
        chatWindow.innerHTML = '';

        if (history && history.length > 0) {
            history.forEach((msg) => {
                const isUser = msg.role === 'user' || msg.role === 'player';
                const senderName = isUser ? '나' : '마스터';
                const content = msg.content || "내용이 없는 메시지입니다.";
                const isImg = content.startsWith('http') || content.startsWith('data:image');
                addMessage(senderName, content, isImg);
            });
        } else {
            start();
        }
    } catch (err) {
        console.error("❌ 대화 기록 표시 중 에러 발생:", err);
    }
}

async function send(message = null) {
    const userText = message !== null ? message : userInput.value.trim();
    if (!userText) return;

    if (message === null) {
        addMessage("나", userText);
        userInput.value = "";
    }

    showLoading();

    try {
        const data = await Api.sendChat(
            scenarioId,
            userText,
            document.getElementById('model-select').value
        );
        hideLoading();

        if (data.diceValue) animateDice(data.diceValue);

        addMessage("마스터", data.reply);

        currentBestiary = data.bestiary || {};

        window.currentEnemy = data.currentEnemy || null;
        updateEnemyUI(window.currentEnemy);
        renderInventoryContent();
        currentEvents = data.questLines || [];
        currentQuests = data.quests || {};
        currentInventory = data.inventory || {};
        if (data.currentLocation) currentLocation = data.currentLocation;
        if (data.discoveredLocations) discoveredLocations = data.discoveredLocations;
        currentEquipment = data.equipment || { "무기": "없음", "방어구": "없음", "장신구": "없음" };

        currentCharacters = data.characters || {};
        currentParty = data.party || [];

        if (data.hp !== undefined) currentHp = data.hp;
        if (data.maxHp !== undefined) maxHp = data.maxHp;
        if (data.gold !== undefined) currentGold = data.gold;
        if (data.skills) {
            currentSkills = data.skills;
            window.currentSkills = data.skills;
        }

        updateAllPanels();
    } catch (err) {
        hideLoading();
        console.error("❌ 통신 에러:", err);
        addMessage("시스템", "연결 에러가 발생했습니다.");
    }
}

function showLoading() {
    const loadingDiv = document.createElement('div');
    loadingDiv.id = 'ai-loading';
    loadingDiv.className = 'loading';
    loadingDiv.innerHTML = `<span>마스터가 주사위를 굴리는 중</span><div class="dot"></div><div class="dot"></div><div class="dot"></div>`;
    chatWindow.appendChild(loadingDiv);
    chatWindow.scrollTop = chatWindow.scrollHeight;
}

function hideLoading() {
    const loader = document.getElementById('ai-loading');
    if (loader) loader.remove();
}

function start() { send("게임을 시작해줘."); }

if (sendBtn) sendBtn.addEventListener('click', () => send());
if (userInput) userInput.addEventListener('keypress', (e) => { if (e.key === 'Enter') send(); });

async function clearLogs() {
    if (!confirm("모든 대화와 주요 사건 기록을 지우고 처음부터 다시 시작할까요?")) return;
    try {
        await Api.clearChat(scenarioId);
        alert("모험이 초기화되었습니다.");
        location.reload();
    } catch (err) {
        console.error("초기화 에러:", err);
    }
}

async function generateImage() {
    if (!currentEvents || currentEvents.length === 0) {
        alert("아직 요약된 주요 사건이 없어 그림을 그릴 수 없습니다!");
        return;
    }
    showLoading();
    try {
        const data = await Api.generateImage(scenarioId);
        const imageUrl = data.imageUrl || data.url;
        hideLoading();
        addMessage("마스터", imageUrl, true);

        await Api.saveImageMessage(scenarioId, imageUrl, 'assistant');
    } catch (err) {
        hideLoading();
        console.error(err);
        alert("이미지 생성 중 에러가 발생했습니다.");
    }
}

function openJournal() {
    document.getElementById('journal-modal').style.display = 'flex';
    renderStatusContent();
}
function closeJournal() {
    document.getElementById('journal-modal').style.display = 'none';
}

const openJournalBtn = document.getElementById('open-journal-btn');
if (openJournalBtn) openJournalBtn.addEventListener('click', openJournal);
