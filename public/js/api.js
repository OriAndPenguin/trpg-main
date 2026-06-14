// 공통 API 호출 헬퍼
// 모든 함수는 서버 응답을 그대로 반환하고, 에러는 throw 합니다.

const Api = {
    async getScenario(scenarioId) {
        const res = await fetch(`/api/scenario/${scenarioId}`);
        if (!res.ok) throw new Error('시나리오 로드 실패');
        return res.json();
    },

    async getChatHistory(scenarioId) {
        const res = await fetch(`/api/chat/${scenarioId}`);
        if (!res.ok) throw new Error('네트워크 응답 오류');
        return res.json();
    },

    async sendChat(scenarioId, userMessage, model) {
        const res = await fetch('/api/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ scenarioId, userMessage, model })
        });
        if (!res.ok) throw new Error('채팅 전송 실패');
        return res.json();
    },

    async clearChat(scenarioId) {
        const res = await fetch(`/api/chat/${scenarioId}`, { method: 'DELETE' });
        if (!res.ok) throw new Error('초기화 실패');
        return res;
    },

    async equip(scenarioId, part, item) {
        const res = await fetch(`/api/scenario/${scenarioId}/equip`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ part, item })
        });
        if (!res.ok) throw new Error('장비 변경 실패');
        return res.json();
    },

    async escapeCombat(scenarioId) {
        const res = await fetch(`/api/scenarios/${scenarioId}/combat/escape`, {
            method: 'POST'
        });
        if (!res.ok) throw new Error('전투 도주 실패');
        return res.json();
    },

    async addBestiary(scenarioId, monster) {
        const res = await fetch(`/api/scenario/${scenarioId}/bestiary`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(monster)
        });
        if (!res.ok) throw new Error('도감 등록 실패');
        return res.json();
    },

    async generateImage(scenarioId) {
        const res = await fetch('/api/generate-image', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ scenarioId })
        });
        if (!res.ok) throw new Error('이미지 생성 실패');
        return res.json();
    },

    async generatePlayerImage(scenarioId) {
        const res = await fetch('/api/generate-player-image', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ scenarioId })
        });
        if (!res.ok) throw new Error('초상화 생성 실패');
        return res.json();
    },

    async saveImageMessage(scenarioId, content, role = 'assistant') {
        const res = await fetch('/api/chat/save-image', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ scenarioId, role, content })
        });
        if (!res.ok) throw new Error('이미지 메시지 저장 실패');
        return res.json();
    }
};

window.Api = Api;
