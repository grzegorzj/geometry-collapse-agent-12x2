// Agent loop types

export type AgentStep =
  | AgentStatusStep
  | AgentOutputStep
  | AgentCompleteStep
  | AgentErrorStep;

export interface AgentStatusStep {
  type: 'status';
  agent: 'generator' | 'critique';
  status: string;
  iteration?: number;
}

export interface AgentOutputStep {
  type: 'output';
  agent: 'generator' | 'critique';
  content: string;
  streaming?: boolean;
}

export interface AgentCompleteStep {
  type: 'complete';
  finalOutput: string;
  iterations: number;
  approved: boolean;
}

export interface AgentErrorStep {
  type: 'error';
  error: string;
  agent?: string;
}

export interface CritiqueResult {
  approved: boolean;
  feedback: string;
  issues?: string[];
}

export interface AgentLoopContext {
  userPrompt: string;
  iteration: number;
  maxIterations: number;
  generatorOutput?: string;
  critiqueFeedback?: string;
}
