import { randomUUID } from 'node:crypto';
import Approval from '../models/Approval.model.js';
import Conversation from '../models/Conversation.model.js';
import AppError from '../utils/AppError.js';
import { objectSchema, requiredString } from '../middleware/validate.js';
import { assertValidInput, optionalBoolean } from '../utils/validation.js';
import { retrieveRelevantMemories } from './memory.service.js';
import { generateChatReply } from './gemini.service.js';

export const conversationIdSchema = objectSchema({
  id: requiredString({ maxLength: 100 }),
});

export const updateConversationSchema = objectSchema({
  title: (value) => {
    if (value === undefined) return null;
    if (typeof value !== 'string' || value.trim().length === 0) {
      return 'must be a non-empty string';
    }
    if (value.trim().length > 120) {
      return 'must be no longer than 120 characters';
    }
    return null;
  },
  pinned: optionalBoolean(),
});

async function hydrateMessages(messages) {
  const approvalIds = [...new Set(messages.flatMap((message) => [
    ...(message.pendingApprovals ?? []).map((approval) => approval.id),
    ...(message.toolCalls ?? [])
      .map((toolCall) => toolCall.approvalId)
      .filter(Boolean),
  ]))];
  if (approvalIds.length === 0) return messages;

  const approvals = await Approval.find({ _id: { $in: approvalIds } });
  const approvalsById = new Map(
    approvals.map((approval) => [approval.id, approval.toJSON()]),
  );
  return messages.map((message) => ({
    ...message,
    ...(message.pendingApprovals
      ? {
        pendingApprovals: message.pendingApprovals.map((approval) => (
          approvalsById.get(approval.id) ?? approval
        )),
      }
      : {}),
    ...(message.toolCalls
      ? {
        toolCalls: message.toolCalls.map((toolCall) => {
          const approval = approvalsById.get(toolCall.approvalId);
          if (!approval) return toolCall;
          return {
            ...toolCall,
            status: approval.status === 'approved' ? 'succeeded' : approval.status,
            resultSummary: approval.resultSummary ?? toolCall.resultSummary,
          };
        }),
      }
      : {}),
  }));
}

export async function listConversations() {
  const conversations = await Conversation.find()
    .select('title pinned updatedAt')
    .sort({ pinned: -1, updatedAt: -1 });
  return conversations.map(({ id, title, pinned, updatedAt }) => ({
    id: String(id),
    title,
    pinned: Boolean(pinned),
    updatedAt: updatedAt.toISOString(),
  }));
}

export async function updateConversation(id, changes) {
  assertValidInput(conversationIdSchema, { id });
  assertValidInput(updateConversationSchema, changes);
  if (Object.keys(changes).length === 0) {
    throw new AppError({
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      message: 'At least one conversation field must be provided.',
    });
  }

  const updates = {};
  if (Object.hasOwn(changes, 'title')) updates.title = changes.title.trim();
  if (Object.hasOwn(changes, 'pinned')) updates.pinned = changes.pinned;

  const conversation = await Conversation.findByIdAndUpdate(
    id,
    { $set: updates },
    { returnDocument: 'after', runValidators: true, timestamps: false },
  );
  if (!conversation) {
    throw new AppError({
      statusCode: 404,
      code: 'CONVERSATION_NOT_FOUND',
      message: 'The requested conversation was not found.',
    });
  }
  return conversation.toJSON();
}

export async function deleteConversation(id) {
  assertValidInput(conversationIdSchema, { id });
  const conversation = await Conversation.findByIdAndDelete(id);
  if (!conversation) {
    throw new AppError({
      statusCode: 404,
      code: 'CONVERSATION_NOT_FOUND',
      message: 'The requested conversation was not found.',
    });
  }
  return conversation.toJSON();
}

export async function getConversation(id) {
  const conversation = await Conversation.findById(id);
  if (!conversation) {
    throw new AppError({
      statusCode: 404,
      code: 'CONVERSATION_NOT_FOUND',
      message: 'The requested conversation was not found.',
    });
  }

  const serialized = conversation.toJSON();
  serialized.pinned = Boolean(serialized.pinned);
  serialized.messages = await hydrateMessages(serialized.messages);
  return serialized;
}

export async function sendChatMessage({ conversationId, message }) {
  const normalizedMessage = message.trim();
  const currentConversation = conversationId
    ? await Conversation.findById(conversationId)
    : undefined;

  if (conversationId && !currentConversation) {
    throw new AppError({
      statusCode: 404,
      code: 'CONVERSATION_NOT_FOUND',
      message: 'The requested conversation was not found.',
    });
  }

  const userMessage = {
    id: randomUUID(),
    role: 'user',
    content: normalizedMessage,
    createdAt: new Date(),
  };
  const resolvedConversationId = currentConversation?.id ?? randomUUID();
  const history = [
    ...(currentConversation?.toJSON().messages ?? []),
    userMessage,
  ];
  const memories = await retrieveRelevantMemories(normalizedMessage);
  const {
    text: reply,
    toolCalls,
    pendingApprovals,
  } = await generateChatReply({
    messages: history,
    memories,
    conversationId: resolvedConversationId,
  });
  const assistantMessage = {
    id: randomUUID(),
    role: 'assistant',
    content: reply,
    createdAt: new Date(),
    toolCalls,
    pendingApprovals,
  };
  const title = currentConversation?.title ?? normalizedMessage.slice(0, 60);
  const conversation = currentConversation
    ? await Conversation.findByIdAndUpdate(
      resolvedConversationId,
      { $push: { messages: { $each: [userMessage, assistantMessage] } } },
      { returnDocument: 'after', runValidators: true },
    )
    : await Conversation.create({
      _id: resolvedConversationId,
      title,
      messages: [...history, assistantMessage],
    });

  if (!conversation) {
    throw new AppError({
      statusCode: 404,
      code: 'CONVERSATION_NOT_FOUND',
      message: 'The requested conversation was not found.',
    });
  }

  const serialized = conversation.toJSON();
  serialized.pinned = Boolean(serialized.pinned);
  serialized.messages = await hydrateMessages(serialized.messages);
  const responseUserMessage = serialized.messages.at(-2);
  const responseAssistantMessage = serialized.messages.at(-1);
  return {
    conversation: serialized,
    userMessage: responseUserMessage,
    assistantMessage: responseAssistantMessage,
    pendingApprovals: responseAssistantMessage.pendingApprovals ?? [],
  };
}
