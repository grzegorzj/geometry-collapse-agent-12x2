import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { logger } from '../utils/logger.js';
import { extractUserPrompt } from '../services/formatConverter.js';
import { runAgentLoop } from '../services/agentLoop.js';
import {
  setupSSEHeaders,
  createSSEChunk,
  writeSSE,
  writeSSEDone,
  writeSSEError,
} from '../utils/streaming.js';
import { ChatCompletionRequest } from '../types/openai.js';

const router = Router();

// Test SSE endpoint
router.get('/test-sse', (_req: Request, res: Response) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');

  res.write(': SSE test started\n\n');

  let count = 0;
  const interval = setInterval(() => {
    count++;
    res.write(`data: Message ${count}\n\n`);

    if (count >= 5) {
      res.write('data: [DONE]\n\n');
      res.end();
      clearInterval(interval);
    }
  }, 1000);

  _req.on('close', () => {
    clearInterval(interval);
  });
});

// Request validation schema
// NOTE: System messages are NOT accepted - the agent uses internal system prompts
const chatCompletionSchema = z.object({
  model: z.string(),
  messages: z.array(
    z.object({
      role: z.enum(['user', 'assistant']),
      content: z.string(),
      name: z.string().optional(),
    })
  ),
  stream: z.boolean().optional().default(true),
  temperature: z.number().min(0).max(2).optional(),
  max_tokens: z.number().positive().optional(),
  top_p: z.number().min(0).max(1).optional(),
});

/**
 * POST /v1/chat/completions
 * OpenAI-compatible chat completions endpoint with agent loop
 */
router.post('/completions', async (req: Request, res: Response) => {
  try {
    // Remove CSP headers that might interfere with SSE
    res.removeHeader('Content-Security-Policy');
    res.removeHeader('X-Content-Security-Policy');

    // Validate request
    const body = chatCompletionSchema.parse(req.body) as ChatCompletionRequest;

    logger.info('Chat completion request received', {
      model: body.model,
      messageCount: body.messages.length,
      stream: body.stream,
    });

    // Extract user prompt
    const userPrompt = extractUserPrompt(body.messages);

    // Currently only support streaming
    if (!body.stream) {
      res.status(400).json({
        error: {
          message: 'Non-streaming mode is not yet supported. Please set stream: true',
          type: 'invalid_request_error',
          code: 'streaming_required',
        },
      });
      return;
    }

    // Setup SSE streaming
    setupSSEHeaders(res);

    // Run agent loop and stream results
    try {
      let stepCount = 0;

      logger.info('Starting to consume agent loop generator');
      const generator = runAgentLoop(userPrompt);

      const processNextStep = async (): Promise<void> => {
        const { value: step, done } = await generator.next();

        if (done) {
          return;
        }

        stepCount++;
        logger.info(`Received step ${stepCount} of type: ${step.type}`);

        switch (step.type) {
          case 'status': {
            // Send status update (optional - can be removed if you don't want any status)
            const statusMessage = `\n[${step.status}]\n`;
            const chunk = createSSEChunk(statusMessage);
            writeSSE(res, chunk);
            break;
          }

          case 'output': {
            // This case is no longer used in the new architecture
            // but keeping it for backwards compatibility
            const chunk = createSSEChunk(step.content);
            writeSSE(res, chunk);
            break;
          }

          case 'complete': {
            // Stream the final response to the user
            // Include role in first message
            const chunk = createSSEChunk(step.finalOutput, 'stop', stepCount === 1 ? 'assistant' : undefined);
            writeSSE(res, chunk);
            break;
          }

          case 'error': {
            // Send error
            writeSSEError(res, step.error);
            break;
          }
        }

        // Process next step
        return processNextStep();
      };

      await processNextStep();

      // Send done marker
      writeSSEDone(res);
      res.end();
    } catch (error) {
      logger.error('Error during agent loop:', error);
      writeSSEError(
        res,
        error instanceof Error ? error.message : 'Unknown error occurred'
      );
      writeSSEDone(res);
      res.end();
    }
  } catch (error) {
    logger.error('Error in chat completion handler:', error);

    // If headers already sent (streaming started), can't send JSON error
    if (res.headersSent) {
      if (!res.writableEnded) {
        writeSSEError(
          res,
          error instanceof Error ? error.message : 'Unknown error occurred'
        );
        writeSSEDone(res);
        res.end();
      }
      return;
    }

    // Send JSON error response
    if (error instanceof z.ZodError) {
      res.status(400).json({
        error: {
          message: 'Invalid request format',
          type: 'invalid_request_error',
          code: 'validation_error',
          param: error.errors[0]?.path.join('.'),
        },
      });
      return;
    }

    res.status(500).json({
      error: {
        message: error instanceof Error ? error.message : 'Unknown error occurred',
        type: 'internal_server_error',
        code: 'internal_error',
      },
    });
  }
});

export default router;
