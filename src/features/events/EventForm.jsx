import { useState } from 'react';
import Field from '../../components/Field';
import { toManilaInput, fromManilaInput } from '../../shared/dateTime';

export default function EventForm({ initial, organizations, rooms, onSubmit, onCancel, busy }) {
  const [values, setValues] = useState({
    title: '',
    description: '',
    organizationId: organizations[0]?.id || '',
    roomId: '',
    expectedParticipants: '',
    ...initial,
    startsAt: toManilaInput(initial.startsAt),
    endsAt: toManilaInput(initial.endsAt),
  });
  const input = (name) => ({
    value: values[name],
    onChange: (event) => setValues({ ...values, [name]: event.target.value }),
  });
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit({
          ...values,
          startsAt: fromManilaInput(values.startsAt),
          endsAt: fromManilaInput(values.endsAt),
        });
      }}
    >
      <div className="form-grid">
        <Field label="Event title" required maxLength={160} {...input('title')} />
        <Field label="Organizing organization">
          <select required disabled={Boolean(initial.id)} {...input('organizationId')}>
            <option value="">Select organization</option>
            {organizations.map((organization) => (
              <option key={organization.id} value={organization.id}>
                {organization.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Room / venue">
          <select required {...input('roomId')}>
            <option value="">Select room</option>
            {rooms.map((room) => (
              <option key={room.id} value={room.id}>
                {room.name} · {room.capacity} people
              </option>
            ))}
          </select>
        </Field>
        <Field
          label="Expected participants"
          type="number"
          min="1"
          step="1"
          required
          {...input('expectedParticipants')}
        />
        <Field
          label="Start (Philippine time)"
          type="datetime-local"
          required
          {...input('startsAt')}
        />
        <Field label="End (Philippine time)" type="datetime-local" required {...input('endsAt')} />
        <Field label="Description">
          <textarea required maxLength={2000} {...input('description')} />
        </Field>
      </div>
      <p className="muted">
        Saving returns this event to draft and resets room approval. Submit it again when ready.
      </p>
      <div className="form-actions">
        <button disabled={busy}>{busy ? 'Saving…' : 'Save draft'}</button>
        <button className="secondary" type="button" onClick={onCancel} disabled={busy}>
          Cancel
        </button>
      </div>
    </form>
  );
}
