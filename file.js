const express = require('express');
const axios = require('axios');
require('dotenv').config();

const app = express();
app.use(express.json());

// 配置
const PERSONAL_GEMINI_API_KEY = process.env.PERSONAL_GEMINI_API_KEY;
const AIHUB_API_KEY = process.env.AIHUB_API_KEY;
const DAILY_QUOTA = parseInt(process.env.DAILY_QUOTA || '20');
const PORT = process.env.PORT || 8080;

// 内存计数器
let requestCount = 0;
let lastResetDate = new Date().toDateString();

// 重置计数器
function checkAndResetCounter() {
  const today = new Date().toDateString();
  if (today !== lastResetDate) {
    requestCount = 0;
    lastResetDate = today;
    console.log(`[${new Date().toISOString()}] 计数器已重置`);
  }
}

// 主要代理端点
app.post('/api/chat', async (req, res) => {
  try {
    checkAndResetCounter();

    const { message, model = 'gemini-1.5-flash' } = req.body;

    if (!message) {
      return res.status(400).json({ error: '缺少 message 参数' });
    }

    // 决定使用哪个 API
    const useAIHub = requestCount >= DAILY_QUOTA;
    const apiSource = useAIHub ? 'AI Hub' : 'Personal Gemini API';

    console.log(`[${new Date().toISOString()}] 请求 #${requestCount + 1} - 使用: ${apiSource}`);

    let response;

    if (useAIHub) {
      // 使用 Zeabur AI Hub
      response = await axios.post('https://hnd1.aihub.zeabur.ai/v1/chat/completions', {
        model: model,
        messages: [{ role: 'user', content: message }],
        temperature: 0.7
      }, {
        headers: {
          'Authorization': `Bearer ${AIHUB_API_KEY}`,
          'Content-Type': 'application/json'
        }
      });
    } else {
      // 使用个人 Gemini API
      response = await axios.post(`https://generativelanguage.googleapis.com/v1beta/openai/`, {
        model: model,
        messages: [{ role: 'user', content: message }],
        temperature: 0.7
      }, {
        headers: {
          'Authorization': `Bearer ${PERSONAL_GEMINI_API_KEY}`,
          'Content-Type': 'application/json'
        }
      });
    }

    requestCount++;

    res.json({
      success: true,
      apiSource: apiSource,
      dailyRequestCount: requestCount,
      quotaRemaining: Math.max(0, DAILY_QUOTA - requestCount),
      message: response.data.choices[0].message.content,
      model: model
    });

  } catch (error) {
    console.error(`[${new Date().toISOString()}] 错误:`, error.message);
    res.status(500).json({
      error: '请求失败',
      details: error.message,
      currentCount: requestCount
    });
  }
});

// 健康检查端点
app.get('/health', (req, res) => {
  checkAndResetCounter();
  res.json({
    status: 'ok',
    dailyRequestCount: requestCount,
    quotaRemaining: Math.max(0, DAILY_QUOTA - requestCount),
    lastReset: lastResetDate
  });
});

// 重置计数器端点（用于测试）
app.post('/reset', (req, res) => {
  requestCount = 0;
  lastResetDate = new Date().toDateString();
  res.json({ message: '计数器已重置', count: requestCount });
});

app.listen(PORT, () => {
  console.log(`Gemini Fallback Proxy 运行在 http://0.0.0.0:${PORT}`);
  console.log(`日配额限制: ${DAILY_QUOTA} 次请求`);
});
