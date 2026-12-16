import { useEffect, useState } from 'react';
import { Check, Circle, ListTodo, Pencil, Plus, Trash2 } from 'lucide-react';
import { Badge, Button, EmptyState, Input, Textarea } from '../components/ui/index.js';
import { createTask, deleteTask, getTasks, updateTask } from '../services/api.js';
import FilterTabs from './FilterTabs.jsx';
import PageHeader from './PageHeader.jsx';

const filters = ['All', 'Pending', 'Completed'];
const priorityVariants = { low: 'neutral', medium: 'accent', high: 'warning' };

function TaskEditor({ isSaving, onCancel, onSave, task }) {
  const [title, setTitle] = useState(task?.title ?? '');
  const [description, setDescription] = useState(task?.description ?? '');
  const [priority, setPriority] = useState(task?.priority ?? 'medium');
  const [dueDate, setDueDate] = useState(task?.dueDate?.slice(0, 10) ?? '');

  function handleSubmit(event) {
    event.preventDefault();
    void onSave({
      title,
      description,
      priority,
      dueDate: dueDate || null,
    });
  }

  return (
    <form className="collection-form" onSubmit={handleSubmit}>
      <h2 className="collection-form__title">{task ? 'Edit task' : 'New task'}</h2>
      <Input
        label="Title"
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        maxLength={200}
        required
        autoFocus
      />
      <Textarea
        label="Description"
        value={description}
        onChange={(event) => setDescription(event.target.value)}
        rows={3}
        maxLength={4000}
      />
      <div className="collection-form__row">
        <div className="field">
          <label className="field__label" htmlFor="task-priority">Priority</label>
          <select
            className="field__control workspace-select"
            id="task-priority"
            value={priority}
            onChange={(event) => setPriority(event.target.value)}
          >
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
          </select>
        </div>
        <Input
          label="Due date"
          type="date"
          value={dueDate}
          onChange={(event) => setDueDate(event.target.value)}
        />
      </div>
      <div className="collection-form__actions">
        <Button type="submit" loading={isSaving} disabled={!title.trim()}>
          {isSaving ? 'Saving...' : task ? 'Save changes' : 'Create task'}
        </Button>
        <Button variant="ghost" disabled={isSaving} onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}

export default function TasksPage() {
  const [filter, setFilter] = useState('All');
  const [tasks, setTasks] = useState([]);
  const [editor, setEditor] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [mutatingTaskId, setMutatingTaskId] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const status = filter === 'All' ? undefined : filter.toLowerCase();
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setErrorMessage('');

    getTasks({ status })
      .then((result) => {
        if (active) setTasks(result);
      })
      .catch((error) => {
        if (active) setErrorMessage(error.message);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [status, refreshKey]);

  async function saveTask(values) {
    setIsSaving(true);
    setErrorMessage('');
    try {
      if (editor.task) {
        await updateTask(editor.task.id, values);
      } else {
        await createTask(values);
      }
      setEditor(null);
      setRefreshKey((current) => current + 1);
    } catch (error) {
      setErrorMessage(error.message);
    } finally {
      setIsSaving(false);
    }
  }

  async function toggleTask(task) {
    setMutatingTaskId(task.id);
    setErrorMessage('');
    try {
      await updateTask(task.id, { completed: !task.completed });
      setRefreshKey((current) => current + 1);
    } catch (error) {
      setErrorMessage(error.message);
    } finally {
      setMutatingTaskId('');
    }
  }

  async function removeTask(task) {
    if (!window.confirm(`Delete "${task.title}"?`)) return;
    setMutatingTaskId(task.id);
    setErrorMessage('');
    try {
      await deleteTask(task.id);
      setRefreshKey((current) => current + 1);
    } catch (error) {
      setErrorMessage(error.message);
    } finally {
      setMutatingTaskId('');
    }
  }

  return (
    <section className="content-page" aria-labelledby="tasks-title">
      <PageHeader
        id="tasks-title"
        title="Tasks"
        description="Track work and update its status as you go."
      />
      <div className="page-toolbar">
        <FilterTabs
          label="Filter tasks"
          options={filters}
          value={filter}
          onChange={setFilter}
        />
        <Button
          leadingIcon={Plus}
          onClick={() => {
            setErrorMessage('');
            setEditor({ task: null });
          }}
        >
          New Task
        </Button>
      </div>
      <p className="page-note">Tasks are stored in MongoDB and persist across backend restarts.</p>
      {errorMessage && <p className="collection-feedback collection-feedback--error" role="alert">{errorMessage}</p>}
      {editor && (
        <TaskEditor
          key={editor.task?.id ?? 'new'}
          task={editor.task}
          isSaving={isSaving}
          onSave={saveTask}
          onCancel={() => setEditor(null)}
        />
      )}
      {isLoading ? (
        <p className="collection-feedback" role="status">Loading tasks...</p>
      ) : tasks.length ? (
        <div className="collection-list" aria-live="polite">
          {tasks.map((task) => (
            <article className={`collection-item${task.completed ? ' collection-item--completed' : ''}`} key={task.id}>
              <div className="collection-item__main">
                <div className="collection-item__heading">
                  <Button
                    className="collection-item__toggle"
                    variant="ghost"
                    size="sm"
                    leadingIcon={task.completed ? Check : Circle}
                    disabled={mutatingTaskId === task.id}
                    aria-label={task.completed ? `Mark ${task.title} pending` : `Complete ${task.title}`}
                    onClick={() => void toggleTask(task)}
                  />
                  <h2>{task.title}</h2>
                  <Badge variant={priorityVariants[task.priority] ?? 'neutral'}>
                    {task.priority}
                  </Badge>
                  {!task.completed && task.dueDate?.slice(0, 10) < today && (
                    <Badge variant="warning">Overdue</Badge>
                  )}
                </div>
                {task.description && <p className="collection-item__description">{task.description}</p>}
                <div className="collection-item__meta">
                  <span>{task.completed ? 'Completed' : 'Pending'}</span>
                  {task.dueDate && <span>Due {task.dueDate.slice(0, 10)}</span>}
                </div>
              </div>
              <div className="collection-item__actions">
                <Button
                  variant="ghost"
                  size="sm"
                  leadingIcon={Pencil}
                  disabled={mutatingTaskId === task.id}
                  onClick={() => setEditor({ task })}
                >
                  Edit
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  leadingIcon={Trash2}
                  disabled={mutatingTaskId === task.id}
                  onClick={() => void removeTask(task)}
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
            icon={ListTodo}
            title={filter === 'All' ? 'No tasks yet' : `No ${filter.toLowerCase()} tasks`}
            description={filter === 'All'
              ? 'Create a task to keep track of work you want to get done.'
              : `Tasks marked ${filter.toLowerCase()} will appear here.`}
          />
        </div>
      )}
    </section>
  );
}
