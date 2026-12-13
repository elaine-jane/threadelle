// Shows "Loading…" or a "try again" message until the data from the server has arrived.
export default function DataGate({ server, children }) {
  if (server.status === 'ready') return children;
  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: '1rem' }}>
      <div className="card empty" role={server.status === 'error' ? 'alert' : 'status'}>
        {server.status === 'loading' ? (
          <b>Loading…</b>
        ) : (
          <>
            <b>We could not load your data</b>
            <p>{server.error}</p>
            <button className="btn" onClick={server.retry}>
              Try again
            </button>
          </>
        )}
      </div>
    </div>
  );
}
