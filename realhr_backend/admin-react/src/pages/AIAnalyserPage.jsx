import { useMemo, useState } from 'react';

function formatTime(timestamp) {
  if (!timestamp) return '';
  return new Date(timestamp).toLocaleTimeString();
}

export default function AIAnalyserPage({ user, departments, onAsk, isLoading }) {
  const [question, setQuestion] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [messages, setMessages] = useState([]);

  const canSelectDepartment = user?.role !== 'manager';

  const addMessage = (entry) => {
    setMessages((prev) => [...prev, { id: `${Date.now()}-${Math.random()}`, ...entry }]);
  };

  async function submitQuestion() {
    const trimmed = question.trim();
    if (!trimmed) return;
    addMessage({ role: 'user', text: trimmed, createdAt: Date.now() });
    setQuestion('');
    try {
      const res = await onAsk(trimmed, {
        fromDate,
        toDate,
        departmentId: canSelectDepartment ? departmentId : undefined,
      });
      addMessage({
        role: 'assistant',
        text: res.answer || 'No answer returned.',
        sql: res.sql,
        rows: res.rowsPreview || [],
        createdAt: Date.now(),
      });
    } catch (error) {
      addMessage({
        role: 'assistant',
        text: error.message || 'Failed to run analysis.',
        createdAt: Date.now(),
      });
    }
  }

  const hasMessages = messages.length > 0;
  const availableDepartments = useMemo(() => departments || [], [departments]);

  return (
    <div className="space-y-4">
      <div className="card overflow-hidden">
        <div className="bg-gradient-to-r from-brand-700 to-brand-500 p-5 text-white">
          <h3 className="text-2xl font-semibold">AI Analyser</h3>
          <p className="mt-1 text-sm text-white/90">Ask analytical questions about your company. The AI answers using live database results.</p>
        </div>
        <div className="p-4">
          <div className="grid gap-3 md:grid-cols-3">
            <input className="input" type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
            <input className="input" type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
            <select
              className="input"
              value={departmentId}
              onChange={(e) => setDepartmentId(e.target.value)}
              disabled={!canSelectDepartment}
            >
              <option value="">All Departments</option>
              {availableDepartments.map((dept) => (
                <option key={dept.id} value={dept.id}>{dept.name}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="card flex min-h-[520px] flex-col p-0">
        <div className="border-b border-slate-200 px-4 py-3">
          <h4 className="text-lg font-semibold text-slate-900">Conversation</h4>
        </div>
        <div className="flex-1 overflow-auto px-4 py-3">
          {!hasMessages ? (
            <p className="text-sm text-slate-500">Ask a question to get started.</p>
          ) : (
            <div className="space-y-3">
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={`rounded-2xl border px-4 py-3 ${message.role === 'user' ? 'border-brand-200 bg-brand-50' : 'border-slate-200 bg-white'}`}
                >
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="font-semibold uppercase">{message.role === 'user' ? 'You' : 'AI'}</span>
                    <span>{formatTime(message.createdAt)}</span>
                  </div>
                  <p className="mt-2 text-sm text-slate-800 whitespace-pre-line">{message.text}</p>
                  {message.sql ? (
                    <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
                      <p className="font-semibold text-slate-700">SQL Used</p>
                      <code className="block whitespace-pre-wrap">{message.sql}</code>
                    </div>
                  ) : null}
                  {message.rows?.length ? (
                    <div className="mt-3 overflow-auto rounded-xl border border-slate-200">
                      <table className="min-w-full text-xs">
                        <thead className="bg-slate-50">
                          <tr>
                            {Object.keys(message.rows[0]).map((key) => (
                              <th key={key} className="px-3 py-2 text-left font-semibold text-slate-600">{key}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {message.rows.map((row, idx) => (
                            <tr key={idx} className="border-t border-slate-100">
                              {Object.keys(message.rows[0]).map((key) => (
                                <td key={key} className="px-3 py-2 text-slate-700">{String(row[key])}</td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="border-t border-slate-200 p-4">
          <div className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-3">
            <input
              className="flex-1 bg-transparent text-sm outline-none"
              placeholder="Ask a question like: How many late arrivals last month?"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  submitQuestion();
                }
              }}
            />
            <button className="btn-primary" onClick={submitQuestion} disabled={isLoading}>
              {isLoading ? 'Analysing...' : 'Ask'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
