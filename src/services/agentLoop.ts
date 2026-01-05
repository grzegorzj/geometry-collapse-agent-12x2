import Anthropic from '@anthropic-ai/sdk';
import { config } from '../config/env.js';
import { logger } from '../utils/logger.js';
import { AgentStep } from '../types/agent.js';
import { runCritique } from '../agents/critique.js';
import { buildAgentSystemMessages } from '../config/prompts.js';
import { AGENT_TOOLS } from '../config/tools.js';
import anthropic from './anthropic.js';

/**
 * Run the agent loop with internal conversation and tool use
 *
 * The agent maintains an internal conversation that includes:
 * - User's original message
 * - Agent's thinking/work (not shown to user)
 * - Critique feedback as system messages
 * - Tool calls to deliver final response
 *
 * Only the content passed to deliver_final_response is shown to the user.
 */
export async function* runAgentLoop(userPrompt: string): AsyncGenerator<AgentStep> {
  let iteration = 0;
  let finalResponse: string | null = null;
  const messages: Anthropic.MessageParam[] = [
    {
      role: 'user',
      content: userPrompt,
    },
  ];

  logger.info('Starting agent loop', { userPrompt });

  while (!finalResponse && iteration < config.MAX_AGENT_ITERATIONS) {
    iteration++;
    logger.info(`Agent loop iteration ${iteration}/${config.MAX_AGENT_ITERATIONS}`);

    try {
      logger.info('About to yield status message');
      yield {
        type: 'status',
        status: 'Agent is thinking...',
        iteration,
      };
      logger.info('Yielded status message, continuing to Anthropic API call');

      logger.info('Calling Anthropic API with tools', {
        messageCount: messages.length,
        toolCount: AGENT_TOOLS.length,
      });

      // Call Claude with tools enabled
      const response = await anthropic.messages.create({
        model: 'claude-sonnet-4-5-20250929',
        max_tokens: 4096,
        temperature: 0.7,
        system: buildAgentSystemMessages(),
        messages,
        tools: AGENT_TOOLS,
      }).catch((error) => {
        logger.error('Anthropic API call failed', {
          error: error instanceof Error ? error.message : String(error),
          stack: error instanceof Error ? error.stack : undefined,
        });
        throw error;
      });

      logger.info('Anthropic API call succeeded');

      logger.info('Agent response received', {
        stopReason: response.stop_reason,
        contentBlocks: response.content.length,
      });

      // Add assistant response to message history
      messages.push({
        role: 'assistant',
        content: response.content,
      });

      // Check if agent called deliver_final_response
      const toolUse = response.content.find(
        (block: any) => block.type === 'tool_use' && block.name === 'deliver_final_response'
      );

      if (toolUse) {
        // Agent has delivered final response
        const input = (toolUse as any).input as { response?: string };
        finalResponse = input.response || '';

        logger.info('Agent delivered final response', {
          responseLength: finalResponse.length,
        });

        yield {
          type: 'complete',
          finalOutput: finalResponse,
          iterations: iteration,
        };
        break;
      }

      // Extract agent's thinking (text content)
      const textBlocks = response.content.filter(
        (block): block is Anthropic.TextBlock => block.type === 'text'
      );
      const agentThinking = textBlocks.map((block) => block.text).join('\n');

      logger.info('Agent thinking', {
        thinkingLength: agentThinking.length,
      });

      // Run critique on agent's current work
      yield {
        type: 'status',
        status: 'Running critique...',
        iteration,
      };

      const critiqueResult = await runCritique(agentThinking);

      logger.info('Critique completed', {
        approved: critiqueResult.approved,
        feedback: critiqueResult.feedback,
      });

      if (critiqueResult.approved) {
        // Add a user message telling agent to deliver the response
        messages.push({
          role: 'user',
          content: [
            {
              type: 'text',
              text: 'The critique has approved your work. Please call deliver_final_response now with your geometric shape description.',
            },
          ],
        });
      } else {
        // Add critique feedback as a user message (simulating system guidance)
        messages.push({
          role: 'user',
          content: [
            {
              type: 'text',
              text: `Critique feedback:\n\n${critiqueResult.feedback}\n\n${
                critiqueResult.issues && critiqueResult.issues.length > 0
                  ? `Issues to address:\n${critiqueResult.issues.map((i) => `- ${i}`).join('\n')}\n\n`
                  : ''
              }Please refine your geometric shape description and call deliver_final_response when ready.`,
            },
          ],
        });
      }
    } catch (error) {
      logger.error('Error in agent loop', {
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
        iteration,
      });
      yield {
        type: 'error',
        error: error instanceof Error ? error.message : 'Unknown error occurred',
      };
      break;
    }
  }

  logger.info('Exited main loop', { finalResponse: !!finalResponse, iteration });

  // If we hit max iterations without a final response
  if (!finalResponse) {
    logger.warn('Max iterations reached without final response');
    yield {
      type: 'error',
      error: 'Agent did not deliver a final response within the iteration limit.',
    };
  }

  logger.info('Agent loop completed', {
    iterations: iteration,
    hasResponse: !!finalResponse,
  });
}
