import { listActivity } from '../services/activity.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

export async function getActivity(request, response) {
  return sendSuccess(response, { activity: await listActivity(request.query) });
}
