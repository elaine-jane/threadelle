import { useEffect } from 'react';

// Adds CSS to the page while a screen is showing, and removes it when you leave.
// This stops the login, customer, staff and admin styles from fighting each other
// (they use the same class names). Pass a list that is created once, outside the component.
export default function usePageStyles(cssList) {
  useEffect(() => {
    const tags = cssList.map((css) => {
      const tag = document.createElement('style');
      tag.textContent = css;
      document.head.append(tag);
      return tag;
    });
    return () => tags.forEach((tag) => tag.remove());
  }, [cssList]);
}
