import { getHealth } from '../services/health.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

export function getHealthStatus(_request, response) {
  return sendSuccess(response, getHealth());
}
