import { useEffect, useState } from 'react';
import { FileText, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button, EmptyState, Input, Textarea } from '../components/ui/index.js';
import { createNote, deleteNote, getNotes, updateNote } from '../services/api.js';
import PageHeader from './PageHeader.jsx';

function NoteEditor({ isSaving, note, onCancel, onSave }) {
  const [title, setTitle] = useState(note?.title ?? '');
  const [content, setContent] = useState(note?.content ?? '');
  const [tags, setTags] = useState(note?.tags?.join(', ') ?? '');

  function handleSubmit(event) {
    event.preventDefault();
    void onSave({
      title,
      content,
      tags: tags.split(',').map((tag) => tag.trim()).filter(Boolean),
    });
  }

  return (
    <form className="collection-form" onSubmit={handleSubmit}>
      <h2 className="collection-form__title">{note ? 'Edit note' : 'New note'}</h2>
      <Input
        label="Title"
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        maxLength={200}
        required
        autoFocus
      />
      <Textarea
        label="Content"
        value={content}
        onChange={(event) => setContent(event.target.value)}
        rows={6}
        maxLength={20000}
        required
      />
      <Input
        label="Tags"
        value={tags}
        onChange={(event) => setTags(event.target.value)}
        maxLength={840}
        helperText="Separate tags with commas."
      />
      <div className="collection-form__actions">
        <Button type="submit" loading={isSaving} disabled={!title.trim() || !content.trim()}>
          {isSaving ? 'Saving...' : note ? 'Save changes' : 'Create note'}
        </Button>
        <Button variant="ghost" disabled={isSaving} onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}

export default function NotesPage() {
  const [query, setQuery] = useState('');
  const [notes, setNotes] = useState([]);
  const [editor, setEditor] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [mutatingNoteId, setMutatingNoteId] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      setIsLoading(true);
      setErrorMessage('');
      getNotes(query.trim())
        .then((result) => {
          if (active) setNotes(result);
        })
        .catch((error) => {
          if (active) setErrorMessage(error.message);
        })
        .finally(() => {
          if (active) setIsLoading(false);
        });
    }, query.trim() ? 200 : 0);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [query, refreshKey]);

  async function saveNote(values) {
    setIsSaving(true);
    setErrorMessage('');
    try {
      if (editor.note) {
        await updateNote(editor.note.id, values);
      } else {
        await createNote(values);
      }
      setEditor(null);
      setRefreshKey((current) => current + 1);
    } catch (error) {
      setErrorMessage(error.message);
    } finally {
      setIsSaving(false);
    }
  }

  async function removeNote(note) {
    if (!window.confirm(`Delete "${note.title}"?`)) return;
    setMutatingNoteId(note.id);
    setErrorMessage('');
    try {
      await deleteNote(note.id);
      setRefreshKey((current) => current + 1);
    } catch (error) {
      setErrorMessage(error.message);
    } finally {
      setMutatingNoteId('');
    }
  }

  return (
    <section className="content-page" aria-labelledby="notes-title">
      <PageHeader
        id="notes-title"
        title="Notes"
        description="Keep reference material and thoughts in one place."
      />
      <div className="page-toolbar">
        <div className="page-toolbar__search">
          <Input
            label="Search notes"
            placeholder="Search title or content"
            value={query}
            maxLength={200}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        <Button
          leadingIcon={Plus}
          onClick={() => {
            setErrorMessage('');
            setEditor({ note: null });
          }}
        >
          New Note
        </Button>
      </div>
      <p className="page-note">Notes are stored in MongoDB and persist across backend restarts.</p>
      {errorMessage && <p className="collection-feedback collection-feedback--error" role="alert">{errorMessage}</p>}
      {editor && (
        <NoteEditor
          key={editor.note?.id ?? 'new'}
          note={editor.note}
          isSaving={isSaving}
          onSave={saveNote}
          onCancel={() => setEditor(null)}
        />
      )}
      {isLoading ? (
        <p className="collection-feedback" role="status">Loading notes...</p>
      ) : notes.length ? (
        <div className="collection-list" aria-live="polite">
          {notes.map((note) => (
            <article className="collection-item collection-item--note" key={note.id}>
              <div className="collection-item__main">
                <h2 className="collection-item__note-title">{note.title}</h2>
                <p className="collection-item__description collection-item__note-content">{note.content}</p>
                {note.tags.length > 0 && (
                  <ul className="note-tags" aria-label="Note tags">
                    {note.tags.map((tag) => <li key={tag}>{tag}</li>)}
                  </ul>
                )}
              </div>
              <div className="collection-item__actions">
                <Button
                  variant="ghost"
                  size="sm"
                  leadingIcon={Pencil}
                  disabled={mutatingNoteId === note.id}
                  onClick={() => setEditor({ note })}
                >
                  Edit
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  leadingIcon={Trash2}
                  disabled={mutatingNoteId === note.id}
                  onClick={() => void removeNote(note)}
                >
                  Delete
                </Button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="collection-empty">
          <EmptyState
            icon={FileText}
            title={query.trim() ? 'No matching notes' : 'No notes yet'}
            description={query.trim()
              ? 'Try a different search term.'
              : 'Create a note to keep information you want to refer to.'}
          />
        </div>
      )}
    </section>
  );
}
