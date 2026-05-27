const express = require('express');
const Scenario = require('../models/Scenario');
const Message = require('../models/Message');
const { openai } = require('../config/openai');

const router = express.Router();

router.get('/api/chat/:scenarioId', async (req, res) => {
    try {
        const { scenarioId } = req.params;
        console.log("🔍 요청받은 시나리오 ID:", scenarioId);

        const messages = await Message.find({ scenarioId }).sort({ createdAt: 1 });
        console.log(`📦 찾은 메시지 개수: ${messages.length}개`);

        res.json(messages);
    } catch (err) {
        console.error("❌ 로그 불러오기 실패:", err);
        res.status(500).send("로그 실패");
    }
});

router.post('/api/chat', async (req, res) => {
    if (!req.user) return res.status(401).send("로그인 필요");
    const { scenarioId, userMessage, model } = req.body;

    try {
        const scenario = await Scenario.findById(scenarioId);
        if (!scenario) return res.status(404).send("시나리오 없음");

        const messageCount = await Message.countDocuments({ scenarioId });
        const isFirstMessage = (messageCount === 0);
        const shouldSummarize = (messageCount + 1) % 5 === 0;
        const isRefreshTurn = (messageCount > 0 && (messageCount % 10 === 0 || messageCount % 10 === 1));

        const actionKeywords = ["공격", "조사", "열기", "설득", "훔치기", "사용", "회피", "방어"];
        const isAction = userMessage && actionKeywords.some(k => userMessage.includes(k));
        let diceResultText = "";
        let diceRoll = 0;

        if (isAction) {
            diceRoll = Math.floor(Math.random() * 20) + 1;
            let success = diceRoll >= 10 ? "성공" : "실패";
            if (diceRoll === 20) success = "대성공(크리티컬!)";
            if (diceRoll === 1) success = "대실패(펌블!)";
            diceResultText = `\n[판정 시스템: 플레이어 행동 시도. 주사위 결과: ${diceRoll} (${success}). 이 결과를 바탕으로 묘사하세요.]`;
        }

        let currentQuests = scenario.quests.size > 0
            ? Array.from(scenario.quests.entries()).map(([k, v]) => `${k}(${v})`).join(', ')
            : "없음";

        let equipEntries = scenario.equipment
            ? Array.from(scenario.equipment.entries())
            : Object.entries({ "무기": "없음", "방어구": "없음", "장신구": "없음" });

        let invEntries = Array.from(scenario.inventory.entries());
        let currentInvString = invEntries.length > 0
            ? invEntries.map(([k, v]) => `${k}(${v}개)`).join(', ')
            : "비어 있음";

        let currentEquipString = "무기(없음), 방어구(없음), 장신구(없음)";
        if (scenario.equipment && scenario.equipment.size > 0) {
            currentEquipString = Array.from(scenario.equipment.entries()).map(([k, v]) => `${k}(${v})`).join(', ');
        }

        const currentBestiary = scenario.bestiary ? Object.fromEntries(scenario.bestiary.entries()) : {};

        let currentCharsString = "없음";
        if (scenario.characters && scenario.characters.size > 0) {
            currentCharsString = Array.from(scenario.characters.entries()).map(([name, info]) =>
                `[${name}] 정보:${info.desc}, 관계:${info.relation}, 위치:${info.location}`
            ).join('\n');
        }

        let currentPartyString = (scenario.party && scenario.party.length > 0) ? scenario.party.join(', ') : "나홀로 모험 중";

        const bestiaryDetails = Object.entries(currentBestiary).map(([name, stats]) =>
            `- ${name} (HP: ${stats.hp}, 공격력: ${stats.attack}, 방어력: ${stats.defense}, 전리품: ${stats.loot || '없음'}, 드랍: ${stats.gold || 0}G)`
        ).join('\n');

        const statusSnapshot = `
            [현재 상황 요약]
            - 세계관: ${scenario.worldSetting}
            - 캐릭터: ${scenario.characterInfo}
            - 주요 사건: ${scenario.questLines.join(' -> ') || '없음'}
            - 현재 위치: ${scenario.currentLocation || '시작 지점'}
            - 발견한 지역: ${scenario.discoveredLocations && scenario.discoveredLocations.length > 0 ? scenario.discoveredLocations.join(', ') : '없음'}
            - 진행중인 퀘스트: ${currentQuests}
            - 보유 아이템: ${currentInvString}
            - 체력: ${scenario.hp || 100} / ${scenario.maxHp || 100}
            - 착용 장비: ${currentEquipString}
            - 금화: ${scenario.gold || 0} G
            - 세계관: ${scenario.worldSetting}
            - 현재 동료(파티): ${currentPartyString}
            - 주요 인물 도감:\n${currentCharsString}
            - 보유 스킬 (${(scenario.skills || []).length}/4개): ${(scenario.skills && scenario.skills.length > 0 ? scenario.skills.join(', ') : '없음')}`;

        const combatInfo = scenario.currentEnemy
            ? `[현재 전투 중!] 적: ${scenario.currentEnemy.name} (남은 체력: ${scenario.currentEnemy.hp}/${scenario.currentEnemy.maxHp}, 공격력: ${scenario.currentEnemy.attack}, 방어력: ${scenario.currentEnemy.defense})`
            : `[평시 상태] 현재 세계관에 존재하는 몬스터 도감 상세 정보:\n${bestiaryDetails}`;

        const systemInstruction = `당신은 TRPG 마스터입니다. 몰입감 있게 한국어로 대답하세요.
        ${shouldSummarize ? "중요: 현재까지 5턴의 대화가 진행되었습니다. 답변 끝에 [요약: 내용] 내용에 지난 5턴간의 주요 사건을 정리한 문장을 넣어 반드시 추가하세요." : ""}

        [시스템 태그 사용법 - 변화가 있을 때만 대답 맨 끝에 추가하세요]
        - 퀘스트 생성/변동: [퀘스트: 이름 | 내용]
        - 퀘스트 완료: [완료: 퀘스트이름]
        - 아이템 획득 시: [아이템획득: [장비부위] 아이템명(능력치, 가격)|수량]
          (장비부위는 투구, 갑옷, 상의, 하의, 악세사리, 무기 중 택1. 소모품은 부위 생략)
          (예: [아이템획득: [무기] 롱소드(공격+10, 100G)|1], [아이템획득: 체력 포션(회복+20, 10G)|3])
        - 아이템 소모/사용 시: [아이템소모: 아이템명|수량]
        - 장소 이동: [이동: 새로운 장소명]
        - 체력 증감 시: [체력: 남은체력숫자]
        - 최대 체력 증가 시: [최대체력: 숫자]
        - 금화 획득/소비 시: [금화: 변경된총금화]
        - 스킬 획득 시: [스킬추가: 스킬명]
        - 플레이어가 기술을 배울 때: [스킬획득: 스킬명(숫자)] (예: [스킬획득: 파이어볼(30)]) - 숫자는 데미지
        - 기존 스킬을 지울 때: [스킬삭제: 지울스킬명] (예: [스킬삭제: 파이어볼])
        - 👤 인물 조우/정보 갱신: [인물등록: 이름|정보|주인공과의 관계|현재 위치]
          (예: [인물등록: 타라|비밀을 간직한 마법사, 불을 다룸|경계함|어두운 숲])
        - 🤝 동료 합류 시: [동료합류: 이름]
        - 👋 동료 이탈 시: [동료이탈: 이름]
        - 새로운 몬스터 등장 시 도감에 등록: [도감등록: 몬스터명|체력|공격력|방어력|전리품명|드랍금화]
          (예: [도감등록: 다이어 울프|40|12|3|늑대 가죽|15])
          (🚨주의: 전투를 시작하기 전, 현재 도감 목록에 없는 새로운 적이라면 반드시 이 태그로 먼저 도감에 등록하세요.)
        - (🚨매우 중요: 플레이어는 스킬을 최대 '4개'까지만 가질 수 있습니다. 4개가 꽉 찼는데 새 스킬을 배우려 한다면, 반드시 기존 스킬 중 하나를 잊어야 한다고 경고하고, 어떤 스킬을 지울지 물어보세요. 플레이어가 지울 스킬을 선택하면 대답 끝에 [스킬삭제: 기존스킬명]과 [스킬획득: 새스킬명(숫자)]를 같이 적어주세요.)
        ${combatInfo}

        [⚔️ 전투 전용 태그 규칙 - 반드시 지키세요]
        - 전투 시작 시: [전투시작: 몬스터명] (반드시 도감에 있는 몬스터만 스폰하세요)
        - 전투 중 적 피해 발생 시: [적체력: 남은체력숫자] (직접 계산해서 남은 체력을 적으세요)
        - 적 사망 시: [전투종료] 태그를 적고, 도감을 참고하여 적절한 [아이템획득: ...]과 [금화: ...] 태그로 전리품을 반드시 지급하세요.
        `;

        const systemMessage = {
            role: "system",
            content: systemInstruction + "\n" + statusSnapshot + (diceResultText || "")
        };

        const prevMessages = await Message.find({ scenarioId }).sort({ createdAt: -1 }).limit(5);
        const history = prevMessages.reverse()
            .filter(msg => msg.content && !msg.content.startsWith('data:image') && !msg.content.startsWith('http'))
            .map(msg => ({ role: msg.role, content: msg.content }));

        let finalMessages = [systemMessage];
        if (isFirstMessage) {
            finalMessages.push({
                role: "user",
                content: `[모험 시작] 아래 설정을 바탕으로 오프닝을 시작해줘.\n${statusSnapshot}`
            });
        } else {
            if (isRefreshTurn) {
                finalMessages.push({ role: "user", content: `(마스터, 상황 복습: ${statusSnapshot})` });
            }
            finalMessages = finalMessages.concat(history);
            finalMessages.push({ role: "user", content: userMessage || "게임을 계속해줘." });
        }

        console.log("\n================ [🤖 AI 호출 프롬프트] ================");
        console.log(`순번: ${messageCount + 1} / 주사위: ${diceRoll || '없음'} / 요약요청: ${shouldSummarize}`);
        console.log(finalMessages);

        const targetModel = model || "gpt-4o-mini";
        const response = await openai.chat.completions.create({
            model: targetModel,
            messages: finalMessages,
            max_tokens: 1000,
            temperature: 0.8
        });

        let rawReply = response.choices[0].message.content;
        let aiReplyWithDice = isAction ? `🎲 주사위 판정: ${diceRoll}\n\n${rawReply}` : rawReply;

        let isUpdated = false;

        const bestiaryAddMatches = Array.from(rawReply.matchAll(/\[도감등록:\s*([^|\]]+)\|\s*([^|\]]+)\|\s*([^|\]]+)\|\s*([^|\]]+)\|\s*([^|\]]+)\|\s*([^\]]+)\]/g));

        if (bestiaryAddMatches.length > 0) {
            if (!scenario.bestiary || typeof scenario.bestiary.set !== 'function') {
                scenario.bestiary = new Map(Object.entries(scenario.bestiary || {}));
            }

            bestiaryAddMatches.forEach(m => {
                const name = m[1].trim();
                const hp = parseInt(m[2].replace(/[^0-9]/g, ''), 10) || 10;
                const attack = parseInt(m[3].replace(/[^0-9]/g, ''), 10) || 1;
                const defense = parseInt(m[4].replace(/[^0-9]/g, ''), 10) || 0;
                const loot = m[5].trim();
                const gold = parseInt(m[6].replace(/[^0-9]/g, ''), 10) || 0;

                scenario.bestiary.set(name, { hp, attack, defense, loot, gold });
                currentBestiary[name] = { hp, attack, defense, loot, gold };
                console.log(`📖 시스템: 도감 몬스터 [${name}] 저장 성공!`);
            });

            scenario.markModified('bestiary');
            isUpdated = true;
        }

        const combatStartMatch = rawReply.match(/\[전투시작:\s*(.*?)\]/);
        if (combatStartMatch) {
            const enemyName = combatStartMatch[1].trim();
            if (currentBestiary[enemyName]) {
                scenario.currentEnemy = { ...currentBestiary[enemyName], name: enemyName, maxHp: currentBestiary[enemyName].hp };
                isUpdated = true;
                console.log(`⚔️ 시스템: [${enemyName}] 와(과)의 전투가 시작되었습니다!`);
            } else {
                console.log(`⚠️ 시스템 방어: 도감에 없는 몬스터(${enemyName})와 전투를 시도하여 무시했습니다.`);
            }
        }

        const enemyHpMatch = rawReply.match(/\[적체력:\s*(\d+)\]/);
        if (enemyHpMatch && scenario.currentEnemy) {
            scenario.currentEnemy.hp = parseInt(enemyHpMatch[1], 10);
            isUpdated = true;
        }

        if (rawReply.includes("[전투종료]") || (scenario.currentEnemy && scenario.currentEnemy.hp <= 0)) {
            scenario.currentEnemy = null;
            isUpdated = true;
        }

        if (!isFirstMessage && userMessage) {
            await Message.create({ scenarioId, role: 'user', content: userMessage });
        }
        await Message.create({ scenarioId, role: 'assistant', content: aiReplyWithDice });

        const questMatches = Array.from(rawReply.matchAll(/\[퀘스트: (.*?) \| (.*?)\]/g));
        const eventMatch = rawReply.match(/\[요약: (.*?)\]/);
        const completedMatches = Array.from(rawReply.matchAll(/\[완료: (.*?)\]/g));
        const locationMatch = rawReply.match(/\[이동: (.*?)\]/);
        const equipMatches = Array.from(rawReply.matchAll(/\[장비착용:\s*([^|\]]+)\s*\|\s*((?:\[[^\]]*\])?[^\]]+)\]/g));
        const hpMatch = rawReply.match(/\[체력:\s*(\d+)\]/);
        const maxHpMatch = rawReply.match(/\[최대체력:\s*(\d+)\]/);
        const goldMatch = rawReply.match(/\[금화:\s*(\d+)\]/);

        const charMatches = Array.from(rawReply.matchAll(/\[인물등록:\s*([^|]+)\|\s*([^|]+)\|\s*([^|]+)\|\s*([^\]]+)\]/g));
        if (charMatches.length > 0) {
            if (!scenario.characters || typeof scenario.characters.set !== 'function') {
                scenario.characters = new Map(Object.entries(scenario.characters || {}));
            }
            charMatches.forEach(m => {
                const name = m[1].trim();
                scenario.characters.set(name, {
                    desc: m[2].trim(),
                    relation: m[3].trim(),
                    location: m[4].trim()
                });
                console.log(`👤 시스템: 인물 상세 정보 갱신 [${name}]`);
            });
            scenario.markModified('characters');
            isUpdated = true;
        }

        const joinMatches = Array.from(rawReply.matchAll(/\[동료합류:\s*(.+?)\]/g));
        if (joinMatches.length > 0) {
            if (!scenario.party) scenario.party = [];
            joinMatches.forEach(m => {
                const name = m[1].trim();
                if (!scenario.party.includes(name)) scenario.party.push(name);
                console.log(`🤝 시스템: [${name}] 파티 합류!`);
            });
            isUpdated = true;
        }

        const leaveMatches = Array.from(rawReply.matchAll(/\[동료이탈:\s*(.+?)\]/g));
        if (leaveMatches.length > 0) {
            if (scenario.party) {
                leaveMatches.forEach(m => {
                    const name = m[1].trim();
                    scenario.party = scenario.party.filter(p => p !== name);
                    console.log(`👋 시스템: [${name}] 파티 이탈`);
                });
                isUpdated = true;
            }
        }

        const skillRemoveMatch = rawReply.match(/\[스킬삭제:\s*(.+?)\]/g);
        if (skillRemoveMatch && scenario.skills) {
            skillRemoveMatch.forEach(tag => {
                const rawSkillName = tag.match(/\[스킬삭제:\s*(.+?)\]/)[1].trim();
                const searchName = rawSkillName.split('(')[0].trim();

                const idx = scenario.skills.findIndex(s => s.startsWith(searchName));
                if (idx !== -1) {
                    const removedSkill = scenario.skills.splice(idx, 1)[0];
                    console.log(`🗑️ 시스템: [${removedSkill}] 스킬을 잊었습니다.`);
                    isUpdated = true;
                }
            });
            scenario.markModified('skills');
        }

        const skillMatch = rawReply.match(/\[스킬획득:\s*(.+?)\]/g);
        if (skillMatch) {
            if (!scenario.skills) scenario.skills = [];

            skillMatch.forEach(tag => {
                const skillName = tag.match(/\[스킬획득:\s*(.+?)\]/)[1].trim();

                if (!scenario.skills.includes(skillName)) {
                    if (scenario.skills.length < 4) {
                        scenario.skills.push(skillName);
                        console.log(`✨ 시스템: 플레이어가 [${skillName}] 스킬을 습득했습니다!`);
                        isUpdated = true;
                    } else {
                        console.log(`⚠️ 시스템 방어: 스킬 한도(4개) 초과! [${skillName}] 획득이 차단되었습니다.`);
                    }
                }
            });
            scenario.markModified('skills');
        }

        const itemGetMatches = Array.from(rawReply.matchAll(/\[(?:아이템획득|아이템):\s*((?:\[[^\]]*\])?[^|\]]+)(?:\|(\d+))?\]/g));
        const itemRemoveMatches = Array.from(rawReply.matchAll(/\[아이템소모:\s*(.*?)(?:\|(\d+))?\]/g));

        equipMatches.forEach(m => {
            const part = m[1].trim();
            const rawItem = m[2].trim();

            let targetItem = rawItem;
            const searchName = rawItem.split('(')[0].trim();
            for (let key of scenario.inventory.keys()) {
                if (key.startsWith(searchName)) {
                    targetItem = key;
                    break;
                }
            }

            if (!scenario.equipment) scenario.equipment = new Map();
            scenario.equipment.set(part, targetItem);
            console.log(`[장비 장착] ${part} 슬롯에 ${targetItem} 장착 완료!`);
            isUpdated = true;
        });

        itemGetMatches.forEach(m => {
            const name = m[1].trim();
            const count = m[2] ? parseInt(m[2], 10) : 1;
            const currentCount = scenario.inventory.get(name) || 0;
            scenario.inventory.set(name, currentCount + count);
            isUpdated = true;
        });

        itemRemoveMatches.forEach(m => {
            const rawName = m[1].trim();
            const count = m[2] ? parseInt(m[2], 10) : 1;
            const searchName = rawName.split('(')[0].trim();

            let targetKey = null;
            for (let key of scenario.inventory.keys()) {
                if (key.startsWith(searchName)) { targetKey = key; break; }
            }

            if (targetKey) {
                const currentCount = scenario.inventory.get(targetKey) || 0;
                const newCount = currentCount - count;
                if (newCount <= 0) scenario.inventory.delete(targetKey);
                else scenario.inventory.set(targetKey, newCount);
                isUpdated = true;
            }
        });

        if (locationMatch) {
            const newLocation = locationMatch[1].trim();
            scenario.currentLocation = newLocation;
            if (!scenario.discoveredLocations) scenario.discoveredLocations = [];
            if (!scenario.discoveredLocations.includes(newLocation)) {
                scenario.discoveredLocations.push(newLocation);
            }
            isUpdated = true;
        }

        if (hpMatch) {
            scenario.hp = parseInt(hpMatch[1], 10);
            isUpdated = true;
        }
        if (maxHpMatch) {
            scenario.maxHp = parseInt(maxHpMatch[1], 10);
            isUpdated = true;
        }
        if (goldMatch) {
            scenario.gold = parseInt(goldMatch[1], 10);
            isUpdated = true;
        }

        questMatches.forEach(m => {
            scenario.quests.set(m[1].trim(), m[2].trim());
            isUpdated = true;
        });

        completedMatches.forEach(m => {
            const qName = m[1].trim();
            if (scenario.quests.has(qName)) {
                const content = scenario.quests.get(qName);
                if (!content.startsWith('✅')) {
                    scenario.quests.set(qName, `✅ 완료됨: ${content}`);
                    isUpdated = true;
                }
            }
        });

        if (eventMatch) {
            scenario.questLines.push(eventMatch[1].trim());
            isUpdated = true;
        }

        if (isUpdated) {
            await Scenario.findByIdAndUpdate(scenarioId, {
                $set: {
                    quests: scenario.quests,
                    inventory: scenario.inventory,
                    questLines: scenario.questLines,
                    equipment: scenario.equipment,
                    currentLocation: scenario.currentLocation,
                    discoveredLocations: scenario.discoveredLocations,
                    hp: scenario.hp,
                    maxHp: scenario.maxHp,
                    gold: scenario.gold,
                    skills: scenario.skills,
                    bestiary: scenario.bestiary ? Object.fromEntries(scenario.bestiary.entries()) : {},
                    currentEnemy: scenario.currentEnemy
                }
            });
        }

        const cleanReply = aiReplyWithDice.replace(/\[(요약|퀘스트|완료|아이템|아이템획득|아이템소모|장비착용|이동|체력|최대체력|금화|스킬추가|스킬획득|스킬삭제|도감등록|인물등록|동료합류|동료이탈): .*?\]/g, "").trim();
        return res.json({
            reply: cleanReply,
            party: scenario.party || [],
            characters: (scenario.characters && typeof scenario.characters.entries === 'function')
                ? Object.fromEntries(scenario.characters.entries())
                : (scenario.characters || {}),

            diceValue: diceRoll,
            questLines: scenario.questLines,
            qquests: scenario.quests ? Object.fromEntries(scenario.quests.entries()) : {},
            inventory: scenario.inventory ? Object.fromEntries(scenario.inventory.entries()) : {},
            currentLocation: scenario.currentLocation,
            equipment: scenario.equipment ? Object.fromEntries(scenario.equipment.entries()) : { "무기": "없음", "방어구": "없음", "장신구": "없음" },
            discoveredLocations: scenario.discoveredLocations,
            hp: scenario.hp !== undefined ? scenario.hp : 100,
            maxHp: scenario.maxHp !== undefined ? scenario.maxHp : 100,
            gold: scenario.gold !== undefined ? scenario.gold : 0,
            playerImageUrl: scenario.playerImageUrl,
            skills: scenario.skills || [],
            bestiary: scenario.bestiary ? Object.fromEntries(scenario.bestiary.entries()) : {},
            currentEnemy: scenario.currentEnemy || null
        });

    } catch (error) {
        console.error("❌ 에러 발생:", error);
        if (!res.headersSent) res.status(500).send("서버 에러: " + error.message);
    }
});

router.delete('/api/chat/:scenarioId', async (req, res) => {
    try {
        const { scenarioId } = req.params;

        await Message.deleteMany({ scenarioId });

        await Scenario.findByIdAndUpdate(scenarioId, {
            $set: {
                questLines: [],
                quests: {},
                inventory: {},
                equipment: { "투구": "없음", "갑옷": "없음", "상의": "없음", "하의": "없음", "장신구": "없음", "무기": "없음" },
                hp: 100,
                maxHp: 100,
                gold: 0,
                skills: [],
                currentLocation: "시작 지점",
                discoveredLocations: [],
                bestiary: {},
                currentEnemy: null
            }
        });

        res.send("초기화 완료");
    } catch (err) {
        res.status(500).send(err.message);
    }
});

module.exports = router;
