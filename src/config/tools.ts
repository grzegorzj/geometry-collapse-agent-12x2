/**
 * Tool Definitions for the Agent System
 *
 * These tools are available to the agent during its internal reasoning loop.
 */

/**
 * The deliver_final_response tool allows the agent to deliver
 * its final response to the user.
 *
 * The agent should only call this tool when it has crafted a response
 * that meets quality standards (potentially after multiple iterations
 * with critique feedback).
 */
export const DELIVER_FINAL_RESPONSE_TOOL = {
  name: 'deliver_final_response',
  description: `Delivers your final response to the user.

Call this tool when you have created a geometric shape description that:
1. Accurately addresses the user's request
2. Is detailed and complete
3. Meets quality standards based on any critique feedback received

The response will be shown to the user as the final assistant message.`,
  input_schema: {
    type: 'object' as const,
    properties: {
      response: {
        type: 'string' as const,
        description: 'The final response to deliver to the user. This should be your complete, polished geometric shape description.',
      },
    },
    required: ['response'],
  },
};

/**
 * All available tools for the agent
 */
export const AGENT_TOOLS = [DELIVER_FINAL_RESPONSE_TOOL];
