"use client";

import { useLayoutEffect, useRef, useState, type ReactElement } from "react";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { ThemeSelect } from "@/components/theme-select";
import { ProfileDrawer } from "@/components/shared/profile-drawer";
import { HugeiconsIcon } from "@hugeicons/react";
import { Building03Icon, InfoIcon, UnfoldMoreIcon, PaintBoardIcon, LogoutCircle02Icon, UserCircleIcon } from "@hugeicons/core-free-icons";
import { useRouter } from "next/navigation";
import { signOut } from "@/lib/auth-client";

export type NavUserInfo = {
  name: string;
  email: string;
  avatar: string;
};

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);

  if (parts.length === 0) {
    return "?";
  }

  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }

  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function useUserSignOut() {
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  useLayoutEffect(() => {
    return () => {
      setSigningOut(false);
    };
  }, []);

  const handleSignOut = async () => {
    if (signingOut) {
      return;
    }

    setSigningOut(true);

    try {
      await signOut({
        fetchOptions: {
          onSuccess: () => {
            router.replace("/entrar");
            router.refresh();
          },
          onError: () => {
            setSigningOut(false);
          },
        },
      });
    } catch {
      setSigningOut(false);
    }
  };

  return { signingOut, handleSignOut };
}

function NavUserMenuContent({
  user,
  signingOut,
  onOpenProfile,
  onSignOut,
  onThemeSelectOpenChange,
  showAbout = false,
  themeSide = "right",
  themeAlign = "center",
  themeContentClassName,
}: {
  user: NavUserInfo;
  signingOut: boolean;
  onOpenProfile: () => void;
  onSignOut: () => void;
  onThemeSelectOpenChange: (open: boolean) => void;
  showAbout?: boolean;
  themeSide?: "top" | "right" | "bottom" | "left";
  themeAlign?: "start" | "center" | "end";
  themeContentClassName?: string;
}) {
  const router = useRouter();
  const initials = getInitials(user.name);

  return (
    <>
      <DropdownMenuGroup>
        <DropdownMenuLabel className="p-0 font-normal">
          <div className="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
            <Avatar>
              {user.avatar ? (
                <AvatarImage src={user.avatar} alt={user.name} />
              ) : null}
              <AvatarFallback>{initials}</AvatarFallback>
            </Avatar>
            <div className="grid flex-1 text-left text-sm leading-tight">
              <span className="truncate font-medium">{user.name}</span>
              <span className="truncate text-xs">{user.email}</span>
            </div>
          </div>
        </DropdownMenuLabel>
      </DropdownMenuGroup>
      <DropdownMenuSeparator />
      <DropdownMenuItem onClick={onOpenProfile}>
        <HugeiconsIcon icon={UserCircleIcon} strokeWidth={2} />
        Meu Perfil
      </DropdownMenuItem>
      <DropdownMenuSeparator />
      <div className="flex items-center gap-2.5 rounded-xl px-3 py-2">
        <HugeiconsIcon icon={PaintBoardIcon} strokeWidth={2} className="size-4 shrink-0" />
        <span className="text-sm">Tema</span>
        <div className="ml-auto">
          <ThemeSelect
            side={themeSide}
            align={themeAlign}
            contentClassName={themeContentClassName}
            onOpenChange={onThemeSelectOpenChange}
          />
        </div>
      </div>
      <DropdownMenuSeparator />
      {showAbout ? (
        <>
          <DropdownMenuItem onClick={() => router.push("/organizacao")}>
            <HugeiconsIcon icon={Building03Icon} strokeWidth={2} />
            Organização
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => router.push("/sobre")}>
            <HugeiconsIcon icon={InfoIcon} strokeWidth={2} />
            Sobre
          </DropdownMenuItem>
          <DropdownMenuSeparator />
        </>
      ) : null}
      <DropdownMenuItem
        disabled={signingOut}
        onClick={onSignOut}
        variant="destructive"
      >
        <HugeiconsIcon icon={LogoutCircle02Icon} strokeWidth={2} />
        Sair
      </DropdownMenuItem>
    </>
  );
}

export function NavUser({
  user,
}: {
  user: NavUserInfo;
}) {
  const initials = getInitials(user.name);
  const { isMobile, setOpenMobile } = useSidebar();
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const themeSelectOpenRef = useRef(false);
  const pendingOpenProfileRef = useRef(false);
  const { signingOut, handleSignOut } = useUserSignOut();

  function handleOpenProfile() {
    themeSelectOpenRef.current = false;
    pendingOpenProfileRef.current = true;
    setMenuOpen(false);
    if (isMobile) {
      setOpenMobile(false);
    }
  }

  return (
    <>
      <SidebarMenu>
        <SidebarMenuItem>
          <DropdownMenu
            open={menuOpen}
            onOpenChange={(open) => {
              if (!open && themeSelectOpenRef.current) {
                return;
              }
              if (open) {
                pendingOpenProfileRef.current = false;
              }
              setMenuOpen(open);
            }}
            onOpenChangeComplete={(open) => {
              if (!open && pendingOpenProfileRef.current) {
                pendingOpenProfileRef.current = false;
                setProfileOpen(true);
              }
            }}
          >
            <DropdownMenuTrigger
              render={
                <SidebarMenuButton size="lg" className="aria-expanded:bg-muted" />
              }
            >
              <Avatar>
                {user.avatar ? (
                  <AvatarImage src={user.avatar} alt={user.name} />
                ) : null}
                <AvatarFallback>{initials}</AvatarFallback>
              </Avatar>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-medium">{user.name}</span>
                <span className="truncate text-xs">{user.email}</span>
              </div>
              <HugeiconsIcon icon={UnfoldMoreIcon} strokeWidth={2} className="ml-auto size-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent
              className="min-w-56 rounded-lg"
              side={isMobile ? "bottom" : "right"}
              align="end"
              sideOffset={4}
              finalFocus={() => !pendingOpenProfileRef.current}
            >
              <NavUserMenuContent
                user={user}
                signingOut={signingOut}
                onOpenProfile={handleOpenProfile}
                onSignOut={handleSignOut}
                showAbout={isMobile}
                onThemeSelectOpenChange={(open) => {
                  themeSelectOpenRef.current = open;
                }}
              />
            </DropdownMenuContent>
          </DropdownMenu>
        </SidebarMenuItem>
      </SidebarMenu>
      <ProfileDrawer open={profileOpen} onOpenChange={setProfileOpen} />
    </>
  );
}

export function MobileNavUser({
  user,
  open,
  onOpenChange,
  trigger,
}: {
  user: NavUserInfo;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trigger: ReactElement;
}) {
  const [profileOpen, setProfileOpen] = useState(false);
  const themeSelectOpenRef = useRef(false);
  const pendingOpenProfileRef = useRef(false);
  const { signingOut, handleSignOut } = useUserSignOut();

  function handleOpenProfile() {
    themeSelectOpenRef.current = false;
    pendingOpenProfileRef.current = true;
    onOpenChange(false);
  }

  return (
    <>
      <DropdownMenu
        open={open}
        onOpenChange={(nextOpen) => {
          if (!nextOpen && themeSelectOpenRef.current) {
            return;
          }
          if (nextOpen) {
            pendingOpenProfileRef.current = false;
          }
          onOpenChange(nextOpen);
        }}
        onOpenChangeComplete={(nextOpen) => {
          if (!nextOpen && pendingOpenProfileRef.current) {
            pendingOpenProfileRef.current = false;
            setProfileOpen(true);
          }
        }}
      >
        <DropdownMenuTrigger render={trigger} />
        <DropdownMenuContent
          className="mobile-nav-surface z-50 min-w-56 rounded-2xl ring-border"
          side="top"
          align="end"
          sideOffset={36}
          finalFocus={() => !pendingOpenProfileRef.current}
        >
          <NavUserMenuContent
            user={user}
            signingOut={signingOut}
            onOpenProfile={handleOpenProfile}
            onSignOut={handleSignOut}
            showAbout
            themeSide="top"
            themeAlign="end"
            themeContentClassName="mobile-nav-surface ring-border"
            onThemeSelectOpenChange={(nextOpen) => {
              themeSelectOpenRef.current = nextOpen;
            }}
          />
        </DropdownMenuContent>
      </DropdownMenu>
      <ProfileDrawer open={profileOpen} onOpenChange={setProfileOpen} />
    </>
  );
}
