"use client";

import { useSyncExternalStore } from "react";

function subscribeNoop() {
  return () => {};
}

function getClientSnapshot() {
  return false;
}

function getServerSnapshot() {
  return true;
}

/**
 * Retorna `true` durante SSR e hidratação e `false` em montagens apenas no cliente.
 * Evita renderização de `<script>` executável em montagens client-side no React 19.
 */
export function useIsServerOrHydrating() {
  return useSyncExternalStore(
    subscribeNoop,
    getClientSnapshot,
    getServerSnapshot,
  );
}

interface PrehydrationScriptProps {
  id: string;
  code: string;
}

/**
 * Emite um `<script>` inline apenas no HTML inicial (SSR) e durante a hidratação,
 * retornando `null` em montagens puramente client-side (ex.: recuperação de hidratação no modo dev).
 */
export function PrehydrationScript({ id, code }: PrehydrationScriptProps) {
  const isServerOrHydrating = useIsServerOrHydrating();

  if (!isServerOrHydrating) {
    return null;
  }

  return (
    <script
      id={id}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: code }}
    />
  );
}
