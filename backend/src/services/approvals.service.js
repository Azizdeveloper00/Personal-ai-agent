import { randomUUID } from 'node:crypto';
import { objectSchema, requiredString } from '../middleware/validate.js';
import Approval from '../models/Approval.model.js';
import {
  recordToolActivity,
  resolveApprovalActivity,
} from './activity.service.js';
import {
  executeTool,
  explainToolAction,
  getToolDefinition,
  validateToolArgumentsFor,
} from '../tools/index.js';
import AppError from '../utils/AppError.js';
import { assertValidInput, optionalEnum } from '../utils/validation.js';

const approvalStatuses = ['pending', 'approved', 'rejected', 'failed'];
export const approvalQuerySchema = objectSchema({
  status: optionalEnum(approvalStatuses),
});
const conversationIdSchema = objectSchema({
  id: requiredString({ maxLength: 100 }),
});
export const approvalIdSchema = objectSchema({
  id: requiredString({ maxLength: 100 }),
});

function copyApproval(approval) {
  const result = approval.toJSON();
  delete result.resolutionToken;
  return result;
}

function approvalNotFound() {
  return new AppError({
    statusCode: 404,
    code: 'APPROVAL_NOT_FOUND',
    message: 'The requested approval was not found.',
  });
}

async function assertApprovalExists(id) {
  if (!await Approval.exists({ _id: id })) throw approvalNotFound();
}

async function claimPendingApproval(id) {
  const resolutionToken = randomUUID();
  const approval = await Approval.findOneAndUpdate(
    { _id: id, status: 'pending', resolutionToken: null },
    { $set: { resolutionToken } },
    { returnDocument: 'after', runValidators: true },
  );
  if (approval) return { approval, resolutionToken };

  await assertApprovalExists(id);
  throw new AppError({
    statusCode: 409,
    code: 'APPROVAL_ALREADY_RESOLVED',
    message: 'This approval has already been resolved or is being processed.',
  });
}

function errorResult(error) {
  return {
    error: {
      code: error?.code ?? 'TOOL_EXECUTION_FAILED',
      message: error?.isOperational
        ? error.message
        : 'The approved action could not be completed.',
    },
  };
}

export async function createApproval({ conversationId, toolName, arguments: args }) {
  assertValidInput(conversationIdSchema, { id: conversationId });
  const tool = getToolDefinition(toolName);
  if (!tool?.approvalRequired) {
    throw new AppError({
      statusCode: 400,
      code: 'APPROVAL_NOT_REQUIRED',
      message: `Tool "${toolName}" does not require approval.`,
    });
  }

  const validatedArguments = structuredClone(validateToolArgumentsFor(toolName, args));
  const explanation = (await explainToolAction(toolName, validatedArguments)).slice(0, 500);
  const id = randomUUID();
  const activityId = randomUUID();
  let approval;

  try {
    approval = await Approval.create({
      _id: id,
      conversationId,
      toolName,
      arguments: validatedArguments,
      explanation,
      status: 'pending',
      resultSummary: null,
      activityId,
      resolvedAt: null,
    });
    await recordToolActivity({
      id: activityId,
      toolName,
      arguments: validatedArguments,
      status: 'pending_approval',
      resultSummary: explanation,
      approvalId: id,
    });
  } catch (error) {
    if (approval) await Approval.deleteOne({ _id: id });
    throw error;
  }

  return copyApproval(approval);
}

export async function getApprovalById(id) {
  const approval = await Approval.findById(id);
  return approval ? copyApproval(approval) : undefined;
}

export async function listApprovals({ status } = {}) {
  assertValidInput(approvalQuerySchema, { status });
  const filter = status === undefined ? {} : { status };
  const approvals = await Approval.find(filter).sort({ createdAt: -1 });
  return approvals.map(copyApproval);
}

export async function approveApproval(id) {
  const { approval, resolutionToken } = await claimPendingApproval(id);
  let execution;

  try {
    execution = await executeTool(
      approval.toolName,
      structuredClone(approval.arguments),
    );
  } catch (error) {
    const result = errorResult(error);
    const resolvedApproval = await Approval.findOneAndUpdate(
      { _id: id, status: 'pending', resolutionToken },
      {
        $set: {
          status: 'failed',
          resultSummary: result.error.message,
          resolvedAt: new Date(),
        },
        $unset: { resolutionToken: 1 },
      },
      { returnDocument: 'after', runValidators: true },
    );
    if (!resolvedApproval) {
      throw new AppError({
        statusCode: 500,
        code: 'APPROVAL_RESOLUTION_FAILED',
        message: 'The failed action could not be recorded.',
      });
    }
    await resolveApprovalActivity(id, {
      status: 'failed',
      resultSummary: resolvedApproval.resultSummary,
    });
    return { approval: copyApproval(resolvedApproval), result };
  }

  const status = execution.status === 'succeeded' ? 'approved' : 'failed';
  const resolvedApproval = await Approval.findOneAndUpdate(
    { _id: id, status: 'pending', resolutionToken },
    {
      $set: {
        status,
        resultSummary: execution.resultSummary,
        resolvedAt: new Date(),
      },
      $unset: { resolutionToken: 1 },
    },
    { returnDocument: 'after', runValidators: true },
  );
  if (!resolvedApproval) {
    throw new AppError({
      statusCode: 500,
      code: 'APPROVAL_RESOLUTION_FAILED',
      message: 'The completed action could not be recorded.',
    });
  }
  await resolveApprovalActivity(id, {
    status: status === 'approved' ? 'succeeded' : 'failed',
    resultSummary: execution.resultSummary,
  });
  return { approval: copyApproval(resolvedApproval), result: execution.output };
}

export async function rejectApproval(id) {
  const resultSummary = 'The user rejected this action. It was not executed.';
  const approval = await Approval.findOneAndUpdate(
    { _id: id, status: 'pending', resolutionToken: null },
    {
      $set: {
        status: 'rejected',
        resultSummary,
        resolvedAt: new Date(),
      },
    },
    { returnDocument: 'after', runValidators: true },
  );
  if (!approval) {
    await assertApprovalExists(id);
    throw new AppError({
      statusCode: 409,
      code: 'APPROVAL_ALREADY_RESOLVED',
      message: 'This approval has already been resolved or is being processed.',
    });
  }

  await resolveApprovalActivity(id, {
    status: 'rejected',
    resultSummary,
  });
  return { approval: copyApproval(approval) };
}
