import { useContext } from 'react';

import { ToastContext, type ToastValue } from './toast-context';

export function useToast(): ToastValue {
  const value = useContext(ToastContext);

  if (value === undefined) {
    throw new Error('useToast must be used inside <ToastProvider>.');
  }

  return value;
}
