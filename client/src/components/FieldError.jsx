import React from 'react';
import { AlertCircle } from 'lucide-react';

export function FieldError({ message, id }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="mt-1.5 flex items-center gap-1.5 text-xs font-semibold text-rose-600">
      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
      <span>{message}</span>
    </p>
  );
}

export function fieldInputBorder(hasError, defaultBorder = 'border-slate-200 focus:ring-amber-500') {
  return hasError
    ? 'border-rose-400 bg-rose-50/40 focus:ring-rose-500/30 focus:border-rose-500'
    : defaultBorder;
}

export function focusFirstInvalidField(fieldRefs, orderedKeys, errorMap) {
  for (const key of orderedKeys) {
    if (errorMap[key]) {
      const el = fieldRefs.current?.[key];
      if (el && typeof el.focus === 'function') {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.focus({ preventScroll: true });
      }
      return key;
    }
  }
  return null;
}
