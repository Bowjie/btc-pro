import { useEffect } from 'react';
import { formatPrice } from './format';

const APP_TITLE = 'BTC Pro';

export function useDocumentTitle(price: number | null): void {
  const title = price === null ? APP_TITLE : `${formatPrice(price)} · ${APP_TITLE}`;
  useEffect(() => {
    document.title = title;
  }, [title]);
}
