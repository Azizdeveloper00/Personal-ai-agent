import AppError from '../utils/AppError.js';
import { calculatorTool } from './calculator.tool.js';
import { datetimeTool } from './datetime.tool.js';
import {
  createNoteTool,
  deleteNoteTool,
  searchNotesTool,
  updateNoteTool,
} from './notes.tools.js';
import {
  createTaskTool,
  deleteTaskTool,
  listTasksTool,
  updateTaskTool,
} from './tasks.tools.js';
import {
  deleteMemoryTool,
  saveMemoryTool,
  searchMemoriesTool,
} from './memory.tools.js';
import { webSearchTool } from './webSearch.tool.js';

const toolDefinitions = [
  calculatorTool,
  datetimeTool,
  createTaskTool,
  listTasksTool,
  updateTaskTool,
  deleteTaskTool,
  createNoteTool,
  searchNotesTool,
  updateNoteTool,
  deleteNoteTool,
  saveMemoryTool,
  searchMemoriesTool,
  deleteMemoryTool,
  webSearchTool,
];

const automaticToolNames = new Set([
  'calculator',
  'get_current_datetime',
  'list_tasks',
  'search_notes',
  'search_memories',
  'web_search',
]);
const approvalRequiredToolNames = new Set([
  'create_task',
  'update_task',
  'delete_task',
  'create_note',
  'update_note',
  'delete_note',
  'save_memory',
  'delete_memory',
]);

export const toolRegistry = toolDefinitions.map((tool) => {
  const name = tool.declaration.name;
  const isAutomatic = automaticToolNames.has(name);
  const requiresApproval = approvalRequiredToolNames.has(name);
  if (isAutomatic === requiresApproval) {
    throw new Error(`Tool "${name}" must have exactly one execution policy.`);
  }
  if (requiresApproval && (typeof tool.validate !== 'function' || typeof tool.explain !== 'function')) {
    throw new Error(`Approval-required tool "${name}" must validate and explain its action.`);
  }
  return { ...tool, approvalRequired: requiresApproval };
});

const toolsByName = new Map(toolRegistry.map((tool) => [tool.declaration.name, tool]));

export const functionDeclarations = toolRegistry.map((tool) => tool.declaration);

export function getToolDefinition(name) {
  return toolsByName.get(name);
}

export function validateToolArgumentsFor(name, args) {
  const tool = toolsByName.get(name);
  if (!tool) {
    throw new AppError({
      statusCode: 400,
      code: 'UNKNOWN_TOOL',
      message: `The requested tool "${name}" is not available.`,
    });
  }
  if (typeof tool.validate !== 'function') {
    throw new AppError({
      statusCode: 400,
      code: 'INVALID_TOOL_ARGUMENTS',
      message: `Arguments for ${name} cannot be validated.`,
    });
  }
  return tool.validate(args);
}

export async function explainToolAction(name, args) {
  const tool = getToolDefinition(name);
  if (!tool?.approvalRequired) {
    throw new AppError({
      statusCode: 400,
      code: 'APPROVAL_NOT_REQUIRED',
      message: `Tool "${name}" does not require approval.`,
    });
  }
  return tool.explain(args);
}

export async function executeTool(name, args) {
  const tool = toolsByName.get(name);
  if (!tool) {
    throw new AppError({
      statusCode: 400,
      code: 'UNKNOWN_TOOL',
      message: `The requested tool "${name}" is not available.`,
    });
  }

  if (typeof tool.validate === 'function') tool.validate(args);
  const output = await tool.execute(args);
  const status = output?.configured === false ? 'failed' : 'succeeded';
  return {
    output,
    status,
    resultSummary: tool.summarize(output),
  };
}
