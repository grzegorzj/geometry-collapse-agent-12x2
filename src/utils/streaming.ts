import { v4 as uuidv4 } from 'uuid';
import { ChatCompletionChunk } from '../types/openai.js';
import { Response } from 'express';

/**
 * Create an OpenAI-compatible SSE chunk
 */
export function createSSEChunk(
  content: string,
  finishReason: 'stop' | 'length' | 'content_filter' | null = null,
  role?: 'assistant'
): ChatCompletionChunk {
  return {
    id: `chatcmpl-${uuidv4().slice(0, 8)}`,
    object: 'chat.completion.chunk',
    created: Math.floor(Date.now() / 1000),
    model: 'claude-sonnet-4.5',
    choices: [
      {
        index: 0,
        delta: {
          ...(role && { role }),
          ...(content && { content }),
        },
        finish_reason: finishReason,
      },
    ],
  };
}

/**
 * Format agent status as a chat message
 * This creates visible status updates for users
 */
export function formatAgentStatus(agent: string, status: string, iteration?: number): string {
  const iterationInfo = iteration !== undefined ? ` (iteration ${iteration})` : '';
  return `\n[${agent.toUpperCase()}${iterationInfo}]: ${status}\n`;
}

/**
 * Write SSE data to response
 */
export function writeSSE(res: Response, chunk: ChatCompletionChunk): void {
  res.write(`data: ${JSON.stringify(chunk)}\n\n`);
}

/**
 * Write SSE done marker
 */
export function writeSSEDone(res: Response): void {
  res.write('data: [DONE]\n\n');
}

/**
 * Setup SSE headers for streaming response
 */
export function setupSSEHeaders(res: Response): void {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no'); // Disable nginx buffering

  // Send initial comment to establish the connection
  // This ensures the client knows the stream is active
  res.write(': SSE connection established\n\n');
  res.flushHeaders();
}

/**
 * Write error as SSE chunk
 */
export function writeSSEError(res: Response, error: string): void {
  const errorChunk = createSSEChunk(`\n[ERROR]: ${error}\n`, 'stop');
  writeSSE(res, errorChunk);
}
