import express from 'express';
import cors from 'cors';
import { chatFlow } from './flows/chatFlow';
import { ChatFlowInput } from './schemas/message';
import { logger } from './utils/logger';

const app = express();
app.use(cors());
app.use(express.json());

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

function escapeTelegramMarkdown(text: string): string {
  // Escape special Markdown characters: _ * [ ] ( ) ~ ` > # + - = | { } . !
  return text
    .replace(/\_/g, '\\_')
    .replace(/\*/g, '\\*')
    .replace(/\[/g, '\\[')
    .replace(/\]/g, '\\]')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
    .replace(/~/g, '\\~')
    .replace(/`/g, '\\`')
    .replace(/>/g, '\\>')
    .replace(/#/g, '\\#')
    .replace(/\+/g, '\\+')
    .replace(/-/g, '\\-')
    .replace(/=/g, '\\=')
    .replace(/\|/g, '\\|')
    .replace(/\{/g, '\\{')
    .replace(/\}/g, '\\}');
}

// Chat endpoint
app.post('/api/chat', async (req, res) => {
  try {
    const { message, history = [], endpointId, userId } = req.body as ChatFlowInput;
    const escapeMarkdown = req.query.escapeMarkdown === 'true';

    if (!message || !userId) {
      return res.status(400).json({ 
        error: 'Missing required fields: message and userId are required' 
      });
    }

    // Call the chat flow
    let fullResponse = await chatFlow({
      message,
      history,
      endpointId,
      userId,
    });

    if (escapeMarkdown) {
      fullResponse = escapeTelegramMarkdown(fullResponse);
    }

    return res.json({
      success: true,
      response: fullResponse,
    });
  } catch (error) {
    logger.error('Server', 'Chat endpoint error', error);
    const errorMessage = error instanceof Error ? error.message : 'Internal server error';
    
    const telegramError = `❌ ${errorMessage}`;
    
    return res.status(500).json({ 
      success: false,
      error: errorMessage,
      response: telegramError,
    });
  }
});

const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || '0.0.0.0';

app.listen(Number(PORT), HOST, () => {
  logger.info('Server', `🚀 Server running on http://${HOST}:${PORT}`);
  logger.info('Server', `📡 Health check: http://${HOST}:${PORT}/health`);
  logger.info('Server', `💬 Chat endpoint: http://${HOST}:${PORT}/api/chat`);
});

