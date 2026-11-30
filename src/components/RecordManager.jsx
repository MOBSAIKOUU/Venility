import { useState } from 'react';
import useRecords from '../shared/useRecords';
import { readableError } from '../shared/errors';
import ErrorMessage from './ErrorMessage';
import LoadingMessage from './LoadingMessage';
import Section from './Section';
import StatusBadge from './StatusBadge';

// A small shared shell; organization and room forms remain feature-specific.
export default function RecordManager({
  title,
  subtitle,
  load,
  dependencies,
  create,
  save,
  archive,
  remove,
  editable,
  canCreate = editable,
  Form,
  columns,
}) {
  const records = useRecords(load, dependencies);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(values) {
    setBusy(true);
    setError('');
    try {
      if (editing.id) await save(editing.id, values);
      else await create(values);
      setEditing(null);
      records.reload();
    } catch (reason) {
      setError(readableError(reason));
    } finally {
      setBusy(false);
    }
  }
  async function archiveRecord(record) {
    if (!window.confirm(`Archive ${record.name}? Its history will be preserved.`)) return;
    setBusy(true);
    setError('');
    try {
      await archive(record.id);
      records.reload();
    } catch (reason) {
      setError(readableError(reason));
    } finally {
      setBusy(false);
    }
  }
  async function deleteRecord(record) {
    if (!window.confirm(`Permanently delete unused record “${record.name}”?`)) return;
    setBusy(true);
    setError('');
    try {
      await remove(record.id);
      records.reload();
    } catch (reason) {
      setError(readableError(reason));
    } finally {
      setBusy(false);
    }
  }
  const visible = records.data.filter((record) =>
    `${record.name} ${record.acronym || ''} ${record.building || ''}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  return (
    <Section
      title={title}
      subtitle={subtitle}
      action={
        canCreate && (
          <button
            onClick={() => {
              setError('');
              setEditing({});
            }}
          >
            Add {title === 'Rooms & facilities' ? 'room' : 'organization'}
          </button>
        )
      }
    >
      <ErrorMessage>{error || records.error}</ErrorMessage>
      {editing && (
        <div className="panel form-panel">
          <h3>{editing.id ? 'Edit record' : 'Create record'}</h3>
          <Form
            key={editing.id || 'new'}
            initial={editing}
            busy={busy}
            onSubmit={submit}
            onCancel={() => setEditing(null)}
          />
        </div>
      )}
      <label className="search">
        <span className="sr-only">Search {title}</span>
        <input
          type="search"
          placeholder={`Search ${title.toLowerCase()}…`}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </label>
      {records.loading ? (
        <LoadingMessage />
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                {columns.map((column) => (
                  <th key={column.label}>{column.label}</th>
                ))}
                <th>Status</th>
                {editable && <th>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {visible.map((record) => (
                <tr key={record.id}>
                  <td>
                    <strong>{record.name}</strong>
                    {record.acronym && <small>{record.acronym}</small>}
                  </td>
                  {columns.map((column) => (
                    <td key={column.label}>{column.render(record)}</td>
                  ))}
                  <td>
                    <StatusBadge status={record.status} />
                  </td>
                  {editable && (
                    <td>
                      <div className="row-actions">
                        <button
                          className="text-button"
                          disabled={busy}
                          onClick={() => {
                            setError('');
                            setEditing(record);
                          }}
                        >
                          Edit
                        </button>
                        {archive && (
                          <button
                            className="text-button danger"
                            disabled={busy}
                            onClick={() => archiveRecord(record)}
                          >
                            Archive
                          </button>
                        )}
                        {remove && record.used === false && (
                          <button
                            className="text-button danger"
                            disabled={busy}
                            onClick={() => deleteRecord(record)}
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          {!visible.length && (
            <p className="empty">
              No records found.{' '}
              {canCreate
                ? 'Add your first record to get started.'
                : 'Records will appear here when available.'}
            </p>
          )}
        </div>
      )}
    </Section>
  );
}
