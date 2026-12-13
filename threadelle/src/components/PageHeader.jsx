import { useEffect } from 'react';

// The title (and an optional button) at the top of every dashboard page
export default function PageHeader({ title, cta }) {
  useEffect(() => {
    document.title = title + ' | Threadelle';
  }, [title]);

  return (
    <div className="top">
      <h1 id="h">{title}</h1>
      <div id="cta">{cta}</div>
    </div>
  );
}
