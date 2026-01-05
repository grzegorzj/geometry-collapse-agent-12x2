// Agent loop types

export type AgentStep =
  | AgentStatusStep
  | AgentOutputStep
  | AgentCompleteStep
  | AgentErrorStep;

export interface AgentStatusStep {
  type: 'status';
  status: string;
  iteration?: number;
}

export interface AgentOutputStep {
  type: 'output';
  content: string;
  streaming?: boolean;
}

export interface AgentCompleteStep {
  type: 'complete';
  finalOutput: string;
  iterations: number;
}

export interface AgentErrorStep {
  type: 'error';
  error: string;
}

export interface CritiqueResult {
  approved: boolean;
  feedback: string;
  issues?: string[];
}

// Internal message format for agent conversation
export interface InternalMessage {
  role: 'user' | 'assistant';
  content: string | ToolUseContent[];
}

export interface ToolUseContent {
  type: 'tool_use';
  id: string;
  name: string;
  input: Record<string, unknown>;
}

export interface TextContent {
  type: 'text';
  text: string;
}

// Tool definition for delivering final response
export interface DeliverResponseTool {
  name: 'deliver_final_response';
  description: string;
  input_schema: {
    type: 'object';
    properties: Record<string, unknown>;
    required: string[];
  };
}
