const mongoose = require('mongoose');

const ScenarioSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    title: String,
    worldSetting: String,
    characterInfo: String,
    questLines: [String],
    quests: { type: Map, of: String, default: {} },
    inventory: { type: Map, of: Number, default: {} },
    currentLocation: { type: String, default: '시작 지점' },
    discoveredLocations: { type: [String], default: ['시작 지점'] },
    hp: { type: Number, default: 100 },
    maxHp: { type: Number, default: 100 },
    gold: { type: Number, default: 0 },
    characters: { type: Map, of: mongoose.Schema.Types.Mixed, default: {} },
    party: { type: [String], default: [] },
    skills: { type: [String], default: ['기본 공격'] },
    playerImageUrl: { type: String, default: null },
    equipment: {
        type: Map,
        of: String,
        default: { "투구": "없음", "갑옷": "없음", "상의": "없음", "하의": "없음", "악세사리": "없음", "무기": "없음" }
    },
    appearance: { type: String, default: "" },
    artStyle: { type: String, default: "고품질의 다크 판타지 유화 스타일, 걸작" },
    bestiary: { type: Map, of: mongoose.Schema.Types.Mixed, default: {} },
    currentEnemy: { type: mongoose.Schema.Types.Mixed, default: null },
    lastCombatEnemy: { type: mongoose.Schema.Types.Mixed, default: null },
    createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.models.Scenario || mongoose.model('Scenario', ScenarioSchema);
