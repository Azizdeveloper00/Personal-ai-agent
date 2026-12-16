import { randomUUID } from 'node:crypto';
import { objectSchema, optionalString, requiredString } from '../middleware/validate.js';
import Task from '../models/Task.model.js';
import AppError from '../utils/AppError.js';
import {
  assertValidInput,
  optionalBoolean,
  optionalDateString,
  optionalEnum,
  optionalNonEmptyString,
} from '../utils/validation.js';

const priorities = ['low', 'medium', 'high'];
const taskStatuses = ['pending', 'completed'];

export const taskIdSchema = objectSchema({
  id: requiredString({ maxLength: 100 }),
});

export const taskListQuerySchema = objectSchema({
  status: optionalEnum(taskStatuses),
});

export const createTaskSchema = objectSchema({
  title: requiredString({ maxLength: 200 }),
  description: optionalString({ maxLength: 4000 }),
  priority: optionalEnum(priorities),
  dueDate: optionalDateString(),
});

export const updateTaskSchema = objectSchema({
  title: optionalNonEmptyString({ maxLength: 200 }),
  description: optionalString({ maxLength: 4000 }),
  priority: optionalEnum(priorities),
  dueDate: optionalDateString(),
  completed: optionalBoolean(),
});

function taskNotFound() {
  return new AppError({
    statusCode: 404,
    code: 'TASK_NOT_FOUND',
    message: 'The requested task was not found.',
  });
}

export async function getTask(id) {
  assertValidInput(taskIdSchema, { id });
  const task = await Task.findById(id);
  if (!task) throw taskNotFound();
  return task.toJSON();
}

export async function listTasks({ status } = {}) {
  assertValidInput(taskListQuerySchema, { status });
  const filter = status === undefined
    ? {}
    : { completed: status === 'completed' };
  const tasks = await Task.find(filter).sort({ updatedAt: -1 });
  return tasks.map((task) => task.toJSON());
}

export async function createTask(input) {
  assertValidInput(createTaskSchema, input);
  const task = await Task.create({
    _id: randomUUID(),
    title: input.title.trim(),
    description: input.description?.trim() ?? '',
    priority: input.priority ?? 'medium',
    dueDate: input.dueDate ?? null,
    completed: false,
  });
  return task.toJSON();
}

export async function updateTask(id, changes) {
  assertValidInput(taskIdSchema, { id });
  assertValidInput(updateTaskSchema, changes);
  const fields = ['title', 'description', 'priority', 'dueDate', 'completed'];
  if (!fields.some((field) => Object.hasOwn(changes, field))) {
    throw new AppError({
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      message: 'At least one task field must be provided.',
    });
  }

  const updates = {};
  for (const field of fields) {
    if (!Object.hasOwn(changes, field)) continue;
    updates[field] = field === 'title' || field === 'description'
      ? changes[field]?.trim() ?? ''
      : field === 'dueDate'
        ? changes[field] ?? null
        : changes[field];
  }

  const task = await Task.findByIdAndUpdate(
    id,
    { $set: updates },
    { returnDocument: 'after', runValidators: true },
  );
  if (!task) throw taskNotFound();
  return task.toJSON();
}

export async function deleteTask(id) {
  assertValidInput(taskIdSchema, { id });
  const task = await Task.findByIdAndDelete(id);
  if (!task) throw taskNotFound();
  return task.toJSON();
}
