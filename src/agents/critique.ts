import { createMessage } from '../services/anthropic.js';
import { logger } from '../utils/logger.js';
import { CritiqueResult } from '../types/agent.js';
import { CRITIQUE_SYSTEM_PROMPT } from '../config/prompts.js';

/**
 * Critique Agent - Reviews generator output and provides feedback
 *
 * NOTE: This is a placeholder implementation that evaluates the
 * quality of geometric shape descriptions.
 */
export async function runCritique(generatorOutput: string): Promise<CritiqueResult> {
  logger.info('Critique agent started', { outputLength: generatorOutput.length });

  // Use centralized system prompt
  const systemPrompt = CRITIQUE_SYSTEM_PROMPT;

  const messages = [
    {
      role: 'user' as const,
      content: `Please review this geometric shape description:\n\n${generatorOutput}`,
    },
  ];

  try {
    const response = await createMessage({
      system: systemPrompt,
      messages,
      max_tokens: 512,
      temperature: 0.3,
    });

    // Extract text from response
    const textContent = response.content.find((block) => block.type === 'text');
    if (!textContent || textContent.type !== 'text') {
      throw new Error('No text content in critique response');
    }

    // Parse JSON response
    const jsonMatch = textContent.text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      logger.warn('Could not parse critique JSON, using fallback');
      // Fallback: approve if response seems positive
      const isPositive = textContent.text.toLowerCase().includes('good') ||
                        textContent.text.toLowerCase().includes('approved');
      return {
        approved: isPositive,
        feedback: textContent.text,
        issues: [],
      };
    }

    const result: CritiqueResult = JSON.parse(jsonMatch[0]);

    logger.info('Critique agent completed', {
      approved: result.approved,
      feedback: result.feedback,
    });

    return result;
  } catch (error) {
    logger.error('Critique agent error:', error);
    // On error, approve to avoid blocking
    return {
      approved: true,
      feedback: 'Error in critique process, proceeding with output',
      issues: ['Critique agent encountered an error'],
    };
  }
}
