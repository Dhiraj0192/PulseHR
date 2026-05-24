import { useMemo, useState } from 'react';
import DataTable from '../components/DataTable';

export default function EntityPage({
  title,
  description,
  fields = [],
  rows = [],
  columns = [],
  loading = false,
  onCreate,
  onEdit,
  onDelete,
  onExtraAction,
  extraActionLabel,
}) {
  const [form, setForm] = useState(() =>
    fields.reduce((acc, field) => ({ ...acc, [field.name]: field.defaultValue || '' }), {})
  );
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const tableColumns = useMemo(() => {
    const actionColumn = {
      key: '__actions',
      header: 'Actions',
      cell: (row) => (
        <div className="flex flex-wrap gap-2">
          {onEdit ? (
            <button
              className="btn-secondary !py-1 !px-2 text-xs"
              onClick={() => onEdit(row)}
            >
              Edit
            </button>
          ) : null}
          {onExtraAction ? (
            <button
              className="btn-secondary !py-1 !px-2 text-xs"
              onClick={() => onExtraAction(row)}
            >
              {extraActionLabel || 'Action'}
            </button>
          ) : null}
          {onDelete ? (
            <button
              className="rounded-xl border border-rose-200 bg-rose-50 px-2 py-1 text-xs font-semibold text-rose-700"
              onClick={() => onDelete(row)}
            >
              Delete
            </button>
          ) : null}
        </div>
      ),
    };
    return [...columns, actionColumn];
  }, [columns, onDelete, onEdit, onExtraAction, extraActionLabel]);

  async function submit(event) {
    event.preventDefault();
    if (!onCreate) return;
    setSaving(true);
    setError('');
    setMessage('');
    try {
      await onCreate(form);
      setMessage(`${title} created successfully.`);
      setForm(fields.reduce((acc, field) => ({ ...acc, [field.name]: field.defaultValue || '' }), {}));
    } catch (err) {
      setError(err.message || 'Failed');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <div className="card p-4">
        <h3 className="text-lg font-bold">{title}</h3>
        {description ? <p className="mt-1 text-sm text-slate-500">{description}</p> : null}
        {fields.length ? (
          <form className="mt-4 space-y-3" onSubmit={submit}>
            {fields.map((field) => (
              <input
                key={field.name}
                className="input"
                placeholder={field.label}
                type={field.type || 'text'}
                value={form[field.name] ?? ''}
                required={Boolean(field.required)}
                onChange={(e) => setForm((prev) => ({ ...prev, [field.name]: e.target.value }))}
              />
            ))}
            {error ? <p className="text-sm font-semibold text-rose-600">{error}</p> : null}
            {message ? <p className="text-sm font-semibold text-emerald-700">{message}</p> : null}
            <button className="btn-primary w-full" type="submit" disabled={saving}>
              {saving ? 'Saving...' : `Create ${title}`}
            </button>
          </form>
        ) : (
          <p className="mt-4 text-sm text-slate-500">This section is managed directly from the table actions.</p>
        )}
      </div>
      <div className="card p-4">
        <h3 className="text-lg font-bold">{title} List</h3>
        <div className="mt-3">
          <DataTable rows={rows} columns={tableColumns} loading={loading} />
        </div>
      </div>
    </div>
  );
}
