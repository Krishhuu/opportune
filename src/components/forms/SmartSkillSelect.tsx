import {
  SKILL_CATALOGUE_OPTIONS,
  SKILL_LEVEL_OPTIONS,
  type SmartOption,
} from '../../data/studentOptions';
import type { SkillLevel } from '../../types/personalLearning';
import { SmartCreatableSelect } from './SmartCreatableSelect';
import { SelectInput } from './SelectInput';

interface SmartSkillSelectProps {
  skillName: string;
  onSkillNameChange: (nextName: string) => void;
  skillLevel: SkillLevel | '';
  onSkillLevelChange: (nextLevel: SkillLevel) => void;
  options?: SmartOption<string>[];
  skillId?: string;
  levelId?: string;
}

export function SmartSkillSelect({
  skillName,
  onSkillNameChange,
  skillLevel,
  onSkillLevelChange,
  options = SKILL_CATALOGUE_OPTIONS,
  skillId = 'my-skill-name',
  levelId = 'my-skill-level',
}: SmartSkillSelectProps) {
  return (
    <div className="grid gap-3 sm:grid-cols-[1fr_180px] sm:items-end">
      <SmartCreatableSelect
        id={skillId}
        label="Skill"
        value={skillName}
        onChange={onSkillNameChange}
        options={options}
        placeholder="Select or type a skill..."
        searchPlaceholder="Search skills (e.g., Python, React, SQL)..."
        createPrefix="Add custom skill:"
        emptyMessage="No matching skills. Type to add a custom skill."
        maxLength={100}
      />

      <div>
        <label
          htmlFor={levelId}
          className="mb-1.5 block text-xs font-medium text-op-muted"
        >
          Level
        </label>
        <SelectInput
          id={levelId}
          value={skillLevel}
          onChange={(event) =>
            onSkillLevelChange(event.target.value as SkillLevel)
          }
          className="!py-2"
        >
          <option value="" disabled>
            Choose level
          </option>
          {SKILL_LEVEL_OPTIONS.map((level) => (
            <option key={level} value={level}>
              {level}
            </option>
          ))}
        </SelectInput>
      </div>
    </div>
  );
}
