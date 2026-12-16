import { randomUUID } from 'node:crypto';

export const stringId = {
  _id: {
    type: String,
    default: () => randomUUID(),
  },
};

function transformDocument(_document, result) {
  result.id = String(result._id);
  delete result._id;
  delete result.__v;
  return result;
}

export const jsonSchemaOptions = {
  toJSON: {
    transform: transformDocument,
  },
  toObject: {
    transform: transformDocument,
  },
};
