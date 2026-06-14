const path = require('path');
const express = require('express');
const Scenario = require('../models/Scenario');

const router = express.Router();

router.get('/combat.html', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'combat.html'));
});

router.post('/api/scenario/:id/equip', async (req, res) => {
    try {
        const { part, item } = req.body;
        const scenario = await Scenario.findById(req.params.id);
        if (!scenario) return res.status(404).send("시나리오 없음");

        if (!scenario.equipment) scenario.equipment = new Map();
        if (!scenario.inventory) scenario.inventory = new Map();

        const oldItem = scenario.equipment.get(part);
        if (oldItem && oldItem !== "없음") {
            const currentOldCount = scenario.inventory.get(oldItem) || 0;
            scenario.inventory.set(oldItem, currentOldCount + 1);
        }

        if (item && item !== "없음") {
            const currentNewCount = scenario.inventory.get(item) || 0;
            if (currentNewCount > 1) {
                scenario.inventory.set(item, currentNewCount - 1);
            } else {
                scenario.inventory.delete(item);
            }
        }

        scenario.equipment.set(part, item);

        await scenario.save();

        console.log(`[장비 조작] ${part} 슬롯: ${oldItem || '없음'} -> ${item}`);

        res.json({
            success: true,
            equipment: Object.fromEntries(scenario.equipment.entries()),
            inventory: Object.fromEntries(scenario.inventory.entries())
        });
    } catch (err) {
        console.error("장착 에러:", err);
        res.status(500).send(err.message);
    }
});

// 🏃 도망치기 — 현재 적 정보를 lastCombatEnemy로 보존하고 currentEnemy를 비움
router.post('/api/scenarios/:id/combat/escape', async (req, res) => {
    try {
        const scenario = await Scenario.findById(req.params.id);
        if (!scenario) return res.status(404).send("시나리오 없음");

        if (!scenario.currentEnemy) {
            return res.json({
                success: true,
                escaped: false,
                message: '진행 중인 전투가 없습니다.',
                combat: { active: false, enemy: null, lastEnemy: scenario.lastCombatEnemy || null }
            });
        }

        scenario.lastCombatEnemy = scenario.currentEnemy;
        scenario.currentEnemy = null;
        await scenario.save();

        console.log(`🏃 시스템: [${scenario.lastCombatEnemy.name}]에게서 도망. (API)`);

        res.json({
            success: true,
            escaped: true,
            combat: {
                active: false,
                enemy: null,
                lastEnemy: scenario.lastCombatEnemy
            }
        });
    } catch (err) {
        console.error("도망 처리 에러:", err);
        res.status(500).send(err.message);
    }
});

router.post('/api/scenario/:id/bestiary', async (req, res) => {
    try {
        const { name, hp, attack, defense, loot, gold } = req.body;
        const scenario = await Scenario.findById(req.params.id);
        if (!scenario) return res.status(404).send("시나리오 없음");

        if (!scenario.bestiary) scenario.bestiary = new Map();

        scenario.bestiary.set(name, {
            hp: Number(hp), attack: Number(attack), defense: Number(defense),
            loot: loot, gold: Number(gold)
        });

        await scenario.save();
        res.json({ success: true, bestiary: Object.fromEntries(scenario.bestiary.entries()) });
    } catch (err) {
        console.error("도감 추가 에러:", err);
        res.status(500).send(err.message);
    }
});

module.exports = router;
