import { ChatMessage } from '../types/openai.js';
import { AnthropicMessage } from './anthropic.js';

/**
 * Convert OpenAI messages to Anthropic format
 * Extracts system messages and returns them separately
 */
export function convertOpenAIToAnthropic(messages: ChatMessage[]): {
  system?: string;
  messages: AnthropicMessage[];
} {
  const systemMessages: string[] = [];
  const anthropicMessages: AnthropicMessage[] = [];

  for (const message of messages) {
    if (message.role === 'system') {
      systemMessages.push(message.content);
    } else if (message.role === 'user' || message.role === 'assistant') {
      anthropicMessages.push({
        role: message.role,
        content: message.content,
      });
    }
  }

  return {
    system: systemMessages.length > 0 ? systemMessages.join('\n\n') : undefined,
    messages: anthropicMessages,
  };
}

/**
 * Extract the last user message from OpenAI messages
 * Useful for getting the user's prompt
 */
export function extractUserPrompt(messages: ChatMessage[]): string {
  const userMessages = messages.filter((m) => m.role === 'user');
  if (userMessages.length === 0) {
    throw new Error('No user message found in request');
  }
  return userMessages[userMessages.length - 1].content;
}

/**
 * Extract system prompt from OpenAI messages
 */
export function extractSystemPrompt(messages: ChatMessage[]): string | undefined {
  const systemMessages = messages.filter((m) => m.role === 'system');
  if (systemMessages.length === 0) {
    return undefined;
  }
  return systemMessages.map((m) => m.content).join('\n\n');
}
