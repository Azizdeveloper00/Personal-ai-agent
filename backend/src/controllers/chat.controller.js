import {
  getConversation as getConversationById,
  listConversations,
  updateConversation as updateConversationById,
  deleteConversation as deleteConversationById,
  sendChatMessage,
} from '../services/chat.service.js';
import { createNotImplementedService } from '../services/notImplemented.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

export const notImplemented = createNotImplementedService('Chat');

export async function getConversations(_request, response) {
  return sendSuccess(response, { conversations: await listConversations() });
}

export async function getConversation(request, response) {
  return sendSuccess(response, { conversation: await getConversationById(request.params.id) });
}

export async function patchConversation(request, response) {
  return sendSuccess(response, {
    conversation: await updateConversationById(request.params.id, request.body),
  });
}

export async function removeConversation(request, response) {
  return sendSuccess(response, {
    conversation: await deleteConversationById(request.params.id),
  });
}

export async function postChatMessage(request, response) {
  return sendSuccess(response, await sendChatMessage(request.body));
}
