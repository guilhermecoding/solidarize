"use client";

import { createElement, useEffect } from "react";
import {
  SerwistProvider as BaseSerwistProvider,
  type SerwistProviderProps,
} from "@serwist/next/react";

export function SerwistProvider(props: SerwistProviderProps) {
  useEffect(() => {
    if (!props.disable || process.env.NODE_ENV !== "development") {
      return;
    }

    if ("serviceWorker" in navigator) {
      void navigator.serviceWorker
        .getRegistrations()
        .then((registrations) =>
          Promise.all(registrations.map((registration) => registration.unregister())),
        )
        .catch(() => {});
    }

    if ("caches" in window) {
      void caches
        .keys()
        .then((cacheNames) =>
          Promise.all(cacheNames.map((cacheName) => caches.delete(cacheName))),
        )
        .catch(() => {});
    }
  }, [props.disable]);

  return createElement(BaseSerwistProvider, props);
}
