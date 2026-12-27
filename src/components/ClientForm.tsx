import { Field } from '@/components/ui';

type ClientDefaults = {
  id?: string;
  name?: string | null;
  company_name?: string | null;
  contact_person?: string | null;
  phone?: string | null;
  email?: string | null;
  business_category?: string | null;
  contract_start?: string | null;
  contract_end?: string | null;
  monthly_value?: number | string | null;
  account_manager_id?: string | null;
  status?: string | null;
  notes?: string | null;
};

export default function ClientForm({
  action,
  defaults = {},
  people,
  labels
}: {
  action: (fd: FormData) => void | Promise<void>;
  defaults?: ClientDefaults;
  people: { id: string; full_name: string }[];
  labels: Record<string, string>;
}) {
  return (
    <form action={action} className="card space-y-4 p-5">
      {defaults.id ? <input type="hidden" name="client_id" value={defaults.id} /> : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={labels.name}>
          <input name="name" required defaultValue={defaults.name ?? ''} className="field" />
        </Field>
        <Field label={labels.company}>
          <input name="company_name" defaultValue={defaults.company_name ?? ''} className="field" />
        </Field>
        <Field label={labels.contact}>
          <input name="contact_person" defaultValue={defaults.contact_person ?? ''} className="field" />
        </Field>
        <Field label={labels.phone}>
          <input name="phone" dir="ltr" defaultValue={defaults.phone ?? ''} className="field" />
        </Field>
        <Field label={labels.email}>
          <input name="email" type="email" dir="ltr" defaultValue={defaults.email ?? ''} className="field" />
        </Field>
        <Field label={labels.category}>
          <input name="business_category" defaultValue={defaults.business_category ?? ''} className="field" />
        </Field>
        <Field label={labels.contractStart}>
          <input name="contract_start" type="date" defaultValue={defaults.contract_start ?? ''} className="field" />
        </Field>
        <Field label={labels.contractEnd}>
          <input name="contract_end" type="date" defaultValue={defaults.contract_end ?? ''} className="field" />
        </Field>
        <Field label={labels.monthlyValue}>
          <input
            name="monthly_value"
            type="number"
            min="0"
            step="0.01"
            defaultValue={defaults.monthly_value ?? ''}
            className="field"
          />
        </Field>
        <Field label={labels.accountManager}>
          <select name="account_manager_id" defaultValue={defaults.account_manager_id ?? ''} className="field">
            <option value="">—</option>
            {people.map((person) => (
              <option key={person.id} value={person.id}>
                {person.full_name}
              </option>
            ))}
          </select>
        </Field>
        <Field label={labels.status}>
          <select name="status" defaultValue={defaults.status ?? 'active'} className="field">
            <option value="active">{labels.statusActive}</option>
            <option value="paused">{labels.statusPaused}</option>
            <option value="completed">{labels.statusCompleted}</option>
          </select>
        </Field>
      </div>

      <Field label={labels.notes}>
        <textarea name="notes" rows={3} defaultValue={defaults.notes ?? ''} className="field" />
      </Field>

      <button type="submit" className="btn btn-primary">
        {labels.save}
      </button>
    </form>
  );
}
