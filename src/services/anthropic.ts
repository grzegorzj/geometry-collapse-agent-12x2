import Anthropic from '@anthropic-ai/sdk';
import { config } from '../config/env.js';
import { logger } from '../utils/logger.js';

// Initialize Anthropic client
const client = new Anthropic({
  apiKey: config.ANTHROPIC_API_KEY,
});

export interface AnthropicMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface StreamingMessageParams {
  system?: string;
  messages: AnthropicMessage[];
  model?: string;
  max_tokens?: number;
  temperature?: number;
}

export interface NonStreamingMessageParams extends StreamingMessageParams {}

/**
 * Create a streaming message with Claude
 */
export async function* createStreamingMessage(
  params: StreamingMessageParams
): AsyncGenerator<Anthropic.MessageStreamEvent> {
  try {
    const stream = await client.messages.create({
      model: params.model || 'claude-sonnet-4-5-20250929',
      max_tokens: params.max_tokens || 1024,
      temperature: params.temperature,
      system: params.system,
      messages: params.messages,
      stream: true,
    });

    for await (const event of stream) {
      yield event;
    }
  } catch (error) {
    logger.error('Anthropic streaming error:', error);
    throw error;
  }
}

/**
 * Create a non-streaming message with Claude
 */
export async function createMessage(
  params: NonStreamingMessageParams
): Promise<Anthropic.Message> {
  try {
    const response = await client.messages.create({
      model: params.model || 'claude-sonnet-4-5-20250929',
      max_tokens: params.max_tokens || 1024,
      temperature: params.temperature,
      system: params.system,
      messages: params.messages,
      stream: false,
    });

    return response;
  } catch (error) {
    logger.error('Anthropic API error:', error);
    throw error;
  }
}

export default client;
