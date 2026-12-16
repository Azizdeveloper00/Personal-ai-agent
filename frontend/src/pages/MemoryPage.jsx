import { useEffect, useState } from 'react';
import { Brain, Pencil, Plus, Trash2 } from 'lucide-react';
import { Badge, Button, EmptyState, Input, Textarea } from '../components/ui/index.js';
import { createMemory, deleteMemory, getMemories, updateMemory } from '../services/api.js';
import PageHeader from './PageHeader.jsx';

const categories = ['preference', 'fact', 'goal', 'context', 'other'];
const categoryVariants = {
  preference: 'accent',
  fact: 'neutral',
  goal: 'success',
  context: 'warning',
  other: 'neutral',
};

function formatTimestamp(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

function MemoryEditor({ isSaving, memory, onCancel, onSave }) {
  const [content, setContent] = useState(memory?.content ?? '');
  const [category, setCategory] = useState(memory?.category ?? 'other');
  const [tags, setTags] = useState(memory?.tags?.join(', ') ?? '');

  function handleSubmit(event) {
    event.preventDefault();
    void onSave({
      content,
      category,
      tags: tags.split(',').map((tag) => tag.trim()).filter(Boolean),
    });
  }

  return (
    <form className="collection-form" onSubmit={handleSubmit}>
      <h2 className="collection-form__title">{memory ? 'Edit memory' : 'Add memory'}</h2>
      <Textarea
        label="Memory"
        value={content}
        onChange={(event) => setContent(event.target.value)}
        rows={4}
        maxLength={1000}
        required
        autoFocus
        helperText="Keep this concise. Up to 1,000 characters."
      />
      <div className="collection-form__row">
        <div className="field">
          <label className="field__label" htmlFor="memory-category">Category</label>
          <select
            className="field__control workspace-select"
            id="memory-category"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
          >
            {categories.map((item) => (
              <option key={item} value={item}>{item[0].toUpperCase() + item.slice(1)}</option>
            ))}
          </select>
        </div>
        <Input
          label="Tags"
          value={tags}
          onChange={(event) => setTags(event.target.value)}
          maxLength={840}
          helperText="Separate tags with commas."
        />
      </div>
      <div className="collection-form__actions">
        <Button type="submit" loading={isSaving} disabled={!content.trim()}>
          {isSaving ? 'Saving...' : memory ? 'Save changes' : 'Save memory'}
        </Button>
        <Button variant="ghost" disabled={isSaving} onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}

export default function MemoryPage() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [memories, setMemories] = useState([]);
  const [editor, setEditor] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [mutatingMemoryId, setMutatingMemoryId] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      setIsLoading(true);
      setErrorMessage('');
      getMemories({
        q: query.trim(),
        category: category === 'all' ? undefined : category,
      })
        .then((result) => {
          if (active) setMemories(result);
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
  }, [query, category, refreshKey]);

  async function saveMemory(values) {
    setIsSaving(true);
    setErrorMessage('');
    try {
      if (editor.memory) {
        await updateMemory(editor.memory.id, values);
      } else {
        await createMemory(values);
      }
      setEditor(null);
      setRefreshKey((current) => current + 1);
    } catch (error) {
      setErrorMessage(error.message);
    } finally {
      setIsSaving(false);
    }
  }

  async function removeMemory(memory) {
    if (!window.confirm('Delete this saved memory?')) return;
    setMutatingMemoryId(memory.id);
    setErrorMessage('');
    try {
      await deleteMemory(memory.id);
      setRefreshKey((current) => current + 1);
    } catch (error) {
      setErrorMessage(error.message);
    } finally {
      setMutatingMemoryId('');
    }
  }

  return (
    <section className="content-page" aria-labelledby="memory-title">
      <PageHeader
        id="memory-title"
        title="Memory"
        description="Saved details can inform relevant conversations and persist across backend restarts."
      />
      <div className="page-toolbar memory-toolbar">
        <div className="page-toolbar__search">
          <Input
            label="Search memory"
            placeholder="Search content or tags"
            value={query}
            maxLength={200}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        <div className="memory-toolbar__controls">
          <div className="field memory-toolbar__category">
            <label className="field__label" htmlFor="memory-filter">Category</label>
            <select
              className="field__control workspace-select"
              id="memory-filter"
              value={category}
              onChange={(event) => setCategory(event.target.value)}
            >
              <option value="all">All categories</option>
              {categories.map((item) => (
                <option key={item} value={item}>{item[0].toUpperCase() + item.slice(1)}</option>
              ))}
            </select>
          </div>
          <Button
            leadingIcon={Plus}
            onClick={() => {
              setErrorMessage('');
              setEditor({ memory: null });
            }}
          >
            Add Memory
          </Button>
        </div>
      </div>
      {errorMessage && <p className="collection-feedback collection-feedback--error" role="alert">{errorMessage}</p>}
      {editor && (
        <MemoryEditor
          key={editor.memory?.id ?? 'new'}
          memory={editor.memory}
          isSaving={isSaving}
          onSave={saveMemory}
          onCancel={() => setEditor(null)}
        />
      )}
      {isLoading ? (
        <p className="collection-feedback" role="status">Loading memories...</p>
      ) : memories.length ? (
        <div className="collection-list" aria-live="polite">
          {memories.map((memory) => (
            <article className="collection-item memory-item" key={memory.id}>
              <div className="collection-item__main">
                <div className="memory-item__heading">
                  <Badge variant={categoryVariants[memory.category] ?? 'neutral'}>
                    {memory.category}
                  </Badge>
                  <Badge variant={memory.source === 'agent' ? 'accent' : 'neutral'}>
                    {memory.source === 'agent' ? 'Agent' : 'User'}
                  </Badge>
                </div>
                <p className="collection-item__description memory-item__content">{memory.content}</p>
                {memory.tags.length > 0 && (
                  <ul className="note-tags" aria-label="Memory tags">
                    {memory.tags.map((tag) => <li key={tag}>{tag}</li>)}
                  </ul>
                )}
                <time className="memory-item__time" dateTime={memory.updatedAt}>
                  Updated {formatTimestamp(memory.updatedAt)}
                </time>
              </div>
              <div className="collection-item__actions">
                <Button
                  variant="ghost"
                  size="sm"
                  leadingIcon={Pencil}
                  disabled={mutatingMemoryId === memory.id}
                  onClick={() => setEditor({ memory })}
                >
                  Edit
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  leadingIcon={Trash2}
                  disabled={mutatingMemoryId === memory.id}
                  onClick={() => void removeMemory(memory)}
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
            icon={Brain}
            title={query.trim() || category !== 'all' ? 'No matching memories' : 'No memories saved'}
            description={query.trim() || category !== 'all'
              ? 'Try another search or category.'
              : 'Add a memory to make useful personal context available to relevant chats.'}
          />
        </div>
      )}
    </section>
  );
}
