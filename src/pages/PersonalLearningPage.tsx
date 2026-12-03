import { useEffect, useState } from 'react';
import { CheckCircle2, Plus, Trash2 } from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import { useOpportune } from '../app/OpportuneContext';
import { usePersonalLearning } from '../app/usePersonalLearning';

export function PersonalLearningPage() {
  const { activeProfileId } = useOpportune();
  const { data, addGoal, deleteGoal, addTask, toggleTask, deleteTask, totalTasks, completedTasks, completionPercent } = usePersonalLearning();
  const [goalTitle, setGoalTitle] = useState('');
  const [taskDrafts, setTaskDrafts] = useState<Record<string, string>>({});

  useEffect(() => {
    setGoalTitle('');
    setTaskDrafts({});
  }, [activeProfileId]);

  const submitGoal = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    addGoal(goalTitle);
    setGoalTitle('');
  };

  const submitTask = (event: React.FormEvent<HTMLFormElement>, goalId: string) => {
    event.preventDefault();
    addTask(goalId, taskDrafts[goalId] ?? '');
    setTaskDrafts((current) => ({ ...current, [goalId]: '' }));
  };

  return (
    <AppShell title="Personal Learning Space" breadcrumbs={[{ label: 'Overview', to: '/dashboard' }, { label: 'Personal Learning Space' }]}>
      <div className="space-y-6">
        <section className="rounded-2xl border border-op-border bg-op-surface p-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-op-success">Your own plan</p>
              <h2 className="mt-1 text-2xl font-bold text-op-text">Personal Learning Space</h2>
              <p className="mt-1.5 text-sm text-op-muted">Set a learning goal, break it into tasks, and track your progress. This stays in this browser.</p>
            </div>
            <div className="rounded-xl border border-op-success/30 bg-op-elevated px-4 py-3 text-right">
              <p className="text-xs text-op-muted">Learning progress</p>
              <p className="text-xl font-bold text-op-success">{completionPercent}%</p>
              <p className="text-xs text-op-muted">{completedTasks} of {totalTasks} tasks</p>
            </div>
          </div>
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-op-bg" role="progressbar" aria-label="Personal learning task completion" aria-valuemin={0} aria-valuemax={100} aria-valuenow={completionPercent}>
            <div className="h-full rounded-full bg-op-success transition-all" style={{ width: `${completionPercent}%` }} />
          </div>
        </section>

        <form onSubmit={submitGoal} className="flex flex-col gap-3 rounded-2xl border border-op-border bg-op-surface p-5 sm:flex-row">
          <div className="flex-1">
            <label htmlFor="learning-goal-title" className="block text-sm font-semibold text-op-text">Add a learning goal</label>
            <input id="learning-goal-title" value={goalTitle} onChange={(event) => setGoalTitle(event.target.value)} maxLength={120} required placeholder="e.g. Build confidence with data analysis" className="mt-2 h-11 w-full rounded-xl border border-op-border bg-op-bg px-3 text-sm text-op-text placeholder:text-op-muted focus:border-op-primary focus:outline-none" />
          </div>
          <button type="submit" className="inline-flex min-h-11 items-center justify-center gap-2 self-end rounded-xl bg-op-primary px-4 text-sm font-semibold text-op-primary-fg"><Plus className="h-4 w-4" aria-hidden="true" /> Add goal</button>
        </form>

        {data.goals.length ? (
          <div className="space-y-4">
            {data.goals.map((goal) => {
              const done = goal.tasks.filter((task) => task.completed).length;
              return (
                <section key={goal.id} className="rounded-2xl border border-op-border bg-op-surface p-5" aria-labelledby={`goal-${goal.id}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 id={`goal-${goal.id}`} className="text-base font-bold text-op-text">{goal.title}</h3>
                      <p className="mt-1 text-xs text-op-muted">{done} of {goal.tasks.length} tasks complete</p>
                    </div>
                    <button type="button" onClick={() => deleteGoal(goal.id)} aria-label={`Delete goal ${goal.title}`} className="rounded-lg p-2 text-op-muted hover:bg-op-elevated hover:text-op-danger"><Trash2 className="h-4 w-4" aria-hidden="true" /></button>
                  </div>

                  {goal.tasks.length ? (
                    <ul className="mt-4 space-y-2">
                      {goal.tasks.map((task) => (
                        <li key={task.id} className="flex items-center gap-2 rounded-xl border border-op-border bg-op-elevated/50 px-3 py-2.5">
                          <input type="checkbox" checked={task.completed} onChange={() => toggleTask(goal.id, task.id)} aria-label={`Mark task ${task.title} ${task.completed ? 'incomplete' : 'complete'}`} className="h-4 w-4 accent-[var(--op-success)]" />
                          <span className={`min-w-0 flex-1 text-sm ${task.completed ? 'text-op-muted line-through' : 'text-op-text'}`}>{task.title}</span>
                          {task.completed ? <CheckCircle2 className="h-4 w-4 shrink-0 text-op-success" aria-hidden="true" /> : null}
                          <button type="button" onClick={() => deleteTask(goal.id, task.id)} aria-label={`Delete task ${task.title}`} className="rounded p-1.5 text-op-muted hover:text-op-danger"><Trash2 className="h-4 w-4" aria-hidden="true" /></button>
                        </li>
                      ))}
                    </ul>
                  ) : <p className="mt-4 rounded-xl border border-dashed border-op-border p-3 text-sm text-op-muted">Add a task to get started.</p>}

                  <form onSubmit={(event) => submitTask(event, goal.id)} className="mt-4 flex gap-2">
                    <label htmlFor={`task-${goal.id}`} className="sr-only">New task for {goal.title}</label>
                    <input id={`task-${goal.id}`} value={taskDrafts[goal.id] ?? ''} onChange={(event) => setTaskDrafts((current) => ({ ...current, [goal.id]: event.target.value }))} maxLength={160} required placeholder="Add a task" className="h-10 min-w-0 flex-1 rounded-xl border border-op-border bg-op-bg px-3 text-sm text-op-text placeholder:text-op-muted focus:border-op-primary focus:outline-none" />
                    <button type="submit" className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-op-border px-3 text-sm font-medium text-op-text hover:bg-op-elevated"><Plus className="h-4 w-4" aria-hidden="true" /> Add task</button>
                  </form>
                </section>
              );
            })}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-op-border bg-op-surface/50 p-8 text-center">
            <h3 className="text-base font-semibold text-op-text">Your learning plan starts with one goal</h3>
            <p className="mt-1 text-sm text-op-muted">Add a goal above, then create small tasks you can complete at your own pace.</p>
          </div>
        )}
      </div>
    </AppShell>
  );
}
