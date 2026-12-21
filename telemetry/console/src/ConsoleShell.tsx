import { useRef, useState, type MouseEvent, type ReactNode } from "react";
import { Icon, type IconData } from "@/components/icon";
import { icons } from "@/components/icons";
import { BrandWordmark } from "@/components/brand-mark";
import { Button } from "@/components/ui/button";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
} from "@/components/ui/sidebar";
import { roleName, type Session } from "./api";

export type Page = "overview" | "events" | "staff" | "preferences";

export const TITLES: Record<Page, string> = {
  overview: "Overview",
  events: "Events",
  staff: "Staff access",
  preferences: "Preferences",
};

type NavItem = { page: Page; label: string; icon: IconData; ownerOnly?: boolean };

const NAV: { label: string; className?: string; items: NavItem[] }[] = [
  {
    label: "Workspace",
    items: [
      { page: "overview", label: "Overview", icon: icons.stats },
      { page: "events", label: "Events", icon: icons.fileText },
    ],
  },
  {
    label: "Settings",
    className: "mt-3",
    items: [
      { page: "staff", label: "Staff", icon: icons.people, ownerOnly: true },
      { page: "preferences", label: "Preferences", icon: icons.settings },
    ],
  },
];

const isCompact = () => window.innerWidth < 768;

export function ConsoleShell({
  session,
  page,
  navigate,
  onSignOut,
  signingOut,
  signOutError,
  toolbar,
  children,
}: {
  session: Session;
  page: Page;
  navigate: (page: Page) => void;
  onSignOut: () => void;
  signingOut: boolean;
  signOutError: string;
  /** Page controls at the right of the top bar. */
  toolbar?: ReactNode;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(() => !isCompact());
  const [compact, setCompact] = useState(isCompact);
  const wasCompact = useRef(compact);
  const toggle = () => setOpen((value) => !value);
  const section = NAV.find((group) => group.items.some((item) => item.page === page))!.label;

  const go = (next: Page) => {
    navigate(next);
    if (compact) setOpen(false);
  };
  // Only crossing the breakpoint resets the sidebar; resizing within a layout keeps what the user chose.
  const compactChanged = (next: boolean) => {
    if (next === wasCompact.current) return;
    wasCompact.current = next;
    setCompact(next);
    setOpen(!next);
  };
  const skipToContent = (event: MouseEvent) => {
    event.preventDefault();
    document.getElementById("console-content")?.focus();
  };

  return (
    <SidebarProvider
      open={open}
      onToggle={toggle}
      floating={compact}
      onCompactChange={compactChanged}
      className="console-shell h-svh overflow-hidden"
    >
      <a
        href="#console-content"
        onClick={skipToContent}
        className="sr-only z-50 bg-background p-3 focus:not-sr-only focus:fixed"
      >
        Skip to content
      </a>
      <Sidebar aria-label="Console sidebar">
        <SidebarHeader className="h-11 flex-row items-center gap-2 px-4">
          <BrandWordmark className="text-sm" markClassName="relative top-px" />
          <span className="rounded-sm bg-muted px-1.5 py-0.5 text-2xs font-medium text-muted-foreground">Telemetry</span>
        </SidebarHeader>
        <SidebarContent>
          <nav aria-label="Telemetry">
            {NAV.map((group) => (
              <SidebarGroup key={group.label} className={group.className}>
                <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
                <SidebarMenu>
                  {group.items
                    .filter((item) => !item.ownerOnly || session.role === "owner")
                    .map((item) => (
                      <SidebarMenuItem key={item.page}>
                        <SidebarMenuButton
                          isActive={page === item.page}
                          aria-current={page === item.page ? "page" : undefined}
                          onClick={() => go(item.page)}
                        >
                          <Icon icon={item.icon} className="size-4" />
                          {item.label}
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    ))}
                </SidebarMenu>
              </SidebarGroup>
            ))}
          </nav>
        </SidebarContent>
        <SidebarFooter className="h-auto gap-1.5 px-3 py-3">
          <div className="min-w-0 px-2">
            <p className="truncate text-xs font-medium" title={session.email}>
              {session.email}
            </p>
            <p className="text-2xs text-subtle-foreground">{roleName(session.role)}</p>
          </div>
          <Button
            size="xs"
            variant="ghost"
            pending={signingOut}
            disabled={signingOut}
            onClick={onSignOut}
            className="w-full justify-start text-muted-foreground"
          >
            <Icon icon={icons.signOut} className="size-4" />
            Sign out
          </Button>
          {signOutError ? (
            <p role="alert" className="px-1 text-xs text-destructive-foreground">
              {signOutError}
            </p>
          ) : null}
        </SidebarFooter>
      </Sidebar>
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden bg-background">
        <div className="flex h-11 shrink-0 items-center gap-2 border-b px-3 sm:px-4">
          <Button
            size="icon-xs"
            variant="ghost"
            aria-label={open ? "Close sidebar" : "Open sidebar"}
            aria-expanded={open}
            onClick={toggle}
          >
            <Icon icon={icons.sidebar} className="size-4" />
          </Button>
          <div className="flex min-w-0 flex-1 items-center text-sm">
            <span className="hidden text-subtle-foreground sm:inline">{section}</span>
            <span aria-hidden className="mx-1.5 hidden text-border-strong sm:inline">/</span>
            <h1 className="truncate font-medium">{TITLES[page]}</h1>
          </div>
          {toolbar}
        </div>
        <div id="console-content" tabIndex={-1} className="min-h-0 flex-1 overflow-y-auto outline-none">
          <main className="mx-auto w-full max-w-[1680px] px-3 py-3 sm:px-4 sm:py-4">{children}</main>
        </div>
      </div>
    </SidebarProvider>
  );
}
