import { createStreamingMessage } from '../services/anthropic.js';
import { logger } from '../utils/logger.js';

/**
 * Generator Agent - Creates geometric shapes based on user prompt
 *
 * NOTE: This is a placeholder implementation. Actual geometric shape
 * generation logic will be added later.
 */
export async function* runGenerator(
  userPrompt: string,
  feedback?: string
): AsyncGenerator<string> {
  logger.info('Generator agent started', { userPrompt, hasFeedback: !!feedback });

  // Build system prompt
  const systemPrompt = `You are a creative geometric shape generator. Your task is to describe and conceptualize geometric shapes based on user requests.

IMPORTANT: This is a placeholder implementation. For now, describe the geometric shapes you would create in detail, including:
- Shape types (circles, squares, triangles, polygons, etc.)
- Colors and styling
- Positions and dimensions
- Relationships between shapes

Be creative and detailed in your descriptions.${feedback ? `\n\nPrevious feedback from the critic:\n${feedback}\n\nPlease address this feedback in your new description.` : ''}`;

  const messages = [
    {
      role: 'user' as const,
      content: userPrompt,
    },
  ];

  try {
    // Stream Claude's response
    for await (const event of createStreamingMessage({
      system: systemPrompt,
      messages,
      max_tokens: 1024,
      temperature: 0.7,
    })) {
      if (event.type === 'content_block_delta') {
        if (event.delta.type === 'text_delta') {
          yield event.delta.text;
        }
      }
    }
  } catch (error) {
    logger.error('Generator agent error:', error);
    throw error;
  }

  logger.info('Generator agent completed');
}
