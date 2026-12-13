import PageHeader from './PageHeader';
import { useAdminSettings } from '../context/AdminSettingsContext';

// Shows the page only when the prices and costs have loaded from the database.
// Until then (or if loading failed) it shows a message, so the page never looks broken.
export default function SettingsGate({ title, children }) {
  const settings = useAdminSettings();

  if (settings.status === 'loading') {
    return (
      <>
        <PageHeader title={title} />
        <div className="card empty">Loading database settings…</div>
      </>
    );
  }
  if (settings.status === 'error') {
    return (
      <>
        <PageHeader title={title} />
        <div className="card empty">
          <b>We could not load the settings</b>
          {settings.message}
          <div style={{ marginTop: '1rem' }}>
            <button className="btn" onClick={settings.retry}>
              Try again
            </button>
          </div>
        </div>
      </>
    );
  }
  return children;
}
