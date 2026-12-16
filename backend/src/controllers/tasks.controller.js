import {
  createTask,
  deleteTask,
  listTasks,
  updateTask,
} from '../services/tasks.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

export async function getTasks(request, response) {
  return sendSuccess(response, { tasks: await listTasks(request.query) });
}

export async function postTask(request, response) {
  return sendSuccess(response, { task: await createTask(request.body) }, 201);
}

export async function patchTask(request, response) {
  return sendSuccess(response, {
    task: await updateTask(request.params.id, request.body),
  });
}

export async function removeTask(request, response) {
  return sendSuccess(response, {
    task: await deleteTask(request.params.id),
  });
}
