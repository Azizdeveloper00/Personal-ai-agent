import {
  createNote,
  deleteNote,
  listNotes,
  updateNote,
} from '../services/notes.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

export async function getNotes(request, response) {
  return sendSuccess(response, { notes: await listNotes(request.query) });
}

export async function postNote(request, response) {
  return sendSuccess(response, { note: await createNote(request.body) }, 201);
}

export async function patchNote(request, response) {
  return sendSuccess(response, {
    note: await updateNote(request.params.id, request.body),
  });
}

export async function removeNote(request, response) {
  return sendSuccess(response, {
    note: await deleteNote(request.params.id),
  });
}
