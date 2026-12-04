import { useState, type ReactNode } from "react";
import type { GroupDTO } from "../../shared/types.ts";
import {
  CalendarIcon,
  CloseIcon,
  EventsIcon,
  KanbanIcon,
  MenuIcon,
  TeamIcon,
  TemplateIcon,
  ThemeIcon,
} from "./icons.tsx";

export type NavSection =
  | "events"
  | "kanban"
  | "calendar"
  | "types"
  | "members";

interface LayoutProps {
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
  groups: GroupDTO[];
  activeGroupId: string;
  onSelectGroup: (groupId: string) => void;
  onOpenNewGroup: () => void;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  children: ReactNode;
}

const NAV_ITEMS: {
  id: NavSection;
  label: string;
  shortLabel: string;
  icon: typeof EventsIcon;
}[] = [
  {
    id: "events",
    label: "Eventos e Marcos",
    shortLabel: "Eventos",
    icon: EventsIcon,
  },
  {
    id: "kanban",
    label: "Quadro Kanban",
    shortLabel: "Kanban",
    icon: KanbanIcon,
  },
  {
    id: "calendar",
    label: "Calendario",
    shortLabel: "Calendario",
    icon: CalendarIcon,
  },
  {
    id: "types",
    label: "Tipos de Evento",
    shortLabel: "Tipos",
    icon: TemplateIcon,
  },
  {
    id: "members",
    label: "Grupo e Voluntarios",
    shortLabel: "Equipe",
    icon: TeamIcon,
  },
];

export function Layout({
  activeSection,
  onNavigate,
  groups,
  activeGroupId,
  onSelectGroup,
  onOpenNewGroup,
  theme,
  onToggleTheme,
  children,
}: LayoutProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  const handleSelectNav = (id: NavSection) => {
    onNavigate(id);
    setDrawerOpen(false);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full justify-between gap-6">
      <div>
        <div
          className="pb-4 mb-4 border-b"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          <p className="font-display text-xl font-semibold tracking-tight">
            Event Planner
          </p>
          <p
            className="text-xs mt-1"
            style={{ color: "var(--text-secondary)" }}
          >
            Caderno de producao e equipe
          </p>
        </div>

        <div className="mb-5">
          <label
            htmlFor="group-selector"
            className="block text-xs font-semibold mb-1.5"
            style={{ color: "var(--text-secondary)" }}
          >
            Grupo ativo
          </label>
          <select
            id="group-selector"
            value={activeGroupId}
            onChange={(e) => onSelectGroup(e.target.value)}
            className="w-full min-h-[44px] px-3 text-sm font-medium rounded-[4px]"
          >
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => {
              setDrawerOpen(false);
              onOpenNewGroup();
            }}
            className="mt-2 w-full min-h-[44px] px-3 text-xs font-semibold border text-left cursor-pointer rounded-[4px]"
            style={{
              borderColor: "var(--border-control)",
              backgroundColor: "var(--bg-subtle)",
              color: "var(--text-primary)",
            }}
          >
            + Criar novo grupo
          </button>
        </div>

        <nav aria-label="Navegacao principal" className="flex flex-col gap-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectNav(item.id)}
                aria-current={isActive ? "page" : undefined}
                className="min-h-[44px] px-3 py-2 flex items-center gap-3 text-sm font-medium text-left cursor-pointer rounded-[4px] border"
                style={{
                  backgroundColor: isActive
                    ? "var(--accent)"
                    : "transparent",
                  color: isActive ? "var(--accent-fg)" : "var(--text-primary)",
                  borderColor: isActive ? "var(--accent)" : "transparent",
                }}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div
        className="pt-4 border-t"
        style={{ borderColor: "var(--border-subtle)" }}
      >
        <button
          type="button"
          onClick={onToggleTheme}
          className="w-full min-h-[44px] px-3 py-2 flex items-center justify-between text-sm font-medium border cursor-pointer rounded-[4px]"
          style={{
            borderColor: "var(--border-control)",
            backgroundColor: "var(--bg-surface)",
            color: "var(--text-primary)",
          }}
        >
          <span className="flex items-center gap-2">
            <ThemeIcon className="w-4 h-4" />
            <span>{theme === "light" ? "Modo escuro" : "Modo claro"}</span>
          </span>
          <span
            className="text-xs px-1.5 py-0.5 rounded-[3px]"
            style={{
              backgroundColor: "var(--bg-subtle)",
              color: "var(--text-secondary)",
            }}
          >
            {theme === "light" ? "Claro" : "Escuro"}
          </span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      {/* Trilho lateral Desktop */}
      <aside
        className="hidden lg:block w-[248px] shrink-0 border-r p-5 sticky top-0 h-screen overflow-y-auto"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
      >
        {sidebarContent}
      </aside>

      {/* Cabecalho compacto Tablet e Mobile */}
      <header
        className="lg:hidden sticky top-0 z-30 border-b px-4 py-2.5 flex items-center justify-between gap-3"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="min-w-0">
          <p className="font-display text-lg font-semibold leading-tight truncate">
            Event Planner
          </p>
          <p
            className="text-xs truncate"
            style={{ color: "var(--text-secondary)" }}
          >
            {groups.find((g) => g.id === activeGroupId)?.name ?? "Grupo"}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={
              theme === "light" ? "Ativar modo escuro" : "Ativar modo claro"
            }
            className="min-h-[44px] min-w-[44px] flex items-center justify-center border rounded-[4px] cursor-pointer"
            style={{
              borderColor: "var(--border-control)",
              backgroundColor: "var(--bg-surface)",
              color: "var(--text-primary)",
            }}
          >
            <ThemeIcon className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Abrir menu"
            className="min-h-[44px] px-3 flex items-center gap-2 border rounded-[4px] text-sm font-medium cursor-pointer"
            style={{
              borderColor: "var(--border-control)",
              backgroundColor: "var(--bg-surface)",
              color: "var(--text-primary)",
            }}
          >
            <MenuIcon className="w-4 h-4" />
            <span>Menu</span>
          </button>
        </div>
      </header>

      {/* Drawer lateral para Tablet e Mobile */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-40 lg:hidden flex"
          style={{ backgroundColor: "rgba(18, 16, 14, 0.65)" }}
          role="dialog"
          aria-modal="true"
          aria-label="Menu de navegacao"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDrawerOpen(false);
          }}
        >
          <div
            className="w-72 max-w-[85vw] h-full p-5 overflow-y-auto border-r"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <div className="flex justify-end mb-2">
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Fechar menu"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center border rounded-[4px] cursor-pointer"
                style={{ borderColor: "var(--border-control)" }}
              >
                <CloseIcon className="w-5 h-5" />
              </button>
            </div>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Conteudo principal com respiro inferior no mobile para a barra fixa */}
      <main className="flex-1 min-w-0 px-4 py-5 sm:px-6 sm:py-7 lg:px-10 lg:py-8 pb-24 sm:pb-8">
        <div className="max-w-6xl mx-auto">{children}</div>
      </main>

      {/* Barra inferior fixa exclusiva para Mobile (< 640px) */}
      <nav
        aria-label="Atalhos moveis"
        className="sm:hidden fixed bottom-0 inset-x-0 z-30 border-t grid grid-cols-4 gap-1 px-2 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))]"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
      >
        {NAV_ITEMS.slice(0, 3).map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectNav(item.id)}
              aria-current={isActive ? "page" : undefined}
              className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold rounded-[4px] cursor-pointer"
              style={{
                backgroundColor: isActive ? "var(--accent)" : "transparent",
                color: isActive ? "var(--accent-fg)" : "var(--text-primary)",
              }}
            >
              <Icon className="w-4 h-4" />
              <span>{item.shortLabel}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold rounded-[4px] cursor-pointer"
          style={{
            backgroundColor:
              activeSection === "types" || activeSection === "members"
                ? "var(--bg-subtle)"
                : "transparent",
            color: "var(--text-primary)",
          }}
        >
          <MenuIcon className="w-4 h-4" />
          <span>Mais</span>
        </button>
      </nav>
    </div>
  );
}
