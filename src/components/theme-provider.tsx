"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";
import {
  createContext,
  use,
  useCallback,
  useLayoutEffect,
  useState,
  useSyncExternalStore,
} from "react";

import {
  PrehydrationScript,
  useIsServerOrHydrating,
} from "@/components/prehydration-script";

const THEME_STORAGE_KEY = "theme";
const LOGIN_PATH = "/entrar";
const SSR_THEME = "__ssr__";
const INERT_CLIENT_SCRIPT_PROPS = { type: "text/plain" } as const;
const LOGIN_DEFAULT_THEME_SCRIPT = `(function(){try{var p=location.pathname;if((p==="${LOGIN_PATH}"||p.indexOf("${LOGIN_PATH}/")===0)&&!localStorage.getItem("${THEME_STORAGE_KEY}")){var root=document.documentElement;root.classList.remove("dark");root.classList.add("light");root.style.colorScheme="light"}}catch(e){}})();`;

function subscribeThemeStorage(onStoreChange: () => void) {
  const handleStorage = (event: StorageEvent) => {
    if (event.key === THEME_STORAGE_KEY || event.key === null) {
      onStoreChange();
    }
  };

  window.addEventListener("storage", handleStorage);
  return () => window.removeEventListener("storage", handleStorage);
}

function subscribeLocation(onStoreChange: () => void) {
  window.addEventListener("popstate", onStoreChange);
  return () => window.removeEventListener("popstate", onStoreChange);
}

function getStoredTheme() {
  return window.localStorage.getItem(THEME_STORAGE_KEY);
}

function getServerStoredTheme() {
  return SSR_THEME;
}

function isLoginPath(pathname: string) {
  return pathname === LOGIN_PATH || pathname.startsWith(`${LOGIN_PATH}/`);
}

function loginNeedsLight() {
  return isLoginPath(window.location.pathname) && getStoredTheme() === null;
}

const SetLoginLightContext = createContext<(forced: boolean) => void>(() => {});

export function ThemeProvider({
  children,
  scriptProps,
  ...props
}: React.ComponentProps<typeof NextThemesProvider>) {
  const isServerOrHydrating = useIsServerOrHydrating();
  const snapshotForcesLight = useSyncExternalStore(
    subscribeLocation,
    loginNeedsLight,
    () => false,
  );
  const [loginOverride, setLoginOverride] = useState<boolean | null>(null);
  const setLoginLight = useCallback((forced: boolean) => {
    setLoginOverride(forced);
  }, []);
  const forceLoginLight = loginOverride ?? snapshotForcesLight;
  const resolvedScriptProps = isServerOrHydrating
    ? scriptProps
    : scriptProps
      ? { ...scriptProps, type: "text/plain" }
      : INERT_CLIENT_SCRIPT_PROPS;

  return (
    <SetLoginLightContext value={setLoginLight}>
      <NextThemesProvider
        attribute="class"
        defaultTheme="system"
        enableSystem
        disableTransitionOnChange
        {...props}
        scriptProps={resolvedScriptProps}
        forcedTheme={forceLoginLight ? "light" : undefined}
      >
        <PrehydrationScript
          id="login-default-theme"
          code={LOGIN_DEFAULT_THEME_SCRIPT}
        />
        {children}
      </NextThemesProvider>
    </SetLoginLightContext>
  );
}

export function LoginLightLock() {
  const setLoginLight = use(SetLoginLightContext);
  const storedTheme = useSyncExternalStore(
    subscribeThemeStorage,
    getStoredTheme,
    getServerStoredTheme,
  );

  useLayoutEffect(() => {
    setLoginLight(storedTheme === null);
    return () => setLoginLight(false);
  }, [setLoginLight, storedTheme]);

  return null;
}
