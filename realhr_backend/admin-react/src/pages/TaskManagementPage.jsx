import { useEffect, useMemo, useState } from 'react';

const emptyForm = {
  id: '',
  departmentId: '',
  assigneeUserId: '',
  reviewerUserId: '',
  title: '',
  description: '',
  priority: 'Medium',
  dueAt: '',
  checklistItems: [],
  taskAttachmentName: '',
  taskAttachmentData: '',
  taskAttachmentMimeType: '',
  requiresSubmissionAttachment: false,
  clearTaskAttachment: false,
};

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const [, base64 = ''] = result.split(',');
      resolve({
        name: file.name || '',
        data: base64,
        mimeType: file.type || 'application/octet-stream',
      });
    };
    reader.onerror = () => reject(new Error('Unable to read selected file.'));
    reader.readAsDataURL(file);
  });
}

function downloadBase64File(name, data, mimeType) {
  if (!name || !data) return;
  const byteCharacters = atob(data);
  const byteNumbers = new Array(byteCharacters.length);
  for (let index = 0; index < byteCharacters.length; index += 1) {
    byteNumbers[index] = byteCharacters.charCodeAt(index);
  }
  const blob = new Blob([new Uint8Array(byteNumbers)], {
    type: mimeType || 'application/octet-stream',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function toInputDateTime(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const shifted = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return shifted.toISOString().slice(0, 16);
}

function formatDateTime(value) {
  if (!value) return 'No deadline';
  return new Date(value).toLocaleString();
}

function statusTone(status) {
  return {
    'To Do': 'bg-slate-100 text-slate-700 border-slate-200',
    'In Progress': 'bg-sky-100 text-sky-700 border-sky-200',
    Submitted: 'bg-amber-100 text-amber-700 border-amber-200',
    Completed: 'bg-emerald-100 text-emerald-700 border-emerald-200',
    Cancelled: 'bg-rose-100 text-rose-700 border-rose-200',
  }[String(status || 'To Do')] || 'bg-slate-100 text-slate-700 border-slate-200';
}

function priorityTone(priority) {
  return {
    Low: 'bg-emerald-50 text-emerald-700',
    Medium: 'bg-slate-100 text-slate-700',
    High: 'bg-orange-50 text-orange-700',
    Critical: 'bg-rose-50 text-rose-700',
  }[String(priority || 'Medium')] || 'bg-slate-100 text-slate-700';
}

function MetricStripItem({ label, value, helper, tone }) {
  return (
    <div className={`rounded-2xl border px-4 py-4 ${tone}`}>
      <p className="text-[11px] font-semibold uppercase tracking-[0.22em] opacity-75">{label}</p>
      <p className="mt-2 text-3xl font-semibold">{value}</p>
      {helper ? <p className="mt-1 text-xs opacity-70">{helper}</p> : null}
    </div>
  );
}

function StatusBadge({ status }) {
  return (
    <span className={`rounded-full border px-3 py-1 text-xs font-bold ${statusTone(status)}`}>
      {status}
    </span>
  );
}

function FilterModal({ open, filters, departments, users, onChange, onApply, onClear, onClose }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/40 p-4 backdrop-blur-sm">
      <div className="card w-full max-w-3xl p-5">
        <div className="mb-4 flex items-center justify-between">
          <h4 className="text-xl font-semibold text-slate-900">Task Filters</h4>
          <button className="btn-secondary" onClick={onClose}>Close</button>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <select
            className="input"
            value={filters.departmentId || ''}
            onChange={(e) => onChange((prev) => ({ ...prev, departmentId: e.target.value }))}
          >
            <option value="">All Departments</option>
            {departments.map((department) => (
              <option key={department.id} value={department.id}>{department.name}</option>
            ))}
          </select>
          <select
            className="input"
            value={filters.assigneeUserId || ''}
            onChange={(e) => onChange((prev) => ({ ...prev, assigneeUserId: e.target.value }))}
          >
            <option value="">All Assignees</option>
            {users.map((item) => (
              <option key={item.id} value={item.id}>{item.fullName}</option>
            ))}
          </select>
          <select
            className="input"
            value={filters.creatorUserId || ''}
            onChange={(e) => onChange((prev) => ({ ...prev, creatorUserId: e.target.value }))}
          >
            <option value="">All Creators</option>
            {users.map((item) => (
              <option key={item.id} value={item.id}>{item.fullName}</option>
            ))}
          </select>
          <select
            className="input"
            value={filters.priority || ''}
            onChange={(e) => onChange((prev) => ({ ...prev, priority: e.target.value }))}
          >
            <option value="">All Priorities</option>
            {['Low', 'Medium', 'High', 'Critical'].map((value) => (
              <option key={value} value={value}>{value}</option>
            ))}
          </select>
          <select
            className="input"
            value={filters.status || ''}
            onChange={(e) => onChange((prev) => ({ ...prev, status: e.target.value }))}
          >
            <option value="">All Status</option>
            {['To Do', 'In Progress', 'Submitted', 'Completed', 'Cancelled'].map((value) => (
              <option key={value} value={value}>{value}</option>
            ))}
          </select>
          <label className="flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700">
            <input
              type="checkbox"
              checked={Boolean(filters.overdue)}
              onChange={(e) => onChange((prev) => ({ ...prev, overdue: e.target.checked }))}
            />
            Overdue Only
          </label>
          <input
            className="input"
            type="date"
            value={filters.fromDate || ''}
            onChange={(e) => onChange((prev) => ({ ...prev, fromDate: e.target.value }))}
          />
          <input
            className="input"
            type="date"
            value={filters.toDate || ''}
            onChange={(e) => onChange((prev) => ({ ...prev, toDate: e.target.value }))}
          />
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button className="btn-primary" onClick={onApply}>Apply Filters</button>
          <button className="btn-secondary" onClick={onClear}>Clear</button>
        </div>
      </div>
    </div>
  );
}

function TaskFormModal({ open, departments, users, form, setForm, saving, onClose, onSubmit }) {
  if (!open) return null;
  const selectedDepartmentName =
    departments.find((department) => String(department.id) === String(form.departmentId))?.name || '';
  const scopedUsers = users.filter((user) => {
    if (!form.departmentId) return true;
    const sameDepartmentId = String(user.departmentId || '') === String(form.departmentId);
    const sameDepartmentName =
      selectedDepartmentName &&
      String(user.department || '').trim().toLowerCase() === selectedDepartmentName.trim().toLowerCase();
    return sameDepartmentId || sameDepartmentName;
  });
  const assigneeUsers = scopedUsers
    .filter((user) =>
      ['employee', 'manager', 'department_manager'].includes(String(user.role || '').toLowerCase())
    )
    .sort((left, right) => {
      const leftRole = String(left.role || '').toLowerCase();
      const rightRole = String(right.role || '').toLowerCase();
      const leftOrder = leftRole.includes('manager') ? 0 : 1;
      const rightOrder = rightRole.includes('manager') ? 0 : 1;
      if (leftOrder !== rightOrder) return leftOrder - rightOrder;
      return String(left.fullName || '').localeCompare(String(right.fullName || ''));
    });

  function updateChecklist(index, value) {
    setForm((prev) => ({
      ...prev,
      checklistItems: prev.checklistItems.map((item, itemIndex) =>
        itemIndex === index ? { ...item, title: value } : item
      ),
    }));
  }

  async function handleTaskAttachmentChange(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const attachment = await fileToBase64(file);
    setForm((prev) => ({
      ...prev,
      taskAttachmentName: attachment.name,
      taskAttachmentData: attachment.data,
      taskAttachmentMimeType: attachment.mimeType,
      clearTaskAttachment: false,
    }));
    event.target.value = '';
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/40 p-4 backdrop-blur-sm">
      <div className="card max-h-[90vh] w-full max-w-4xl overflow-y-auto p-5">
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h3 className="text-2xl font-semibold text-slate-900">
              {form.id ? 'Edit Task' : 'Create Task'}
            </h3>
            <p className="text-sm text-slate-500">
              Assign work, attach instructions, and set a clean review handoff.
            </p>
          </div>
          <button className="btn-secondary" onClick={onClose}>Close</button>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <select
            className="input"
            value={form.departmentId}
            onChange={(e) =>
              setForm((prev) => ({
                ...prev,
                departmentId: e.target.value,
                assigneeUserId: '',
                reviewerUserId: '',
              }))
            }
          >
            <option value="">Select Department</option>
            {departments.map((department) => (
              <option key={department.id} value={department.id}>{department.name}</option>
            ))}
          </select>
          <input
            className="input"
            placeholder="Task Title"
            value={form.title}
            onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
          />
          <textarea
            className="input min-h-28 md:col-span-2"
            placeholder="Task description, expected output, and context"
            value={form.description}
            onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
          />
          <select
            className="input"
            value={form.assigneeUserId}
            onChange={(e) => setForm((prev) => ({ ...prev, assigneeUserId: e.target.value }))}
          >
            <option value="">Assign To</option>
            {assigneeUsers.map((user) => (
              <option key={user.id} value={user.id}>
                {user.fullName} ({String(user.role || 'employee').replace('_', ' ')})
              </option>
            ))}
          </select>
          <select
            className="input"
            value={form.reviewerUserId}
            onChange={(e) => setForm((prev) => ({ ...prev, reviewerUserId: e.target.value }))}
          >
            <option value="">Reviewer (defaults to creator)</option>
            {scopedUsers
              .filter((user) =>
                ['manager', 'hr_manager', 'super_admin', 'department_manager'].includes(
                  String(user.role || '').toLowerCase()
                )
              )
              .map((user) => (
                <option key={user.id} value={user.id}>{user.fullName}</option>
              ))}
          </select>
          <select
            className="input"
            value={form.priority}
            onChange={(e) => setForm((prev) => ({ ...prev, priority: e.target.value }))}
          >
            {['Low', 'Medium', 'High', 'Critical'].map((value) => (
              <option key={value} value={value}>{value}</option>
            ))}
          </select>
          <input
            className="input"
            type="datetime-local"
            value={form.dueAt}
            onChange={(e) => setForm((prev) => ({ ...prev, dueAt: e.target.value }))}
          />
        </div>

        <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 className="text-lg font-semibold text-slate-900">Attachment</h4>
              <p className="text-sm text-slate-500">
                Optional brief, design file, SOP, or requirement document.
              </p>
            </div>
            <label className="btn-secondary cursor-pointer">
              Attach File
              <input type="file" className="hidden" onChange={handleTaskAttachmentChange} />
            </label>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-slate-600">
            <span className="rounded-full bg-white px-3 py-2 shadow-sm">
              {form.taskAttachmentName || 'No task file attached'}
            </span>
            {form.taskAttachmentName ? (
              <button
                className="btn-secondary"
                onClick={() =>
                  setForm((prev) => ({
                    ...prev,
                    taskAttachmentName: '',
                    taskAttachmentData: '',
                    taskAttachmentMimeType: '',
                    clearTaskAttachment: true,
                  }))
                }
              >
                Remove File
              </button>
            ) : null}
          </div>
          <label className="mt-4 flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm font-medium text-slate-700">
            <input
              type="checkbox"
              checked={Boolean(form.requiresSubmissionAttachment)}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  requiresSubmissionAttachment: e.target.checked,
                }))
              }
            />
            Require assignee to upload a supporting file at submission time
          </label>
        </div>

        <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h4 className="text-lg font-semibold text-slate-900">Checklist</h4>
              <p className="text-sm text-slate-500">Optional. Add milestones only if the task needs them.</p>
            </div>
            <button
              className="btn-secondary"
              onClick={() =>
                setForm((prev) => ({
                  ...prev,
                  checklistItems: [...prev.checklistItems, { title: '' }],
                }))
              }
            >
              + Item
            </button>
          </div>
          <div className="space-y-2">
            {!form.checklistItems.length ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-4 py-5 text-sm text-slate-500">
                No checklist added. You can create the task directly.
              </div>
            ) : null}
            {form.checklistItems.map((item, index) => (
              <div key={`${index}-${item.title}`} className="flex gap-2">
                <input
                  className="input"
                  placeholder={`Checklist item ${index + 1}`}
                  value={item.title}
                  onChange={(e) => updateChecklist(index, e.target.value)}
                />
                <button
                  className="btn-secondary"
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      checklistItems: prev.checklistItems.filter((_, itemIndex) => itemIndex !== index),
                    }))
                  }
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3">
          <button className="btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn-primary" onClick={onSubmit} disabled={saving}>
            {saving ? 'Saving...' : form.id ? 'Save Task' : 'Create Task'}
          </button>
        </div>
      </div>
    </div>
  );
}

function ReviewModal({ open, row, saving, onClose, onSubmit }) {
  const [action, setAction] = useState('complete');
  const [qualityRating, setQualityRating] = useState('5');
  const [qualityFeedback, setQualityFeedback] = useState('');

  useEffect(() => {
    if (open) {
      setAction('complete');
      setQualityRating('5');
      setQualityFeedback('');
    }
  }, [open]);

  if (!open || !row) return null;

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/40 p-4 backdrop-blur-sm">
      <div className="card w-full max-w-lg p-5">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="text-xl font-semibold text-slate-900">Review Task</h3>
            <p className="text-sm text-slate-500">{row.title}</p>
          </div>
          <button className="btn-secondary" onClick={onClose}>Close</button>
        </div>
        <div className="space-y-3">
          <select className="input" value={action} onChange={(e) => setAction(e.target.value)}>
            <option value="complete">Complete Task</option>
            <option value="cancel">Cancel Task</option>
          </select>
          <input
            className="input"
            type="number"
            min="1"
            max="5"
            value={qualityRating}
            onChange={(e) => setQualityRating(e.target.value)}
            disabled={action !== 'complete'}
            placeholder="Quality rating (1-5)"
          />
          <textarea
            className="input min-h-28"
            value={qualityFeedback}
            onChange={(e) => setQualityFeedback(e.target.value)}
            placeholder="Reviewer comments"
          />
          <button
            className="btn-primary w-full"
            onClick={() =>
              onSubmit({
                action,
                qualityRating: action === 'complete' ? Number(qualityRating) : null,
                qualityFeedback,
              })
            }
            disabled={saving}
          >
            {saving ? 'Saving...' : 'Submit Review'}
          </button>
        </div>
      </div>
    </div>
  );
}

function TaskDetailDrawer({ open, row, user, onClose, onEdit, onReview, onDelete }) {
  const canDelete = row && user && row.creatorUserId === user.id;
  const canReview =
    row &&
    row.status === 'Submitted' &&
    user &&
    [row.creatorUserId, row.reviewerUserId].includes(user.id);

  return (
    <div className={`fixed inset-0 z-40 ${open ? '' : 'pointer-events-none'}`}>
      <div
        className={`absolute inset-0 bg-slate-900/35 transition-opacity duration-300 ${
          open ? 'opacity-100' : 'opacity-0'
        }`}
        onClick={onClose}
      />
      <aside
        className={`absolute right-0 top-0 h-full min-w-[520px] max-w-[50vw] overflow-y-auto border-l border-slate-200 bg-white shadow-2xl transition-transform duration-300 ${
          open ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        {!row ? null : (
          <div className="flex min-h-full flex-col">
            <div className="sticky top-0 z-10 border-b border-slate-200 bg-white px-6 py-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <StatusBadge status={row.status} />
                    <span className={`rounded-full px-3 py-1 text-xs font-semibold ${priorityTone(row.priority)}`}>
                      {row.priority}
                    </span>
                    {row.requiresSubmissionAttachment ? (
                      <span className="rounded-full bg-violet-100 px-3 py-1 text-xs font-semibold text-violet-700">
                        Attachment Required
                      </span>
                    ) : null}
                  </div>
                  <h3 className="text-2xl font-bold text-slate-900">{row.title}</h3>
                  <p className="mt-1 text-sm text-slate-500">
                    {row.departmentName || 'Unassigned Department'} • Assignee: {row.assigneeName || 'N/A'}
                  </p>
                </div>
                <button className="btn-secondary" onClick={onClose}>Close</button>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <button className="btn-secondary" onClick={onEdit}>Edit</button>
                {canReview ? (
                  <button className="btn-primary" onClick={onReview}>Review</button>
                ) : null}
                {canDelete ? (
                  <button className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 font-semibold text-rose-700" onClick={onDelete}>
                    Delete
                  </button>
                ) : null}
              </div>
            </div>

            <div className="space-y-5 px-6 py-5">
              <section className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <h4 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Description</h4>
                <p className="mt-2 text-sm leading-6 text-slate-700">
                  {row.description || 'No description added.'}
                </p>
                <div className="mt-4 grid gap-3 md:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 bg-white p-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Reviewer</p>
                    <p className="mt-1 font-semibold text-slate-800">{row.reviewerName || 'Creator default'}</p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Due</p>
                    <p className="mt-1 font-semibold text-slate-800">{formatDateTime(row.dueAt)}</p>
                  </div>
                </div>
              </section>

              <section className="rounded-2xl border border-slate-200 p-4">
                <div className="mb-2 flex items-center justify-between">
                  <h4 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Progress</h4>
                  <span className="text-sm font-semibold text-slate-700">{row.progressPercent || 0}%</span>
                </div>
                <div className="h-2 rounded-full bg-slate-100">
                  <div
                    className="h-2 rounded-full bg-gradient-to-r from-brand-700 to-brand-500"
                    style={{ width: `${Math.max(0, Math.min(100, row.progressPercent || 0))}%` }}
                  />
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  Checklist {row.checklistCompleted || 0}/{row.checklistTotal || 0}
                </p>
              </section>

              <section className="rounded-2xl border border-slate-200 p-4">
                <h4 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Checklist</h4>
                {row.checklist?.length ? (
                  <div className="mt-3 space-y-2">
                    {row.checklist.map((item) => (
                      <div key={item.id} className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2">
                        <span className={`h-2.5 w-2.5 rounded-full ${item.isDone ? 'bg-emerald-500' : 'bg-slate-300'}`} />
                        <span className={`text-sm ${item.isDone ? 'text-slate-700' : 'text-slate-500'}`}>{item.title}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-2 text-sm text-slate-500">No checklist items.</p>
                )}
              </section>

              <section className="rounded-2xl border border-slate-200 p-4">
                <h4 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Files and Review</h4>
                <div className="mt-3 space-y-2 text-sm">
                  <p className="text-slate-700">
                    Task File: {row.taskAttachmentName || 'Not attached'}
                    {row.taskAttachmentData && row.taskAttachmentName ? (
                      <button
                        className="ml-2 text-brand-700 underline"
                        onClick={() =>
                          downloadBase64File(
                            row.taskAttachmentName,
                            row.taskAttachmentData,
                            row.taskAttachmentMimeType
                          )
                        }
                      >
                        Download
                      </button>
                    ) : null}
                  </p>
                  <p className="text-slate-700">Submission: {row.submissionNote || 'Not submitted yet'}</p>
                  <p className="text-slate-700">
                    Submission File: {row.submissionAttachmentName || 'Not attached'}
                    {row.submissionAttachmentData && row.submissionAttachmentName ? (
                      <button
                        className="ml-2 text-brand-700 underline"
                        onClick={() =>
                          downloadBase64File(
                            row.submissionAttachmentName,
                            row.submissionAttachmentData,
                            row.submissionAttachmentMimeType
                          )
                        }
                      >
                        Download
                      </button>
                    ) : null}
                  </p>
                  <p className="text-slate-700">Submitted At: {formatDateTime(row.submittedAt)}</p>
                  <p className="text-slate-700">Completed At: {formatDateTime(row.completedAt)}</p>
                  <p className="text-slate-700">Quality Rating: {row.qualityRating || '-'}</p>
                  <p className="text-slate-700">Quality Feedback: {row.qualityFeedback || '-'}</p>
                </div>
              </section>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}

export default function TaskManagementPage({
  user,
  rows,
  metrics,
  departments,
  users,
  loading,
  filters,
  onFilterChange,
  onApplyFilters,
  onClearFilters,
  onRefresh,
  onCreate,
  onUpdate,
  onDelete,
  onLoadDetail,
  onReview,
}) {
  const [showFilterModal, setShowFilterModal] = useState(false);
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [activeTaskId, setActiveTaskId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [localFilters, setLocalFilters] = useState(filters);

  useEffect(() => {
    setLocalFilters(filters);
  }, [filters]);

  const workload = useMemo(() => {
    if (metrics?.workloadByAssignee?.length) return metrics.workloadByAssignee;
    if (!rows?.length) return [];
    const now = new Date();
    const map = new Map();
    rows.forEach((row) => {
      const key = row.assigneeUserId || row.assigneeName;
      if (!key) return;
      const existing = map.get(key) || {
        userId: row.assigneeUserId || key,
        fullName:
          row.assigneeName ||
          users.find((u) => u.id === row.assigneeUserId)?.fullName ||
          'Unknown',
        activeTasks: 0,
        overdueTasks: 0,
      };
      const status = String(row.status || '').toLowerCase();
      const isDone = status === 'completed' || status === 'cancelled';
      if (!isDone) {
        existing.activeTasks += 1;
        if (row.dueAt) {
          const due = new Date(row.dueAt);
          if (due < now) existing.overdueTasks += 1;
        }
      }
      map.set(key, existing);
    });
    return Array.from(map.values()).sort((a, b) => b.activeTasks - a.activeTasks);
  }, [metrics, rows, users]);

  async function openDetail(taskId) {
    setActiveTaskId(taskId);
    const task = await onLoadDetail(taskId);
    setDetail(task);
  }

  function closeDetail() {
    setActiveTaskId(null);
    setDetail(null);
  }

  function openCreate() {
    setForm(emptyForm);
    setShowTaskModal(true);
  }

  function openEdit(row) {
    setForm({
      id: row.id,
      departmentId: row.departmentId || '',
      assigneeUserId: row.assigneeUserId || '',
      reviewerUserId: row.reviewerUserId || '',
      title: row.title || '',
      description: row.description || '',
      priority: row.priority || 'Medium',
      dueAt: toInputDateTime(row.dueAt),
      checklistItems: (row.checklist || []).map((item) => ({ id: item.id, title: item.title })),
      taskAttachmentName: row.taskAttachmentName || '',
      taskAttachmentData: '',
      taskAttachmentMimeType: row.taskAttachmentMimeType || '',
      requiresSubmissionAttachment: Boolean(row.requiresSubmissionAttachment),
      clearTaskAttachment: false,
    });
    setShowTaskModal(true);
  }

  async function saveTask() {
    setSaving(true);
    try {
      const payload = {
        departmentId: form.departmentId || null,
        assigneeUserId: form.assigneeUserId || null,
        reviewerUserId: form.reviewerUserId || null,
        title: form.title,
        description: form.description,
        priority: form.priority,
        dueAt: form.dueAt || null,
        checklistItems: (form.checklistItems || []).map((item) => item.title).filter(Boolean),
        taskAttachmentName: form.taskAttachmentName || null,
        taskAttachmentData: form.taskAttachmentData || null,
        taskAttachmentMimeType: form.taskAttachmentMimeType || null,
        requiresSubmissionAttachment: Boolean(form.requiresSubmissionAttachment),
        clearTaskAttachment: Boolean(form.clearTaskAttachment),
      };
      if (form.id) {
        await onUpdate(form.id, payload);
      } else {
        await onCreate(payload);
      }
      setShowTaskModal(false);
      setForm(emptyForm);
      if (activeTaskId) {
        const updated = await onLoadDetail(activeTaskId);
        setDetail(updated);
      }
    } finally {
      setSaving(false);
    }
  }

  async function submitReview(payload) {
    if (!detail) return;
    setSaving(true);
    try {
      await onReview(detail.id, payload);
      setShowReviewModal(false);
      const updated = await onLoadDetail(detail.id);
      setDetail(updated);
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteTask(task) {
    if (!task) return;
    if (!window.confirm(`Delete task "${task.title}"? This cannot be undone.`)) return;
    setSaving(true);
    try {
      await onDelete(task.id);
      if (activeTaskId === task.id) {
        closeDetail();
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <div className="card overflow-hidden">
        <div className="bg-gradient-to-r from-brand-700 via-brand-600 to-brand-500 px-5 py-5 text-white">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-2xl font-semibold tracking-tight">Task Management</h3>
              <p className="mt-1 text-sm text-white/90">
                Plan delivery, track execution, and close work with quality review.
              </p>
            </div>
            <div className="flex gap-2">
              <button className="rounded-xl border border-white/35 bg-white/10 px-4 py-2 font-semibold text-white hover:bg-white/20" onClick={onRefresh}>
                Refresh
              </button>
              <button className="rounded-xl border border-white/35 bg-white/15 px-4 py-2 font-semibold text-white hover:bg-white/25" onClick={openCreate}>
                + Task
              </button>
            </div>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 p-4 lg:grid-cols-4">
          <MetricStripItem label="Total" value={metrics?.totalTasks ?? 0} tone="border-slate-200 bg-white text-slate-900 text-sm" />
          <MetricStripItem label="Open" value={(metrics?.toDoCount || 0) + (metrics?.inProgressCount || 0)} tone="border-sky-200 bg-sky-50 text-sky-900" />
          <MetricStripItem label="Submitted" value={metrics?.submittedCount || 0} tone="border-amber-200 bg-amber-50 text-amber-900" />
          <MetricStripItem label="Completed" value={metrics?.completedCount || 0} helper={`Overdue ${metrics?.overdueCount || 0}`} tone="border-emerald-200 bg-emerald-50 text-emerald-900" />
        </div>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[2fr_1fr]">
        <div className="card p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-md font-semibold text-slate-900">Task Directory</h4>
              <p className="text-sm text-slate-500">{rows.length} tasks from backend</p>
            </div>
            <button className="btn-secondary" onClick={() => setShowFilterModal(true)}>Filters</button>
          </div>
          {loading ? (
            <div className="rounded-2xl border border-slate-200 p-6 text-sm text-slate-500">Loading tasks...</div>
          ) : rows.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-slate-500">
              No tasks available for this filter.
            </div>
          ) : (
            <div className="space-y-3">
              {rows.map((row) => {
                const canDelete = row.creatorUserId === user?.id;
                const canReview =
                  row.status === 'Submitted' &&
                  [row.creatorUserId, row.reviewerUserId].includes(user?.id);
                return (
                  <article key={row.id} className="rounded-2xl border border-slate-200 bg-white px-4 py-4 transition hover:border-brand-200 hover:shadow-sm">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="max-w-[70ch]">
                        <div className="mb-2 flex flex-wrap items-center gap-2">
                          <h5 className="text-xl font-bold text-slate-900">{row.title}</h5>
                          <StatusBadge status={row.status} />
                          <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${priorityTone(row.priority)}`}>{row.priority}</span>
                          {row.requiresSubmissionAttachment ? (
                            <span className="rounded-full bg-violet-100 px-2.5 py-1 text-xs font-semibold text-violet-700">
                              Attachment Required
                            </span>
                          ) : null}
                        </div>
                        <p className="line-clamp-2 text-sm leading-6 text-slate-600">{row.description || 'No description'}</p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button className="btn-secondary !px-3 !py-1.5 text-sm" onClick={() => openDetail(row.id)}>View</button>
                        {row.status !== 'Completed' && row.status !== 'Cancelled' ? (
                          <button className="btn-secondary !px-3 !py-1.5 text-sm" onClick={() => openEdit(row)}>Edit</button>
                        ) : null}
                        {canReview ? (
                          <button
                            className="rounded-xl bg-gradient-to-r from-brand-700 to-brand-500 px-4 py-1.5 text-sm font-semibold text-white"
                            onClick={async () => {
                              await openDetail(row.id);
                              setShowReviewModal(true);
                            }}
                          >
                            Review
                          </button>
                        ) : null}
                        {canDelete ? (
                          <button
                            className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-sm font-semibold text-rose-700"
                            onClick={() => handleDeleteTask(row)}
                            disabled={saving}
                          >
                            Delete
                          </button>
                        ) : null}
                      </div>
                    </div>

                    <div className="mt-3 grid gap-2 text-sm text-slate-600 md:grid-cols-2 lg:grid-cols-4">
                      <p><span className="font-semibold text-slate-700">Department:</span> {row.departmentName || '-'}</p>
                      <p><span className="font-semibold text-slate-700">Assignee:</span> {row.assigneeName || '-'}</p>
                      <p><span className="font-semibold text-slate-700">Reviewer:</span> {row.reviewerName || '-'}</p>
                      <p><span className="font-semibold text-slate-700">Due:</span> {formatDateTime(row.dueAt)}</p>
                    </div>

                    <div className="mt-3">
                      <div className="mb-1 flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-500">
                        <span>Progress</span>
                        <span>{row.progressPercent || 0}%</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100">
                        <div
                          className="h-2 rounded-full bg-gradient-to-r from-brand-700 to-brand-500"
                          style={{ width: `${Math.max(0, Math.min(100, row.progressPercent || 0))}%` }}
                        />
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        <div className="card p-4">
          <h4 className="text-md font-semibold text-slate-900">Workload Snapshot</h4>
          <p className="mb-3 text-sm text-slate-500">Execution load by assignee.</p>
          {!workload.length ? (
            <div className="rounded-2xl border border-dashed border-slate-300 p-6 text-sm text-slate-500">
              No workload records yet.
            </div>
          ) : (
            <div className="space-y-2">
              {workload.slice(0, 8).map((item) => (
                <div key={item.userId} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-slate-900">{item.fullName}</p>
                      <p className="text-xs text-slate-500">
                        Active {item.activeTasks || 0} • Overdue {item.overdueTasks || 0}
                      </p>
                    </div>
                    <span className="rounded-full bg-slate-900 px-2 py-1 text-xs font-semibold text-white">
                      {item.activeTasks || 0}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <TaskDetailDrawer
        open={Boolean(activeTaskId && detail)}
        row={detail}
        user={user}
        onClose={closeDetail}
        onEdit={() => openEdit(detail)}
        onReview={() => setShowReviewModal(true)}
        onDelete={() => handleDeleteTask(detail)}
      />

      <FilterModal
        open={showFilterModal}
        filters={localFilters}
        departments={departments}
        users={users}
        onChange={setLocalFilters}
        onApply={() => {
          onApplyFilters(localFilters);
          onFilterChange(localFilters);
          setShowFilterModal(false);
        }}
        onClear={() => {
          const reset = {
            departmentId: '',
            assigneeUserId: '',
            creatorUserId: '',
            priority: '',
            status: '',
            fromDate: '',
            toDate: '',
            overdue: false,
            submitted: false,
          };
          setLocalFilters(reset);
          onClearFilters(reset);
          setShowFilterModal(false);
        }}
        onClose={() => setShowFilterModal(false)}
      />

      <TaskFormModal
        open={showTaskModal}
        departments={departments}
        users={users}
        form={form}
        setForm={setForm}
        saving={saving}
        onClose={() => setShowTaskModal(false)}
        onSubmit={saveTask}
      />

      <ReviewModal
        open={showReviewModal}
        row={detail}
        saving={saving}
        onClose={() => setShowReviewModal(false)}
        onSubmit={submitReview}
      />
    </div>
  );
}
