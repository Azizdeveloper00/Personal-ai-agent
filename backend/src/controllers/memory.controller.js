import {
  createMemory,
  deleteMemory,
  listMemories,
  updateMemory,
} from '../services/memory.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

export async function getMemories(request, response) {
  return sendSuccess(response, { memories: await listMemories(request.query) });
}

export async function postMemory(request, response) {
  return sendSuccess(response, { memory: await createMemory(request.body) }, 201);
}

export async function patchMemory(request, response) {
  return sendSuccess(response, {
    memory: await updateMemory(request.params.id, request.body),
  });
}

export async function removeMemory(request, response) {
  return sendSuccess(response, {
    memory: await deleteMemory(request.params.id),
  });
}
