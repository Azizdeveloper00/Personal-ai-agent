import { objectSchema, optionalString, requiredString } from '../middleware/validate.js';
import AppError from '../utils/AppError.js';
import {
  createTask,
  createTaskSchema,
  deleteTask,
  getTask,
  listTasks,
  taskListQuerySchema,
  updateTask,
} from '../services/tasks.service.js';
import { optionalBoolean, optionalDateString, optionalEnum, optionalNonEmptyString } from '../utils/validation.js';
import { validateToolArguments } from './validation.js';

const taskUpdateToolSchema = objectSchema({
  id: requiredString({ maxLength: 100 }),
  title: optionalNonEmptyString({ maxLength: 200 }),
  description: optionalString({ maxLength: 4000 }),
  priority: optionalEnum(['low', 'medium', 'high']),
  dueDate: optionalDateString(),
  completed: optionalBoolean(),
});
const taskIdToolSchema = objectSchema({ id: requiredString({ maxLength: 100 }) });

function validateCreateTask(args) {
  return validateToolArguments(
    'create_task',
    args,
    ['title', 'description', 'priority', 'dueDate'],
    createTaskSchema,
  );
}

function validateTaskUpdate(args) {
  validateToolArguments(
    'update_task',
    args,
    ['id', 'title', 'description', 'priority', 'dueDate', 'completed'],
    taskUpdateToolSchema,
  );
  if (!Object.keys(args).some((key) => key !== 'id')) {
    throw new AppError({
      statusCode: 400,
      code: 'INVALID_TOOL_ARGUMENTS',
      message: 'Arguments for update_task must include at least one field to update.',
    });
  }
  return args;
}

function validateTaskId(args, toolName) {
  return validateToolArguments(toolName, args, ['id'], taskIdToolSchema);
}

function summarizeChanges(changes) {
  return Object.entries(changes)
    .map(([key, value]) => `${key}: ${JSON.stringify(value).slice(0, 100)}`)
    .join(', ');
}

export const createTaskTool = {
  declaration: {
    name: 'create_task',
    description: 'Create a task in the user task list.',
    parametersJsonSchema: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        description: { type: 'string' },
        priority: { type: 'string', enum: ['low', 'medium', 'high'] },
        dueDate: { type: 'string', description: 'Optional date in ISO 8601 format.' },
      },
      required: ['title'],
      additionalProperties: false,
    },
  },
  validate: validateCreateTask,
  async explain(args) {
    const priority = args.priority ?? 'medium';
    const dueDate = args.dueDate ? `, due ${args.dueDate}` : '';
    return `Create the ${priority}-priority task "${args.title.trim()}"${dueDate}.`;
  },
  execute(args) {
    validateCreateTask(args);
    return createTask(args);
  },
  summarize(task) {
    return `Created task "${task.title}".`;
  },
};

export const listTasksTool = {
  declaration: {
    name: 'list_tasks',
    description: 'List the user tasks, optionally filtered by pending or completed status.',
    parametersJsonSchema: {
      type: 'object',
      properties: {
        status: { type: 'string', enum: ['pending', 'completed'] },
      },
      additionalProperties: false,
    },
  },
  validate(args) {
    return validateToolArguments('list_tasks', args, ['status'], taskListQuerySchema);
  },
  async execute(args) {
    validateToolArguments('list_tasks', args, ['status'], taskListQuerySchema);
    return { tasks: await listTasks(args) };
  },
  summarize(result) {
    return `Listed ${result.tasks.length} task${result.tasks.length === 1 ? '' : 's'}.`;
  },
};

export const updateTaskTool = {
  declaration: {
    name: 'update_task',
    description: 'Update a task by ID, including its completion status.',
    parametersJsonSchema: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        title: { type: 'string' },
        description: { type: 'string' },
        priority: { type: 'string', enum: ['low', 'medium', 'high'] },
        dueDate: { type: 'string', description: 'ISO 8601 date, or null to clear.' },
        completed: { type: 'boolean' },
      },
      required: ['id'],
      additionalProperties: false,
    },
  },
  validate: validateTaskUpdate,
  async explain(args) {
    const task = await getTask(args.id);
    const { id, ...changes } = args;
    return `Update task "${task.title}": ${summarizeChanges(changes)}.`;
  },
  async execute(args) {
    validateTaskUpdate(args);
    const { id, ...changes } = args;
    return updateTask(id, changes);
  },
  summarize(task) {
    return `Updated task "${task.title}".`;
  },
};

export const deleteTaskTool = {
  declaration: {
    name: 'delete_task',
    description: 'Delete a task by ID.',
    parametersJsonSchema: {
      type: 'object',
      properties: { id: { type: 'string' } },
      required: ['id'],
      additionalProperties: false,
    },
  },
  validate(args) {
    return validateTaskId(args, 'delete_task');
  },
  async explain(args) {
    const task = await getTask(args.id);
    return `Delete the task "${task.title}".`;
  },
  async execute(args) {
    validateTaskId(args, 'delete_task');
    const task = await deleteTask(args.id);
    return { id: task.id, title: task.title, deleted: true };
  },
  summarize(result) {
    return `Deleted task "${result.title}".`;
  },
};
