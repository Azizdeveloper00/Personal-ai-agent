import { objectSchema, optionalString } from '../middleware/validate.js';
import AppError from '../utils/AppError.js';
import { validateToolArguments } from './validation.js';

const datetimeSchema = objectSchema({
  timezone: optionalString({ maxLength: 100 }),
});

export const datetimeTool = {
  declaration: {
    name: 'get_current_datetime',
    description: 'Return the current date and time, optionally for an IANA timezone.',
    parametersJsonSchema: {
      type: 'object',
      properties: {
        timezone: { type: 'string', description: 'Optional IANA timezone, such as Europe/London.' },
      },
      additionalProperties: false,
    },
  },
  execute(args) {
    validateToolArguments('get_current_datetime', args, ['timezone'], datetimeSchema);
    const timezone = args.timezone?.trim() || Intl.DateTimeFormat().resolvedOptions().timeZone;
    const now = new Date();
    let readable;
    try {
      readable = new Intl.DateTimeFormat('en-US', {
        dateStyle: 'full',
        timeStyle: 'long',
        timeZone: timezone,
      }).format(new Date());
    } catch {
      throw new AppError({
        statusCode: 400,
        code: 'INVALID_TIMEZONE',
        message: 'The requested timezone is not a valid IANA timezone.',
      });
    }

    return {
      iso: now.toISOString(),
      readable,
      timezone,
    };
  },
  summarize(result) {
    return `Returned the current date and time for ${result.timezone}.`;
  },
};
