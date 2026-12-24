import React, { useLayoutEffect, useRef } from 'react';

export default function InvoiceDialog({ title, close, children }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const dialog = ref.current;
    const trigger = document.activeElement;
    dialog.showModal();
    (dialog.querySelector('input:not([type="checkbox"])') || dialog.querySelector('button'))?.focus();
    return () => {
      dialog.close();
      if (trigger?.isConnected) trigger.focus();
    };
  }, []);
  return <dialog ref={ref} className="invoice-dialog" aria-label={title}
    onCancel={event => { event.preventDefault(); close(); }}>{children}</dialog>;
}
