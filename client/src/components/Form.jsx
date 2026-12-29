import { createContext, use, useEffect, useId, useRef, useState } from 'react';

const ErrorsContext = createContext({});

export function Field({ label, name, hint, as: Tag = 'input', children, ...props }) {
  const id = useId();
  const error = use(ErrorsContext)[name];
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <Tag id={id} name={name} aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? `${id}-note` : undefined} {...props}>{children}</Tag>
      {(error || hint) && <p id={`${id}-note`} className={error ? 'field-error' : 'hint'}>{error || hint}</p>}
    </div>
  );
}

export const useFieldError = (name) => use(ErrorsContext)[name];

export function Modal({ title, onClose, children }) {
  const ref = useRef(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={ref} aria-labelledby={titleId} onCancel={(e) => { e.preventDefault(); onClose(); }}>
      <header>
        <h2 id={titleId}>{title}</h2>
        <button type="button" className="close" aria-label="Close" onClick={onClose}>×</button>
      </header>
      {children}
    </dialog>
  );
}

/**
 * A form in a dialog. onSubmit receives the field values; if it throws an ApiError,
 * the message is shown and each field error appears beside its field.
 */
export function FormModal({ title, submitLabel, danger, onSubmit, onClose, children }) {
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (saving) return;
    const form = event.currentTarget;
    setSaving(true);
    setError(null);
    try {
      await onSubmit(Object.fromEntries(new FormData(form)));
    } catch (e) {
      setError(e);
      setSaving(false);
      requestAnimationFrame(() => form.querySelector('[aria-invalid="true"]')?.focus());
    }
  }

  return (
    <Modal title={title} onClose={() => { if (!saving) onClose(); }}>
      <form onSubmit={submit} noValidate>
        <div className="form-body">
          {error && <p className="alert" role="alert">{error.message}</p>}
          <ErrorsContext value={error?.fields ?? {}}>{children}</ErrorsContext>
        </div>
        <footer>
          <button type="button" className="button" onClick={onClose} disabled={saving}>Cancel</button>
          <button type="submit" className={`button ${danger ? 'danger' : 'primary'}`} disabled={saving}>
            {saving ? 'Please wait…' : submitLabel}
          </button>
        </footer>
      </form>
    </Modal>
  );
}
