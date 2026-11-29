import { useState } from 'react';
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useOpportune } from '../../app/OpportuneContext';
import { usePersonalLearning } from '../../app/usePersonalLearning';
import { normalizeSkillKey } from '../../lib/storage/personalLearning';
import type { SkillLevel } from '../../types/personalLearning';

const LEVELS: SkillLevel[] = ['Beginner', 'Intermediate', 'Advanced'];

export function MySkillsManager() {
  const { profile, updateProfile, showToast } = useOpportune();
  const { data, setSkillLevel, renameSkillLevel, deleteSkillLevel } = usePersonalLearning();
  const [formOpen, setFormOpen] = useState(false);
  const [editingName, setEditingName] = useState<string | null>(null);
  const [skillName, setSkillName] = useState('');
  const [skillLevel, setSkillLevelValue] = useState<SkillLevel | ''>('');
  const [error, setError] = useState('');

  const openAdd = () => {
    setEditingName(null);
    setSkillName('');
    setSkillLevelValue('');
    setError('');
    setFormOpen(true);
  };

  const openEdit = (name: string) => {
    setEditingName(name);
    setSkillName(name);
    setSkillLevelValue(data.skillLevels[normalizeSkillKey(name)] ?? '');
    setError('');
    setFormOpen(true);
  };

  const cancel = () => {
    setFormOpen(false);
    setEditingName(null);
    setError('');
  };

  const saveSkill = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleaned = skillName.trim().slice(0, 100);
    if (!cleaned) {
      setError('Enter a skill name.');
      return;
    }
    if (!skillLevel) {
      setError('Choose a skill level.');
      return;
    }
    if (!editingName && profile.skills.length >= 20) {
      setError('Your profile can store up to 20 skills.');
      return;
    }
    const duplicate = profile.skills.some((skill) =>
      normalizeSkillKey(skill) === normalizeSkillKey(cleaned) &&
      normalizeSkillKey(skill) !== normalizeSkillKey(editingName ?? '')
    );
    if (duplicate) {
      setError('That skill is already in your profile.');
      return;
    }

    const skills = editingName
      ? profile.skills.map((skill) => skill === editingName ? cleaned : skill)
      : [...profile.skills, cleaned];
    updateProfile({ ...profile, skills });
    if (editingName) renameSkillLevel(editingName, cleaned, skillLevel);
    else setSkillLevel(cleaned, skillLevel);
    cancel();
  };

  const removeSkill = (name: string) => {
    updateProfile({ ...profile, skills: profile.skills.filter((skill) => skill !== name) });
    deleteSkillLevel(name);
    showToast(`Removed ${name} from My Skills.`);
  };

  return (
    <section id="my-skills" aria-labelledby="my-skills-heading" className="rounded-2xl border border-op-border bg-op-surface p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 id="my-skills-heading" className="text-base font-bold text-op-text">My Skills</h3>
          <p className="mt-1 text-xs text-op-muted">Skills and levels are stored with your local student profile.</p>
        </div>
        {!formOpen ? (
          <button type="button" onClick={openAdd} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-op-primary px-3.5 text-sm font-semibold text-op-primary-fg">
            <Plus className="h-4 w-4" aria-hidden="true" /> Add skill
          </button>
        ) : null}
      </div>

      {formOpen ? (
        <form onSubmit={saveSkill} className="mt-4 grid gap-3 rounded-xl border border-op-border bg-op-elevated/50 p-4 sm:grid-cols-[1fr_180px_auto] sm:items-end">
          <div>
            <label htmlFor="my-skill-name" className="block text-xs font-medium text-op-muted">Skill</label>
            <input id="my-skill-name" autoFocus maxLength={100} value={skillName} onChange={(event) => setSkillName(event.target.value)} className="mt-1.5 h-10 w-full rounded-xl border border-op-border bg-op-bg px-3 text-sm text-op-text focus:border-op-primary focus:outline-none" placeholder="e.g. Python" />
          </div>
          <div>
            <label htmlFor="my-skill-level" className="block text-xs font-medium text-op-muted">Level</label>
            <select id="my-skill-level" value={skillLevel} onChange={(event) => setSkillLevelValue(event.target.value as SkillLevel)} className="mt-1.5 h-10 w-full rounded-xl border border-op-border bg-op-bg px-3 text-sm text-op-text focus:border-op-primary focus:outline-none">
              <option value="" disabled>Choose level</option>
              {LEVELS.map((level) => <option key={level} value={level}>{level}</option>)}
            </select>
          </div>
          <div className="flex gap-2">
            <button type="submit" className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-op-primary px-3 text-sm font-semibold text-op-primary-fg"><Check className="h-4 w-4" aria-hidden="true" /> Save</button>
            <button type="button" onClick={cancel} className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-op-border px-3 text-sm text-op-text"><X className="h-4 w-4" aria-hidden="true" /> Cancel</button>
          </div>
          {error ? <p role="alert" className="text-xs text-op-danger sm:col-span-3">{error}</p> : null}
        </form>
      ) : null}

      {profile.skills.length ? (
        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
          {profile.skills.map((skill) => (
            <li key={skill} className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-op-border bg-op-elevated/50 px-3.5 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-op-text">{skill}</p>
                <p className="mt-0.5 text-xs text-op-muted">{data.skillLevels[normalizeSkillKey(skill)] ?? 'Level not set'}</p>
              </div>
              <div className="flex shrink-0 gap-1">
                <button type="button" onClick={() => openEdit(skill)} aria-label={`Edit ${skill}`} className="rounded-lg p-2 text-op-muted hover:bg-op-bg hover:text-op-text"><Pencil className="h-4 w-4" aria-hidden="true" /></button>
                <button type="button" onClick={() => removeSkill(skill)} aria-label={`Delete ${skill}`} className="rounded-lg p-2 text-op-muted hover:bg-op-bg hover:text-op-danger"><Trash2 className="h-4 w-4" aria-hidden="true" /></button>
              </div>
            </li>
          ))}
        </ul>
      ) : <p className="mt-4 rounded-xl border border-dashed border-op-border p-4 text-sm text-op-muted">No skills added yet. Add skills you want to track in your profile.</p>}
    </section>
  );
}
