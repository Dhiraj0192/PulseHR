import { useMemo, useState } from 'react';
import DataTable from '../components/DataTable';

function formatDateTime(value) {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString();
}

function trimText(value) {
  return String(value || '').trim();
}

const defaultForm = {
  title: '',
  message: '',
};

export default function AnnouncementsPage({
  rows = [],
  loading = false,
  currentUser,
  onCreate,
  onUpdate,
  onDelete,
  onRefresh,
}) {
  const [form, setForm] = useState(defaultForm);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const isManagerRole = currentUser?.role === 'manager';
  const totalAnnouncements = rows.length;
  const latestAnnouncement = rows[0] || null;

  const tableRows = useMemo(
    () =>
      rows.map((row) => ({
        ...row,
        titlePreview: trimText(row.title),
        messagePreview: trimText(row.message) || 'No message',
        canManage: !isManagerRole || row.createdByUserId === currentUser?.id,
      })),
    [currentUser?.id, isManagerRole, rows]
  );

  const columns = useMemo(
    () => [
      {
        key: 'titlePreview',
        header: 'Title',
      },
      {
        key: 'messagePreview',
        header: 'Message',
        cell: (row) => (
          <div className="max-w-[420px] whitespace-pre-wrap break-words text-slate-700">
            {row.messagePreview}
          </div>
        ),
      },
      {
        key: 'createdAt',
        header: 'Published',
        cell: (row) => (
          <span className="text-slate-600">{formatDateTime(row.createdAt)}</span>
        ),
      },
      {
        key: '__actions',
        header: 'Actions',
        cell: (row) => (
          <div className="flex gap-2">
            {row.canManage ? (
              <>
                <button
                  className="btn-secondary !px-3 !py-1 text-xs"
                  onClick={() => {
                    setEditingId(row.id);
                    setForm({
                      title: trimText(row.title),
                      message: trimText(row.message),
                    });
                    setMessage('');
                    setError('');
                  }}
                >
                  Edit
                </button>
                <button
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700"
                  onClick={async () => {
                    if (!window.confirm('Delete this announcement?')) return;
                    try {
                      await onDelete(row.id);
                      setMessage('Announcement deleted.');
                    } catch (err) {
                      setError(err.message || 'Failed to delete announcement.');
                    }
                  }}
                >
                  Delete
                </button>
              </>
            ) : (
              <span className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-500">
                HR/Admin post
              </span>
            )}
          </div>
        ),
      },
    ],
    [onDelete]
  );

  async function submit(event) {
    event.preventDefault();
    if (!onCreate || !onUpdate) return;

    const payload = {
      title: trimText(form.title),
      message: trimText(form.message),
    };

    if (!payload.title) {
      setError('Title is required.');
      setMessage('');
      return;
    }

    setSaving(true);
    setError('');
    setMessage('');

    try {
      if (editingId) {
        await onUpdate(editingId, payload);
        setMessage('Announcement updated and published to staff feed.');
      } else {
        await onCreate(payload);
        setMessage('Announcement published to staff dashboard and notifications.');
      }
      setForm(defaultForm);
      setEditingId(null);
    } catch (err) {
      setError(err.message || 'Failed to save announcement.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-2xl">
        <div className="flex flex-col gap-4 bg-gradient-to-r from-cyan-900 via-cyan-700 to-cyan-600 p-6 text-white md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight md:text-2xl">Announcement Management</h2>
            <p className="mt-2 text-sm text-cyan-50 md:text-base">
              Publish updates, monitor staff communication, and keep everyone aligned in SmartOffice.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              className="rounded-xl border border-cyan-300/50 bg-cyan-400/20 px-5 py-2.5 text-base font-semibold text-white transition hover:bg-cyan-300/30"
              type="button"
              onClick={() => onRefresh?.()}
            >
              Refresh
            </button>
            <button
              className="rounded-xl border border-cyan-300/50 bg-cyan-400/20 px-5 py-2.5 text-base font-semibold text-white transition hover:bg-cyan-300/30"
              type="button"
              onClick={() => {
                setEditingId(null);
                setForm(defaultForm);
                setError('');
                setMessage('');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            >
              + Create Announcement
            </button>
          </div>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <div className="card p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Total Announcements</p>
          <p className="mt-2 text-3xl font-semibold text-slate-900">{totalAnnouncements}</p>
          <p className="mt-1 text-xs text-slate-500">Visible to staff in SmartOffice app.</p>
        </div>
        <div className="card p-4 md:col-span-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Latest Published</p>
          {latestAnnouncement ? (
            <>
              <p className="mt-2 text-lg font-extrabold text-slate-900">{latestAnnouncement.title}</p>
              <p className="mt-1 line-clamp-2 whitespace-pre-wrap text-sm text-slate-600">
                {trimText(latestAnnouncement.message) || 'No message'}
              </p>
              <p className="mt-2 text-xs text-slate-500">{formatDateTime(latestAnnouncement.createdAt)}</p>
            </>
          ) : (
            <p className="mt-3 text-sm text-slate-500">No announcement published yet.</p>
          )}
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <div className="card p-4">
          <h3 className="text-xl font-semibold text-slate-900">
            {editingId ? 'Edit Announcement' : 'Create Announcement'}
          </h3>
          <p className="mt-1 text-sm text-slate-600">
            Publishing here makes the update visible to staff in dashboard and notifications.
          </p>

          <form className="mt-4 space-y-3" onSubmit={submit}>
            <input
              className="input"
              placeholder="Announcement title"
              value={form.title}
              maxLength={180}
              required
              onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
            />
            <textarea
              className="input min-h-[130px] resize-y"
              placeholder="Write clear details for staff..."
              value={form.message}
              onChange={(e) => setForm((prev) => ({ ...prev, message: e.target.value }))}
            />

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Preview</p>
              <p className="mt-2 font-bold text-slate-800">
                {trimText(form.title) || 'Announcement title'}
              </p>
              <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">
                {trimText(form.message) || 'Announcement message will appear here.'}
              </p>
            </div>

            {error ? <p className="text-sm font-semibold text-rose-600">{error}</p> : null}
            {message ? <p className="text-sm font-semibold text-emerald-700">{message}</p> : null}

            <div className="flex gap-2">
              <button className="btn-primary flex-1" type="submit" disabled={saving}>
                {saving ? 'Saving...' : editingId ? 'Update Announcement' : 'Publish Announcement'}
              </button>
              {editingId ? (
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    setEditingId(null);
                    setForm(defaultForm);
                    setError('');
                    setMessage('');
                  }}
                >
                  Cancel
                </button>
              ) : null}
            </div>
          </form>
        </div>

        <div className="card p-4">
          <h3 className="text-xl font-semibold text-slate-900">Announcement Feed</h3>
          <p className="mt-1 text-sm text-slate-600">Recent announcements in staff display order.</p>
          <div className="mt-3">
            <DataTable rows={tableRows} columns={columns} loading={loading} />
          </div>
        </div>
      </div>
    </div>
  );
}
