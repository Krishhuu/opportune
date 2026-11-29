import type { SelectHTMLAttributes } from 'react';

interface SelectInputProps extends SelectHTMLAttributes<HTMLSelectElement> {
  wrapperClassName?: string;
}

export function SelectInput({
  wrapperClassName = '',
  className = '',
  children,
  ...props
}: SelectInputProps) {
  return (
    <div className={wrapperClassName}>
      <select
        {...props}
        className={`w-full cursor-pointer rounded-xl border border-op-border bg-op-bg px-3.5 py-2.5 text-sm leading-5 text-op-text transition-colors focus:border-op-primary focus:outline-none ${className}`}
      >
        {children}
      </select>
    </div>
  );
}
