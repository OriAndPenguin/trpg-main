const express = require('express');
const Scenario = require('../models/Scenario');
const Message = require('../models/Message');
const { SCH_IMAGE_GATEWAY_URL } = require('../config/openai');

const router = express.Router();

router.post('/api/generate-image', async (req, res) => {
    try {
        const { scenarioId } = req.body;
        const scenario = await Scenario.findById(scenarioId);
        if (!scenario) return res.status(404).send("시나리오 없음");

        const apiKey = process.env.OPENAI_API_KEY;

        const characterInfo = scenario.characterInfo;
        const worldContext = scenario.worldSetting;
        const recentEvents = scenario.questLines.length > 0
            ? scenario.questLines.slice(-3).join('. ')
            : "모험이 막 시작된 상황";

        const equipEntries = scenario.equipment && typeof scenario.equipment.entries === 'function'
            ? Array.from(scenario.equipment.entries())
            : [];
        let currentEquipString = equipEntries.length > 0
            ? equipEntries.map(([k, v]) => `${k}(${v})`).join(', ')
            : "기본 복장";

        const richPrompt = `
        그림 스타일(화풍): ${scenario.artStyle}.
        캐릭터 외형: ${scenario.appearance}.
        캐릭터 설정: ${characterInfo}
        배경 세계관: ${worldContext}.
        현재 상황: ${recentEvents}.
        현재 착용 중인 장비: ${currentEquipString}. 무기와 방어구가 캐릭터와 잘 어울리게 눈에 띄도록 그려줘.`;
        console.log(`🎨 [그림 생성 요청 전체 내용]: ${richPrompt}`);

        const response = await fetch(SCH_IMAGE_GATEWAY_URL, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${apiKey}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                "model": "gpt-image-1.5",
                "prompt": richPrompt,
                "response_format": "url"
            })
        });

        const responseText = await response.text();
        if (!response.ok) {
            return res.status(response.status).send(responseText);
        }

        const data = JSON.parse(responseText);

        let extractedImage = (data.data && data.data[0] && (data.data[0].url || data.data[0].b64_json)) || data.url || data.b64_json;

        if (extractedImage) {
            if (!extractedImage.startsWith('http') && !extractedImage.startsWith('data:image')) {
                extractedImage = `data:image/png;base64,${extractedImage}`;
            }

            console.log("✅ 이미지 생성 및 데이터 파싱 완료!");
            res.json({ imageUrl: extractedImage });
        } else {
            throw new Error("이미지 URL 또는 데이터 추출 실패");
        }

    } catch (error) {
        console.error("❌ 이미지 생성 실패:", error.message);
        res.status(500).json({ error: error.message });
    }
});

router.post('/api/chat/save-image', async (req, res) => {
    try {
        const { scenarioId, role, content } = req.body;
        await Message.create({
            scenarioId,
            role: role || 'assistant',
            content: content
        });
        res.json({ success: true });
    } catch (err) {
        console.error("❌ 이미지 저장 실패:", err);
        res.status(500).send("이미지 저장 중 오류 발생");
    }
});

router.post('/api/generate-player-image', async (req, res) => {
    try {
        const { scenarioId } = req.body;
        const scenario = await Scenario.findById(scenarioId);

        if (!scenario || !scenario.characterInfo) {
            return res.status(404).json({ error: "시나리오 또는 주인공 설정이 없습니다." });
        }

        const apiKey = process.env.OPENAI_API_KEY;

        const characterInfo = scenario.characterInfo;
        const equipEntries = scenario.equipment && typeof scenario.equipment.entries === 'function'
            ? Array.from(scenario.equipment.entries())
            : [];
        let currentEquipString = equipEntries.length > 0
            ? equipEntries.map(([k, v]) => `${k}(${v})`).join(', ')
            : "기본 복장";

        const imagePrompt = `다음 캐릭터 설정을 바탕으로 플레이어 초상화(얼굴 위주의 프로필 일러스트)를 1장 그려줘.
            설정: ${characterInfo}
            그림 스타일(화풍): ${scenario.artStyle || '애니메 스타일'}
            캐릭터 외형: ${scenario.appearance || '기본 외형'}
            현재 착용 중인 장비: ${currentEquipString}. 무기와 방어구가 캐릭터와 잘 어울리게 눈에 띄도록 그려줘.`;

        console.log(`\n================ [🖼️ 플레이어 사진 생성 요청] ================`);
        console.log(`요청 프롬프트: ${imagePrompt}`);

        const response = await fetch(SCH_IMAGE_GATEWAY_URL, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${apiKey}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                "model": "gpt-image-1.5",
                "prompt": imagePrompt,
                "response_format": "url"
            })
        });

        const responseText = await response.text();
        if (!response.ok) {
            return res.status(response.status).json({ error: responseText });
        }

        const data = JSON.parse(responseText);

        let extractedImage = (data.data && data.data[0] && (data.data[0].url || data.data[0].b64_json)) || data.url || data.b64_json;

        if (extractedImage) {
            if (!extractedImage.startsWith('http') && !extractedImage.startsWith('data:image')) {
                extractedImage = `data:image/png;base64,${extractedImage}`;
            }

            scenario.playerImageUrl = extractedImage;
            await scenario.save();

            console.log("✅ 플레이어 초상화 생성 및 저장 완료!");
            res.json({ playerImageUrl: extractedImage });
        } else {
            throw new Error("이미지 URL 또는 데이터 추출 실패");
        }

    } catch (error) {
        console.error("❌ 초상화 생성 실패:", error.message);
        res.status(500).json({ error: error.message });
    }
});

module.exports = router;
