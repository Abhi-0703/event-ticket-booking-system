import { createContext } from 'react';

export type ToastTone = 'success' | 'error';

export interface Toast {
  id: number;
  tone: ToastTone;
  message: string;
}

export interface ToastValue {
  /** Confirms something happened — "Booked 2 tickets for …". */
  success: (message: string) => void;
  /** Reports a failure that is not tied to a particular form field. */
  error: (message: string) => void;
}

export const ToastContext = createContext<ToastValue | undefined>(undefined);
