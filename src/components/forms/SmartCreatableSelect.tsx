import { SmartSelect, type SmartSelectProps } from './SmartSelect';

export type SmartCreatableSelectProps = Omit<SmartSelectProps, 'creatable'>;

export function SmartCreatableSelect(props: SmartCreatableSelectProps) {
  return <SmartSelect {...props} creatable />;
}
