'use client';

import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import cx from '@/shared/lib/cx';
import styles from './LookupInput.module.css';

export interface LookupOption {
  value: string;
  label: string;
  /** A second line, e.g. the email. */
  detail?: string;
}

interface LookupInputProps {
  /** The picked option's value, or "" for none. */
  value: string;
  onChange: (value: string) => void;
  /** The options matching what's typed (the server searches, so long lists never load whole). */
  search: (query: string) => Promise<LookupOption[]>;
  /** The label of a value picked before (an existing record), to show in the box. */
  labelOf: (value: string) => Promise<string>;
  required?: boolean;
  placeholder?: string;
  autoFocus?: boolean;
  /** Said when nothing was picked from the list ("Pick a student from the list"). */
  requiredMessage?: string;
}

// A box that searches as you type and lists matches to pick from, for choosing one of thousands
// (a student on Payments and Enrollments) without loading them all. Arrow keys move, Enter picks,
// Escape closes. Typing again clears the pick until another is chosen.
export default function LookupInput({ value, onChange, search, labelOf, required, placeholder = 'Type to search…', autoFocus, requiredMessage = 'Pick one from the list' }: LookupInputProps) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState('');
  const [options, setOptions] = useState<LookupOption[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [loading, setLoading] = useState(false);
  const [typed, setTyped] = useState<string | null>(null);

  // An existing record's pick: its label in the box.
  useEffect(() => {
    if (!value || typed !== null) return;
    let alive = true;
    labelOf(value).then((label) => alive && setText(label), () => undefined);
    return () => {
      alive = false;
    };
  }, [value, typed, labelOf]);

  // Searches a moment after typing stops.
  useEffect(() => {
    if (typed === null) return;
    const query = typed.trim();
    let alive = true;
    const timer = setTimeout(() => {
      setLoading(true);
      search(query)
        .then((found) => alive && (setOptions(found), setActive(0)))
        .catch(() => alive && setOptions([]))
        .finally(() => alive && setLoading(false));
    }, 250);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [typed, search]);

  // The form won't submit with something typed but nothing picked.
  useEffect(() => {
    inputRef.current?.setCustomValidity(required && !value ? requiredMessage : '');
  }, [required, value, requiredMessage]);

  const pick = (option: LookupOption) => {
    onChange(option.value);
    setText(option.label);
    setTyped(null);
    setOpen(false);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setOpen(true);
      // ↓ in a box not typed in yet lists the newest first.
      if (typed === null) setTyped('');
      if (options.length) setActive((i) => (i + (e.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length);
    } else if (e.key === 'Enter' && open && options[active]) {
      e.preventDefault();
      pick(options[active]);
    } else if (e.key === 'Escape' && open) {
      // Closes the list, not the drawer around it.
      e.stopPropagation();
      setOpen(false);
    }
  };

  return (
    <div className={styles.root}>
      <input
        ref={inputRef}
        id={id}
        type="text"
        role="combobox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        aria-activedescendant={open && options[active] ? `${id}-${active}` : undefined}
        autoComplete="off"
        autoFocus={autoFocus}
        placeholder={placeholder}
        value={text}
        required={required}
        onChange={(e) => {
          setText(e.target.value);
          setTyped(e.target.value);
          setOpen(true);
          if (value) onChange('');
        }}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={onKeyDown}
        className={styles.input}
      />
      {open && (
        <ul id={`${id}-list`} role="listbox" className={styles.list}>
          {loading && !options.length && <li className={styles.note}>Searching…</li>}
          {!loading && !options.length && <li className={styles.note}>{typed?.trim() ? 'No matches.' : 'Type a name, email or phone number.'}</li>}
          {options.map((option, i) => (
            <li
              key={option.value}
              id={`${id}-${i}`}
              role="option"
              aria-selected={i === active}
              className={cx(styles.option, i === active && styles.active)}
              onMouseDown={(e) => e.preventDefault()}
              onMouseEnter={() => setActive(i)}
              onClick={() => pick(option)}
            >
              <span className={styles.label}>{option.label}</span>
              {option.detail && <span className={styles.detail}>{option.detail}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
