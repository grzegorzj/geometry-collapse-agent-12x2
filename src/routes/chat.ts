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
  formatAgentStatus,
} from '../utils/streaming.js';
import { ChatCompletionRequest } from '../types/openai.js';

const router = Router();

// Request validation schema
const chatCompletionSchema = z.object({
  model: z.string(),
  messages: z.array(
    z.object({
      role: z.enum(['system', 'user', 'assistant']),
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

    // Send initial chunk with role
    const initialChunk = createSSEChunk('', null, 'assistant');
    writeSSE(res, initialChunk);

    // Handle client disconnect
    let clientDisconnected = false;
    req.on('close', () => {
      clientDisconnected = true;
      logger.info('Client disconnected');
    });

    // Run agent loop and stream results
    try {
      for await (const step of runAgentLoop(userPrompt)) {
        // Check if client disconnected
        if (clientDisconnected) {
          break;
        }

        switch (step.type) {
          case 'status': {
            // Send agent status as a message
            const statusMessage = formatAgentStatus(
              step.agent,
              step.status,
              step.iteration
            );
            const chunk = createSSEChunk(statusMessage);
            writeSSE(res, chunk);
            break;
          }

          case 'output': {
            // Stream agent output
            const chunk = createSSEChunk(step.content);
            writeSSE(res, chunk);
            break;
          }

          case 'complete': {
            // Send completion message
            const completionMessage = step.approved
              ? '\n\n✓ Generation complete and approved!'
              : '\n\n⚠ Maximum iterations reached.';
            const chunk = createSSEChunk(completionMessage, 'stop');
            writeSSE(res, chunk);
            break;
          }

          case 'error': {
            // Send error
            writeSSEError(res, step.error);
            break;
          }
        }
      }

      // Send done marker
      writeSSEDone(res);
      res.end();
    } catch (error) {
      logger.error('Error during agent loop:', error);
      if (!clientDisconnected) {
        writeSSEError(
          res,
          error instanceof Error ? error.message : 'Unknown error occurred'
        );
        writeSSEDone(res);
        res.end();
      }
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
