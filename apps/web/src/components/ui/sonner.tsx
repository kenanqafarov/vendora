"use client";

import { Toaster as Sonner } from "sonner";

export function Toaster() {
  return (
    <Sonner
      position="bottom-center"
      offset={72}
      visibleToasts={1}
      expand={false}
      toastOptions={{
        duration: 2800,
        style: {
          background: "var(--p-color-bg-inverse)",
          color: "var(--p-color-text-inverse)",
          border: "1px solid var(--p-color-border-inverse)",
          borderRadius: "9999px",
          padding: "10px 18px",
          fontSize: "var(--p-font-size-325)",
        },
      }}
    />
  );
}
