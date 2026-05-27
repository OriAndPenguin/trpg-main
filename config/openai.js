const { OpenAI } = require('openai');

const openai = new OpenAI({
    apiKey: process.env.SCH_AIHUB_API_KEY,
    baseURL: "https://factchat-cloud.mindlogic.ai/v1/gateway"
});

const SCH_IMAGE_GATEWAY_URL = "https://factchat-cloud.mindlogic.ai/v1/gateway/images/generate/";

module.exports = { openai, SCH_IMAGE_GATEWAY_URL };
