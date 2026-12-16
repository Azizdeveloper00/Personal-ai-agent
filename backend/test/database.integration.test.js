import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import test from 'node:test';
import app from '../src/app.js';
import { env } from '../src/config/env.js';
import Activity from '../src/models/Activity.model.js';
import Approval from '../src/models/Approval.model.js';
import Conversation from '../src/models/Conversation.model.js';
import Memory from '../src/models/Memory.model.js';
import Note from '../src/models/Note.model.js';
import Task from '../src/models/Task.model.js';
import { connectDatabase, disconnectDatabase } from '../src/config/database.js';
import { createApproval } from '../src/services/approvals.service.js';
import { createMemory, listMemories, retrieveRelevantMemories, updateMemory, deleteMemory } from '../src/services/memory.service.js';
import { createNote, deleteNote, listNotes, updateNote } from '../src/services/notes.service.js';
import { createTask, deleteTask, updateTask } from '../src/services/tasks.service.js';

test('MongoDB CRUD, literal search, and approval resolution work end to end', {
  skip: !env.mongodbUri,
}, async () => {
  await connectDatabase();
  const marker = randomUUID();
  const createdApprovals = [];
  const createdConversations = [];
  const previousLog = console.log;
  console.log = () => {};

  try {
    const taskTitle = `Phase 10 task ${marker}`;
    const task = await createTask({
      title: taskTitle,
      priority: 'high',
      description: 'Temporary automated verification record.',
    });
    const updatedTask = await updateTask(task.id, { completed: true });
    assert.equal(updatedTask.completed, true);
    assert.equal((await deleteTask(task.id)).id, task.id);

    const literal = '.*+?^${}()|[]\\';
    const note = await createNote({
      title: `Phase 10 note ${marker}`,
      content: `Literal query ${literal}`,
      tags: ['phase10'],
    });
    const noteMatches = await listNotes({ q: literal });
    assert.deepEqual(noteMatches.map(({ id }) => id), [note.id]);
    assert.equal((await updateNote(note.id, { title: `Updated ${marker}` })).title, `Updated ${marker}`);
    assert.equal((await deleteNote(note.id)).id, note.id);

    const memory = await createMemory({
      content: `Graduation goal ${marker}; literal ${literal}`,
      category: 'goal',
      tags: ['phase10'],
    });
    const categoryMatches = await listMemories({ category: 'goal' });
    assert.equal(categoryMatches.some(({ id }) => id === memory.id), true);
    assert.deepEqual(
      (await listMemories({ category: 'preference', q: marker })).map(({ id }) => id),
      [],
    );
    assert.equal(
      (await listMemories({ category: 'goal', q: literal })).some(({ id }) => id === memory.id),
      true,
    );
    assert.equal(
      (await retrieveRelevantMemories(`Graduation goal ${marker}`)).some(({ id }) => id === memory.id),
      true,
    );
    assert.deepEqual(await retrieveRelevantMemories(''), []);
    assert.deepEqual(await retrieveRelevantMemories('What is the weather tomorrow?'), []);
    assert.equal(
      (await updateMemory(memory.id, { category: 'fact' })).category,
      'fact',
    );
    assert.equal((await deleteMemory(memory.id)).id, memory.id);

    const server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const baseUrl = `http://127.0.0.1:${server.address().port}`;

    try {
      const emptyUpdate = await fetch(`${baseUrl}/api/chat/conversations/${randomUUID()}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({}),
      });
      assert.equal(emptyUpdate.status, 400);
      assert.equal((await emptyUpdate.json()).error.code, 'VALIDATION_ERROR');

      const unknownUpdate = await fetch(`${baseUrl}/api/chat/conversations/${randomUUID()}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ pinned: true, extra: true }),
      });
      assert.equal(unknownUpdate.status, 400);
      assert.equal((await unknownUpdate.json()).error.code, 'VALIDATION_ERROR');

      const conversations = await Conversation.create([
        {
          _id: randomUUID(),
          title: `Older ${marker}`,
          messages: [],
          pinned: false,
          createdAt: new Date('2024-01-01T00:00:00.000Z'),
          updatedAt: new Date('2024-01-01T00:00:00.000Z'),
        },
        {
          _id: randomUUID(),
          title: `Recent ${marker}`,
          messages: [],
          pinned: false,
          createdAt: new Date('2024-02-01T00:00:00.000Z'),
          updatedAt: new Date('2024-02-01T00:00:00.000Z'),
        },
      ]);
      createdConversations.push(...conversations.map(({ id }) => id));

      const originalUpdatedAt = conversations[0].updatedAt.toISOString();
      const renamed = await fetch(`${baseUrl}/api/chat/conversations/${conversations[0].id}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ title: `  Renamed ${marker}  `, pinned: true }),
      });
      const renamedPayload = await renamed.json();
      assert.equal(renamed.status, 200);
      assert.equal(renamedPayload.data.conversation.title, `Renamed ${marker}`);
      assert.equal(renamedPayload.data.conversation.pinned, true);
      assert.equal(renamedPayload.data.conversation.updatedAt, originalUpdatedAt);

      const missingUpdate = await fetch(`${baseUrl}/api/chat/conversations/${randomUUID()}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ pinned: false }),
      });
      assert.equal(missingUpdate.status, 404);
      assert.equal((await missingUpdate.json()).error.code, 'CONVERSATION_NOT_FOUND');

      const conversationList = await fetch(`${baseUrl}/api/chat/conversations`);
      const listPayload = await conversationList.json();
      assert.equal(conversationList.status, 200);
      const sortedConversationIds = listPayload.data.conversations.map(({ id }) => id);
      assert.ok(sortedConversationIds.indexOf(conversations[0].id)
        < sortedConversationIds.indexOf(conversations[1].id));
      assert.equal(
        listPayload.data.conversations.find(({ id }) => id === conversations[0].id).pinned,
        true,
      );

      const conversationDetail = await fetch(
        `${baseUrl}/api/chat/conversations/${conversations[0].id}`,
      );
      const detailPayload = await conversationDetail.json();
      assert.equal(detailPayload.data.conversation.pinned, true);

      const deleted = await fetch(
        `${baseUrl}/api/chat/conversations/${conversations[0].id}`,
        { method: 'DELETE' },
      );
      const deletedPayload = await deleted.json();
      assert.equal(deleted.status, 200);
      assert.equal(deletedPayload.data.conversation.id, conversations[0].id);

      const missingConversation = await fetch(
        `${baseUrl}/api/chat/conversations/${conversations[0].id}`,
        { method: 'DELETE' },
      );
      assert.equal(missingConversation.status, 404);
      assert.equal((await missingConversation.json()).error.code, 'CONVERSATION_NOT_FOUND');

      const approval = await createApproval({
        conversationId: `phase10-${marker}`,
        toolName: 'create_task',
        arguments: { title: `Approved task ${marker}` },
      });
      createdApprovals.push(approval.id);
      assert.equal(approval.status, 'pending');

      const decisions = await Promise.all([
        fetch(`${baseUrl}/api/approvals/${approval.id}/approve`, { method: 'POST' }),
        fetch(`${baseUrl}/api/approvals/${approval.id}/approve`, { method: 'POST' }),
      ]);
      const decisionPayloads = await Promise.all(decisions.map((response) => response.json()));
      assert.deepEqual(decisions.map((response) => response.status).sort(), [200, 409]);
      assert.equal(
        decisionPayloads.find((payload) => payload.success === false)?.error.code,
        'APPROVAL_ALREADY_RESOLVED',
      );
      const successfulDecision = decisionPayloads.find((payload) => payload.success === true);
      assert.equal(successfulDecision.data.approval.status, 'approved');
      assert.equal(successfulDecision.data.result.title, `Approved task ${marker}`);
      const successfulActivity = await Activity.findOne({
        approvalId: approval.id,
        status: 'succeeded',
      });
      assert.ok(successfulActivity);

      const duplicateApproval = await fetch(
        `${baseUrl}/api/approvals/${approval.id}/approve`,
        { method: 'POST' },
      );
      assert.equal(duplicateApproval.status, 409);

      const noteTitle = `Rejected note ${marker}`;
      const rejected = await createApproval({
        conversationId: `phase10-${marker}`,
        toolName: 'create_note',
        arguments: { title: noteTitle, content: 'Must not be created.' },
      });
      createdApprovals.push(rejected.id);

      const rejectionResponse = await fetch(
        `${baseUrl}/api/approvals/${rejected.id}/reject`,
        { method: 'POST' },
      );
      const rejectionPayload = await rejectionResponse.json();
      assert.equal(rejectionResponse.status, 200);
      assert.equal(rejectionPayload.data.approval.status, 'rejected');
      assert.equal((await listNotes({ q: noteTitle })).length, 0);

      for (const action of ['approve', 'reject']) {
        const duplicate = await fetch(
          `${baseUrl}/api/approvals/${rejected.id}/${action}`,
          { method: 'POST' },
        );
        assert.equal(duplicate.status, 409);
        assert.equal((await duplicate.json()).error.code, 'APPROVAL_ALREADY_RESOLVED');
      }

      const resolvedActivity = await Activity.findOne({
        approvalId: rejected.id,
        status: 'rejected',
      });
      assert.ok(resolvedActivity);
    } finally {
      console.log = previousLog;
      await new Promise((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
        server.closeAllConnections();
      });
    }
  } finally {
    console.log = previousLog;
    await Promise.all([
      Task.deleteMany({ title: { $in: [`Phase 10 task ${marker}`, `Approved task ${marker}`] } }),
      Note.deleteMany({ title: { $in: [`Phase 10 note ${marker}`, `Updated ${marker}`, `Rejected note ${marker}`] } }),
      Memory.deleteMany({ content: { $regex: marker } }),
      Approval.deleteMany({ _id: { $in: createdApprovals } }),
      Conversation.deleteMany({ _id: { $in: createdConversations } }),
      Activity.deleteMany({ approvalId: { $in: createdApprovals } }),
    ]);
    await disconnectDatabase();
  }
});
