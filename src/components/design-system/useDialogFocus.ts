"use client";

import { useEffect, useRef, type RefObject } from "react";

const openDialogs: HTMLElement[] = [];
let previousBodyOverflow: string | undefined;

export function useDialogFocus(
  panelRef: RefObject<HTMLElement | null>,
  open: boolean,
  onClose: () => void,
) {
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open || !panelRef.current) return;

    const panel = panelRef.current;
    const activeElement = document.activeElement;
    const opener = activeElement instanceof HTMLElement ? activeElement : null;

    if (openDialogs.length === 0) {
      previousBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
    }
    openDialogs.push(panel);
    panel.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (openDialogs[openDialogs.length - 1] !== panel) return;

      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
        return;
      }

      if (event.key !== "Tab") return;

      const focusableElements = Array.from(
        panel.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter(
        (element) =>
          element.getAttribute("aria-hidden") !== "true" &&
          getComputedStyle(element).visibility !== "hidden" &&
          element.getClientRects().length > 0,
      );

      if (focusableElements.length === 0) {
        event.preventDefault();
        panel.focus();
        return;
      }

      const first = focusableElements[0];
      const last = focusableElements[focusableElements.length - 1];
      const focusedElement = document.activeElement;

      if (
        event.shiftKey &&
        (focusedElement === first ||
          focusedElement === panel ||
          !panel.contains(focusedElement))
      ) {
        event.preventDefault();
        last.focus();
      } else if (
        !event.shiftKey &&
        (focusedElement === last || !panel.contains(focusedElement))
      ) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);

      const dialogIndex = openDialogs.lastIndexOf(panel);
      const wasTopDialog = dialogIndex === openDialogs.length - 1;
      if (dialogIndex !== -1) openDialogs.splice(dialogIndex, 1);

      const nextDialog = openDialogs[openDialogs.length - 1];
      if (openDialogs.length === 0) {
        document.body.style.overflow = previousBodyOverflow ?? "";
        previousBodyOverflow = undefined;
      }

      if (wasTopDialog) {
        if (opener?.isConnected && (!nextDialog || nextDialog.contains(opener))) {
          opener.focus();
        } else {
          nextDialog?.focus();
        }
      }
    };
  }, [open, panelRef]);
}
