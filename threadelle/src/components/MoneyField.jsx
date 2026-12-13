// A number box for an amount of pesos, used in the "Edit prices" and "Edit costs" popups
export default function MoneyField({ name, label, value }) {
  return (
    <label>
      {label}
      <input name={name} type="number" min="0" step="1" defaultValue={value} required />
      <small className="err">Enter a number</small>
    </label>
  );
}
