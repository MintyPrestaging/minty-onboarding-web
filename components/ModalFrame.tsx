"use client";

/**
 * PORT of minty-web/components/ui/ModalFrame.tsx (Figma 04-G / section 06):
 * the page blurred behind a pale backdrop and one white card over it. Escape closes it through
 * `onDismiss`, unless `busy`; a click on the backdrop never does (the user, 2026-12-14).
 *
 * Plain CSS (`.mw-modal*` in app/globals.css) rather than minty-web's Tailwind classes:
 * this app's Tailwind scan does not reliably pick up new arbitrary classes in dev.
 * Rendered into <body> so no stacking context on the page can sit over it.
 * minty-web is the design source; its copy in minty-payment-request-web and the Flask port
 * (Minty static/js/minty_dialog.js) follow it. Change them together.
 */

import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useMounted } from "../lib/useMounted";

export function ModalFrame({
  labelledBy,
  busy = false,
  onDismiss,
  className = "",
  children,
}: {
  /** The id of the heading that names the dialog. */
  labelledBy: string;
  busy?: boolean;
  onDismiss: () => void;
  className?: string;
  children: ReactNode;
}) {
  // Portals need the DOM; the wizard renders on the server first.
  const mounted = useMounted();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) onDismiss();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onDismiss]);

  if (!mounted) return null;
  return createPortal(
    <div className="mw-modal">
      {/* A click on the backdrop never closes it (the user, 2026-12-14); Escape and its buttons do. */}
      <div aria-hidden="true" className="mw-modal-backdrop" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        className={"mw-modal-card " + className}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}
