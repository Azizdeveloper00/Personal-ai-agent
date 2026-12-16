import { objectSchema, requiredString } from '../middleware/validate.js';
import AppError from '../utils/AppError.js';
import { env } from '../config/env.js';
import { validateToolArguments } from './validation.js';

const webSearchSchema = objectSchema({
  query: requiredString({ maxLength: 300 }),
});

async function searchWeb(query) {
  if (!env.searchApiKey) {
    return {
      configured: false,
      message: 'Web search API key is not configured on the backend.',
    };
  }

  let response;
  try {
    response = await fetch('https://api.tavily.com/search', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        api_key: env.searchApiKey,
        query,
        search_depth: 'basic',
        max_results: 5,
      }),
      signal: AbortSignal.timeout(10000),
    });
  } catch {
    throw new AppError({
      statusCode: 502,
      code: 'WEB_SEARCH_UPSTREAM_ERROR',
      message: 'The web search provider could not be reached.',
    });
  }

  if (!response.ok) {
    throw new AppError({
      statusCode: 502,
      code: 'WEB_SEARCH_UPSTREAM_ERROR',
      message: 'The web search provider returned an error.',
    });
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new AppError({
      statusCode: 502,
      code: 'WEB_SEARCH_UPSTREAM_ERROR',
      message: 'The web search provider returned an invalid response.',
    });
  }

  return {
    configured: true,
    results: (Array.isArray(payload.results) ? payload.results : [])
      .slice(0, 5)
      .map((result) => ({
        title: String(result.title ?? '').slice(0, 240),
        url: String(result.url ?? '').slice(0, 1000),
        snippet: String(result.content ?? '').slice(0, 1200),
      })),
  };
}

export const webSearchTool = {
  declaration: {
    name: 'web_search',
    description: 'Search the web for current information using the configured backend provider.',
    parametersJsonSchema: {
      type: 'object',
      properties: { query: { type: 'string', description: 'A focused web search query.' } },
      required: ['query'],
      additionalProperties: false,
    },
  },
  async execute(args) {
    validateToolArguments('web_search', args, ['query'], webSearchSchema);
    return searchWeb(args.query.trim());
  },
  summarize(result) {
    if (!result.configured) return result.message;
    return `Web search returned ${result.results.length} result${result.results.length === 1 ? '' : 's'}.`;
  },
};
