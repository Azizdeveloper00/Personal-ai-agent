import {
  approveApproval,
  listApprovals,
  rejectApproval,
} from '../services/approvals.service.js';
import AppError from '../utils/AppError.js';
import { sendSuccess } from '../utils/apiResponse.js';

export async function getApprovals(request, response) {
  return sendSuccess(response, { approvals: await listApprovals(request.query) });
}

export async function postApprovalDecision(request, response) {
  const result = await approveApproval(request.params.id);
  return sendSuccess(response, result);
}

export async function postApprovalRejection(request, response) {
  return sendSuccess(response, await rejectApproval(request.params.id));
}

export function notImplemented(_request, _response, next) {
  return next(new AppError({
    statusCode: 501,
    code: 'NOT_IMPLEMENTED',
    message: 'This approvals endpoint is not implemented.',
  }));
}
