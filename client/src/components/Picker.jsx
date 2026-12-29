import { useEffect, useId, useState } from 'react';
import { queryString } from '../api.js';
import { useDebounced, useFetch } from '../hooks.js';
import { useFieldError } from './Form.jsx';

/** A search box that picks one record. The chosen id is submitted under `name`. */
export default function Picker({ label, name, path, params, placeholder, title, detail, unavailable = () => '' }) {
  const id = useId();
  const error = useFieldError(name);
  const [text, setText] = useState('');
  const [chosen, setChosen] = useState(null);
  const [open, setOpen] = useState(false);
  const [highlighted, setActive] = useState(0);
  const [keepFocus, setKeepFocus] = useState(false);
  const [enterPressed, setEnterPressed] = useState(false);
  const search = useDebounced(text.trim(), 200);
  const result = useFetch(path + queryString({ ...params, search, limit: 6 }));
  const rows = result.data?.rows ?? [];
  const active = Math.min(highlighted, Math.max(rows.length - 1, 0));
  // True once the results match what was typed.
  const settled = !result.loading && search === text.trim();

  function choose(row) {
    if (!row || unavailable(row)) return;
    setKeepFocus(document.activeElement?.id === id); // false if the user has already moved on
    setChosen(row);
    setOpen(false);
  }

  // Enter may come before the results do; it then takes effect when they arrive.
  useEffect(() => {
    if (!enterPressed || !settled) return;
    setEnterPressed(false);
    choose(rows[active]);
  });

  function onKeyDown(event) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      setOpen(true);
      if (rows.length) setActive((active + (event.key === 'ArrowDown' ? 1 : rows.length - 1)) % rows.length);
    } else if (event.key === 'Enter' && open) {
      event.preventDefault();
      setEnterPressed(true);
    } else if (event.key === 'Escape' && open) {
      event.preventDefault(); // closes the list, not the dialog
      setOpen(false);
      setEnterPressed(false);
    }
  }

  if (chosen) {
    return (
      <div className="field">
        <span className="label">{label}</span>
        <div className="picked">
          <div><strong>{title(chosen)}</strong><span>{detail(chosen)}</span></div>
          <button type="button" className="link" autoFocus={keepFocus} aria-label={`Change ${label.toLowerCase()}`}
            onClick={() => { setChosen(null); setText(''); setActive(0); }}>Change</button>
        </div>
        <input type="hidden" name={name} value={chosen.id} />
      </div>
    );
  }

  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} role="combobox" aria-expanded={open} aria-controls={`${id}-list`} aria-autocomplete="list"
        aria-activedescendant={open && rows[active] ? `${id}-${active}` : undefined}
        aria-invalid={error ? true : undefined} autoComplete="off" placeholder={placeholder} value={text}
        onChange={(e) => { setText(e.target.value); setActive(0); setEnterPressed(false); setOpen(true); }}
        onClick={() => setOpen(true)} onBlur={() => setOpen(false)} onKeyDown={onKeyDown} />
      {open && (
        <ul id={`${id}-list`} role="listbox" aria-label={label} className="options">
          {rows.map((row, i) => {
            const reason = unavailable(row);
            return (
              <li key={row.id} id={`${id}-${i}`} role="option" aria-selected={i === active} aria-disabled={Boolean(reason)}
                onMouseDown={(e) => e.preventDefault()} onMouseMove={() => setActive(i)} onClick={() => choose(row)}>
                <strong>{title(row)}</strong><span>{reason || detail(row)}</span>
              </li>
            );
          })}
          {!rows.length && <li className="none">{result.error?.message || (settled ? 'No matches.' : 'Searching…')}</li>}
        </ul>
      )}
      {error && <p className="field-error">{error}</p>}
    </div>
  );
}

export const BookPicker = (props) => (
  <Picker label="Book" name="book_id" path="/books" placeholder="Search by title, author or ISBN"
    title={(b) => b.title} detail={(b) => `${b.author} · ${b.available_copies} of ${b.total_copies} available`} {...props} />
);

export const MemberPicker = () => (
  <Picker label="Member" name="member_id" path="/members" params={{ active: 1 }} placeholder="Search by name, ID, email or phone"
    title={(m) => m.full_name} detail={(m) => `${m.membership_id} · ${m.active_loans} on loan`} />
);
