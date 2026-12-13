import { CUSTOMER_TYPES, groupType } from '../data/customerTypes';

// The "Account type" choice, plus the name box for a company, school or organization.
// values = { customer_type, company_name }   invalid = { customer_type?, company_name? }
// emptyLabel = text of the empty choice (null = there is none)
export default function CustomerTypeFields({ values, onChange, invalid = {}, emptyLabel = 'Choose one' }) {
  const group = groupType(values.customer_type);
  return (
    <>
      <label>
        Account type
        <select name="customer_type" value={values.customer_type} onChange={onChange} className={invalid.customer_type ? 'invalid' : ''}>
          {emptyLabel !== null && <option value="">{emptyLabel}</option>}
          {CUSTOMER_TYPES.map((t) => (
            <option key={t.id} value={t.id}>
              {t.label}
            </option>
          ))}
        </select>
        <small className="err">Choose an account type.</small>
      </label>

      {group && (
        <label>
          {group.label} name
          <input type="text" name="company_name" value={values.company_name} onChange={onChange} maxLength={100} placeholder={'Name of the ' + group.id} autoComplete="organization" className={invalid.company_name ? 'invalid' : ''} />
          <small className="err">{group.label} name is required.</small>
        </label>
      )}
    </>
  );
}
