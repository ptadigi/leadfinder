import { useEffect } from 'react';

const APP_NAME = 'Lead Hunter';

/**
 * Set document.title cho mỗi page.
 * Giúp user nhận biết tab khi có nhiều tab mở.
 */
export function useDocumentTitle(title: string) {
  useEffect(() => {
    const prev = document.title;
    document.title = title ? `${title} — ${APP_NAME}` : APP_NAME;
    return () => {
      document.title = prev;
    };
  }, [title]);
}
