const express = require('express');
const Scenario = require('../models/Scenario');
const Message = require('../models/Message');

const router = express.Router();

router.get('/api/my-scenarios', async (req, res) => {
    if (!req.user) return res.json([]);
    const scenarios = await Scenario.find({ userId: req.user._id }).sort({ createdAt: -1 });
    res.json(scenarios);
});

router.get('/api/scenario/:id', async (req, res) => {
    try {
        const scenario = await Scenario.findById(req.params.id);
        if (!scenario) return res.status(404).send("시나리오를 찾을 수 없습니다.");

        const scenarioData = scenario.toObject();

        res.json({
            ...scenarioData,
            quests: scenario.quests ? Object.fromEntries(scenario.quests.entries()) : {},
            inventory: scenario.inventory ? Object.fromEntries(scenario.inventory.entries()) : {},
            playerImageUrl: scenario.playerImageUrl || null,
            equipment: scenario.equipment ? Object.fromEntries(scenario.equipment.entries()) : { "무기": "없음", "방어구": "없음", "장신구": "없음" },
            bestiary: (scenario.bestiary && typeof scenario.bestiary.entries === 'function') ? Object.fromEntries(scenario.bestiary.entries()) : (scenario.bestiary || {}),
            party: scenario.party || [],
            characters: (scenario.characters && typeof scenario.characters.entries === 'function')
                ? Object.fromEntries(scenario.characters.entries())
                : (scenario.characters || {}),
            currentEnemy: scenario.currentEnemy || null,
            combatStarted: false,
            combatResumed: false,
            combat: {
                active: !!(scenario.currentEnemy && (scenario.currentEnemy.hp === undefined || scenario.currentEnemy.hp > 0)),
                enemy: scenario.currentEnemy || null,
                lastEnemy: scenario.lastCombatEnemy || null
            }
        });
    } catch (err) {
        console.error("시나리오 로드 에러:", err);
        res.status(500).send(err.message);
    }
});

router.post('/api/scenarios', async (req, res) => {
    if (!req.user) return res.status(401).send("Unauthorized");

    const newScenario = new Scenario({
        userId: req.user._id,
        title: req.body.title,
        worldSetting: req.body.worldSetting,
        characterInfo: req.body.characterInfo,
        appearance: req.body.appearance,
        artStyle: req.body.artStyle
    });
    await newScenario.save();
    res.json({ success: true });
});

router.put('/api/scenarios/:id', async (req, res) => {
    try {
        if (!req.user) return res.status(401).send("Unauthorized");

        const { title, worldSetting, characterInfo, appearance, artStyle } = req.body;

        const updatedScenario = await Scenario.findOneAndUpdate(
            { _id: req.params.id, userId: req.user._id },
            { title, worldSetting, characterInfo, appearance, artStyle },
            { new: true }
        );

        if (!updatedScenario) {
            return res.status(404).send("시나리오를 찾을 수 없거나 수정 권한이 없습니다.");
        }

        res.json({ message: "수정 성공", scenario: updatedScenario });
    } catch (error) {
        console.error("시나리오 수정 에러:", error);
        res.status(500).send("서버 오류가 발생했습니다.");
    }
});

router.delete('/api/scenarios/:id', async (req, res) => {
    try {
        if (!req.user) return res.status(401).send("로그인이 필요합니다.");
        const scenarioId = req.params.id;

        const deletedScenario = await Scenario.findOneAndDelete({
            _id: scenarioId,
            userId: req.user._id
        });

        if (!deletedScenario) return res.status(404).send("삭제 권한이 없습니다.");

        await Message.deleteMany({ scenarioId: scenarioId });

        res.status(200).send("삭제 성공");
    } catch (error) {
        res.status(500).send("삭제 실패: " + error.message);
    }
});

module.exports = router;
