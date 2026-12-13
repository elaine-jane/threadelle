// Shown on the Customers and Team pages while the accounts are loading, or if loading failed
export default function UsersNotReady({ data }) {
  if (data.usersStatus === 'error') {
    return (
      <div className="card empty">
        <b>Could not load the accounts</b>
        {data.usersError}
        <button className="btn ghost" style={{ marginTop: '.6rem' }} onClick={data.reloadUsers}>
          Try again
        </button>
      </div>
    );
  }
  return (
    <div className="card empty" aria-live="polite">
      <b>Loading accounts…</b>
    </div>
  );
}
