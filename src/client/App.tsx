import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api } from "./api.ts";
import { Layout, type NavSection } from "./components/Layout.tsx";
import { Modal } from "./components/Modal.tsx";
import { EmptyState, ErrorState, LoadingState } from "./components/States.tsx";
import { CalendarPage } from "./pages/CalendarPage.tsx";
import { EventsPage } from "./pages/EventsPage.tsx";
import { EventTypesPage } from "./pages/EventTypesPage.tsx";
import { GroupMembersPage } from "./pages/GroupMembersPage.tsx";
import { KanbanPage } from "./pages/KanbanPage.tsx";
import type {
  EventTypeDTO,
  GroupDTO,
  GroupMemberDTO,
} from "../shared/types.ts";

export function App() {
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    const saved = localStorage.getItem("event-planner-theme");
    return saved === "dark" ? "dark" : "light";
  });

  const [section, setSection] = useState<NavSection>("events");
  const [groups, setGroups] = useState<GroupDTO[]>([]);
  const [activeGroupId, setActiveGroupId] = useState<string>("");
  const [members, setMembers] = useState<GroupMemberDTO[]>([]);
  const [eventTypes, setEventTypes] = useState<EventTypeDTO[]>([]);
  const [loadingGroups, setLoadingGroups] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [kanbanEventFilter, setKanbanEventFilter] = useState("");
  const [preselectedTypeId, setPreselectedTypeId] = useState<string | null>(
    null
  );

  // Modal novo grupo
  const [newGroupOpen, setNewGroupOpen] = useState(false);
  const [groupName, setGroupName] = useState("");
  const [groupDesc, setGroupDesc] = useState("");
  const [savingGroup, setSavingGroup] = useState(false);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("event-planner-theme", theme);
  }, [theme]);

  const loadGroups = useCallback(async (selectId?: string) => {
    setLoadingGroups(true);
    setError(null);
    try {
      const list = await api.getGroups();
      setGroups(list);
      setActiveGroupId((prev) => {
        if (selectId && list.some((g) => g.id === selectId)) return selectId;
        if (prev && list.some((g) => g.id === prev)) return prev;
        return list[0]?.id ?? "";
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Erro ao conectar com a API do Event Planner."
      );
    } finally {
      setLoadingGroups(false);
    }
  }, []);

  const loadGroupContext = useCallback(async (groupId: string) => {
    if (!groupId) return;
    try {
      const [mList, tList] = await Promise.all([
        api.getMembers(groupId),
        api.getEventTypes(groupId),
      ]);
      setMembers(mList);
      setEventTypes(tList);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Erro ao carregar equipe e tipos do grupo."
      );
    }
  }, []);

  useEffect(() => {
    void loadGroups();
  }, [loadGroups]);

  useEffect(() => {
    if (activeGroupId) {
      void loadGroupContext(activeGroupId);
    }
  }, [activeGroupId, loadGroupContext]);

  const handleCreateGroup = async (e: FormEvent) => {
    e.preventDefault();
    setSavingGroup(true);
    try {
      const created = await api.createGroup({
        name: groupName.trim(),
        description: groupDesc.trim() || null,
      });
      setNewGroupOpen(false);
      setGroupName("");
      setGroupDesc("");
      await loadGroups(created.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao criar grupo.");
    } finally {
      setSavingGroup(false);
    }
  };

  const activeGroup = groups.find((g) => g.id === activeGroupId) ?? null;

  if (loadingGroups) {
    return (
      <div className="max-w-2xl mx-auto p-6">
        <LoadingState label="grupos e configuracao inicial" />
      </div>
    );
  }

  if (error && groups.length === 0) {
    return (
      <div className="max-w-2xl mx-auto p-6">
        <ErrorState message={error} onRetry={() => loadGroups()} />
      </div>
    );
  }

  if (!activeGroup) {
    return (
      <div className="max-w-2xl mx-auto p-6">
        <EmptyState
          title="Nenhum grupo de eventos criado"
          description="Crie o primeiro grupo para cadastrar voluntarios, tipos de evento e cronogramas."
          actionLabel="Criar primeiro grupo"
          onAction={() => setNewGroupOpen(true)}
        />
        <Modal
          open={newGroupOpen}
          onClose={() => setNewGroupOpen(false)}
          title="Criar grupo de eventos"
        >
          <form onSubmit={handleCreateGroup} className="space-y-4">
            <div>
              <label htmlFor="ng-name" className="block text-xs font-semibold mb-1">
                Nome do grupo *
              </label>
              <input
                id="ng-name"
                required
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                className="w-full min-h-[44px] px-3 text-sm rounded-[4px]"
              />
            </div>
            <button
              type="submit"
              disabled={savingGroup}
              className="min-h-[44px] px-5 text-sm font-semibold rounded-[4px] cursor-pointer"
              style={{
                backgroundColor: "var(--accent)",
                color: "var(--accent-fg)",
              }}
            >
              {savingGroup ? "Criando..." : "Criar grupo"}
            </button>
          </form>
        </Modal>
      </div>
    );
  }

  return (
    <Layout
      activeSection={section}
      onNavigate={setSection}
      groups={groups}
      activeGroupId={activeGroupId}
      onSelectGroup={(id) => {
        setActiveGroupId(id);
        setKanbanEventFilter("");
      }}
      onOpenNewGroup={() => setNewGroupOpen(true)}
      theme={theme}
      onToggleTheme={() =>
        setTheme((prev) => (prev === "light" ? "dark" : "light"))
      }
    >
      {error && (
        <div className="mb-5">
          <ErrorState
            message={error}
            onRetry={() => loadGroupContext(activeGroupId)}
          />
        </div>
      )}

      {section === "events" && (
        <EventsPage
          groupId={activeGroupId}
          members={members}
          eventTypes={eventTypes}
          preselectedTypeId={preselectedTypeId}
          onClearPreselectedType={() => setPreselectedTypeId(null)}
          onOpenKanbanForEvent={(eventId) => {
            setKanbanEventFilter(eventId);
            setSection("kanban");
          }}
        />
      )}

      {section === "kanban" && (
        <KanbanPage
          groupId={activeGroupId}
          members={members}
          initialEventFilter={kanbanEventFilter}
        />
      )}

      {section === "calendar" && <CalendarPage groupId={activeGroupId} />}

      {section === "types" && (
        <EventTypesPage
          groupId={activeGroupId}
          eventTypes={eventTypes}
          onRefresh={() => loadGroupContext(activeGroupId)}
          onUseTemplate={(typeId) => {
            setPreselectedTypeId(typeId);
            setSection("events");
          }}
        />
      )}

      {section === "members" && (
        <GroupMembersPage
          group={activeGroup}
          members={members}
          onRefresh={() => loadGroupContext(activeGroupId)}
          onOpenNewGroup={() => setNewGroupOpen(true)}
        />
      )}

      <Modal
        open={newGroupOpen}
        onClose={() => setNewGroupOpen(false)}
        title="Criar novo grupo"
        subtitle="Cada grupo mantem seus proprios voluntarios, tipos de evento e calendario."
      >
        <form onSubmit={handleCreateGroup} className="space-y-4">
          <div>
            <label htmlFor="grp-name" className="block text-xs font-semibold mb-1">
              Nome do grupo *
            </label>
            <input
              id="grp-name"
              required
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              placeholder="Ex.: Eventos Juventude"
              className="w-full min-h-[44px] px-3 text-sm rounded-[4px]"
            />
          </div>
          <div>
            <label htmlFor="grp-desc" className="block text-xs font-semibold mb-1">
              Descricao
            </label>
            <textarea
              id="grp-desc"
              rows={2}
              value={groupDesc}
              onChange={(e) => setGroupDesc(e.target.value)}
              placeholder="Objetivo do grupo de organizacao"
              className="w-full p-3 text-sm rounded-[4px]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setNewGroupOpen(false)}
              className="min-h-[44px] px-4 text-sm font-medium border rounded-[4px] cursor-pointer"
              style={{ borderColor: "var(--border-control)" }}
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={savingGroup}
              className="min-h-[44px] px-5 text-sm font-semibold rounded-[4px] cursor-pointer"
              style={{
                backgroundColor: "var(--accent)",
                color: "var(--accent-fg)",
              }}
            >
              {savingGroup ? "Criando..." : "Criar grupo"}
            </button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
