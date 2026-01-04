import { config } from '../config/env.js';
import { logger } from '../utils/logger.js';
import { AgentStep } from '../types/agent.js';
import { runGenerator } from '../agents/generator.js';
import { runCritique } from '../agents/critique.js';

/**
 * Run the agent loop: Generator -> Critique -> Iterate until approved or max iterations
 */
export async function* runAgentLoop(userPrompt: string): AsyncGenerator<AgentStep> {
  let iteration = 0;
  let generatorOutput = '';
  let approved = false;
  let critiqueFeedback: string | undefined;

  logger.info('Starting agent loop', { userPrompt });

  while (!approved && iteration < config.MAX_AGENT_ITERATIONS) {
    iteration++;
    logger.info(`Agent loop iteration ${iteration}/${config.MAX_AGENT_ITERATIONS}`);

    try {
      // Step 1: Generator Agent
      yield {
        type: 'status',
        agent: 'generator',
        status: 'thinking...',
        iteration,
      };

      generatorOutput = '';
      for await (const chunk of runGenerator(userPrompt, critiqueFeedback)) {
        generatorOutput += chunk;
        yield {
          type: 'output',
          agent: 'generator',
          content: chunk,
          streaming: true,
        };
      }

      logger.info('Generator completed', { outputLength: generatorOutput.length });

      // Step 2: Critique Agent
      yield {
        type: 'status',
        agent: 'critique',
        status: 'reviewing...',
        iteration,
      };

      const critiqueResult = await runCritique(generatorOutput);

      const critiqueMessage = critiqueResult.approved
        ? `✓ Approved! ${critiqueResult.feedback}`
        : `✗ Needs improvement: ${critiqueResult.feedback}`;

      yield {
        type: 'output',
        agent: 'critique',
        content: critiqueMessage,
      };

      logger.info('Critique completed', {
        approved: critiqueResult.approved,
        feedback: critiqueResult.feedback,
      });

      approved = critiqueResult.approved;
      critiqueFeedback = critiqueResult.feedback;

      // If not approved and not at max iterations, continue loop
      if (!approved && iteration < config.MAX_AGENT_ITERATIONS) {
        yield {
          type: 'status',
          agent: 'generator',
          status: 'refining based on feedback...',
          iteration: iteration + 1,
        };
      }
    } catch (error) {
      logger.error('Error in agent loop', { error, iteration });
      yield {
        type: 'error',
        error: error instanceof Error ? error.message : 'Unknown error occurred',
      };
      break;
    }
  }

  // Final output
  yield {
    type: 'complete',
    finalOutput: generatorOutput,
    iterations: iteration,
    approved,
  };

  logger.info('Agent loop completed', {
    iterations: iteration,
    approved,
    outputLength: generatorOutput.length,
  });
}
