import { randomUUID } from 'node:crypto';
import { objectSchema } from '../middleware/validate.js';
import Activity from '../models/Activity.model.js';
import AppError from '../utils/AppError.js';
import { assertValidInput, optionalEnum } from '../utils/validation.js';

const activityStatuses = ['pending_approval', 'succeeded', 'failed', 'rejected'];
const sensitiveArgumentKey = /(api.?key|token|secret|password|credential)/i;

export const activityQuerySchema = objectSchema({
  status: optionalEnum(activityStatuses),
});

function sanitizeValue(value, depth = 0) {
  if (typeof value === 'string') return value.slice(0, 240);
  if (typeof value === 'number' || typeof value === 'boolean' || value === null) return value;
  if (depth >= 3) return '[truncated]';
  if (Array.isArray(value)) {
    return value.slice(0, 20).map((item) => sanitizeValue(item, depth + 1));
  }
  if (typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([key]) => !sensitiveArgumentKey.test(key))
        .slice(0, 30)
        .map(([key, item]) => [key, sanitizeValue(item, depth + 1)]),
    );
  }

  return null;
}

export function sanitizeToolArguments(args) {
  if (args === null || typeof args !== 'object' || Array.isArray(args)) return {};
  return sanitizeValue(args);
}

export async function recordToolActivity({
  id,
  toolName,
  arguments: args,
  status,
  resultSummary,
  approvalId,
}) {
  if (!activityStatuses.includes(status)) {
    throw new TypeError('Activity status is invalid.');
  }

  const activity = await Activity.create({
    _id: id ?? randomUUID(),
    toolName,
    arguments: sanitizeToolArguments(args),
    status,
    resultSummary: String(resultSummary).slice(0, 500),
    timestamp: new Date(),
    ...(approvalId ? { approvalId } : {}),
  });
  return activity.toJSON();
}

export async function resolveApprovalActivity(approvalId, { status, resultSummary }) {
  if (!['succeeded', 'failed', 'rejected'].includes(status)) {
    throw new TypeError('Resolved activity status is invalid.');
  }

  const activity = await Activity.findOneAndUpdate(
    { approvalId, status: 'pending_approval' },
    {
      $set: {
        status,
        resultSummary: String(resultSummary).slice(0, 500),
        timestamp: new Date(),
      },
    },
    { returnDocument: 'after', runValidators: true },
  );
  if (!activity) {
    throw new AppError({
      statusCode: 500,
      code: 'APPROVAL_ACTIVITY_NOT_FOUND',
      message: 'The activity record for this approval could not be found.',
    });
  }
  return activity.toJSON();
}

export async function listActivity({ status } = {}) {
  assertValidInput(activityQuerySchema, { status });
  const filter = status === undefined ? {} : { status };
  const activities = await Activity.find(filter).sort({ timestamp: -1 });
  return activities.map((activity) => activity.toJSON());
}
