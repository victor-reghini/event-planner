import { useEffect, useMemo, useState, type FormEvent } from "react";
import { api } from "../api.ts";
import { Modal } from "../components/Modal.tsx";
import { EmptyState, ErrorState, LoadingState } from "../components/States.tsx";
import {
  ITEM_KIND_LABEL,
  KANBAN_COLUMNS,
  PRIORITY_LABEL,
  formatIsoDateBr,
} from "../labels.ts";
import type {
  EventItemDTO,
  EventSummaryDTO,
  GroupMemberDTO,
  ItemKind,
  KanbanStatus,
  Priority,
} from "../../shared/types.ts";

interface KanbanPageProps {
  groupId: string;
  members: GroupMemberDTO[];
  initialEventFilter: string;
}

export function KanbanPage({
  groupId,
  members,
  initialEventFilter,
}: KanbanPageProps) {
  const [items, setItems] = useState<EventItemDTO[]>([]);
  const [events, setEvents] = useState<EventSummaryDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [eventFilter, setEventFilter] = useState(initialEventFilter);
  const [memberFilter, setMemberFilter] = useState("");
  const [kindFilter, setKindFilter] = useState("");
  const [areaFilter, setAreaFilter] = useState("");
  const [draggingId, setDraggingId] = useState<string | null>(null);

  // Modal criar/editar item
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<EventItemDTO | null>(null);
  const [targetEventId, setTargetEventId] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [kind, setKind] = useState<ItemKind>("activity");
  const [area, setArea] = useState("Divulgacao");
  const [status, setStatus] = useState<KanbanStatus>("todo");
  const [priority, setPriority] = useState<Priority>("medium");
  const [dueDate, setDueDate] = useState("");
  const [externalContact, setExternalContact] = useState("");
  const [assignToAll, setAssignToAll] = useState(false);
  const [assigneeIds, setAssigneeIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const memberMap = useMemo(
    () => new Map(members.map((m) => [m.id, m])),
    [members]
  );

  useEffect(() => {
    setEventFilter(initialEventFilter);
  }, [initialEventFilter]);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [evList, itemList] = await Promise.all([
        api.getEvents(groupId),
        api.getGroupItems(groupId, {
          eventId: eventFilter || undefined,
          memberId: memberFilter || undefined,
          kind: kindFilter || undefined,
          area: areaFilter || undefined,
        }),
      ]);
      setEvents(evList);
      setItems(itemList);
      if (!targetEventId && evList[0]) {
        setTargetEventId(evList[0].id);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Erro ao carregar quadro Kanban."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [groupId, eventFilter, memberFilter, kindFilter, areaFilter]);

  const distinctAreas = useMemo(() => {
    const set = new Set<string>();
    items.forEach((i) => set.add(i.area));
    return Array.from(set).sort();
  }, [items]);

  const handleMoveStatus = async (itemId: string, nextStatus: KanbanStatus) => {
    setItems((prev) =>
      prev.map((i) => (i.id === itemId ? { ...i, status: nextStatus } : i))
    );
    try {
      await api.updateItem(itemId, { status: nextStatus });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao mover atividade.");
      void loadData();
    }
  };

  const openCreateModal = (defaultStatus: KanbanStatus = "todo") => {
    setEditingItem(null);
    setTargetEventId(eventFilter || events[0]?.id || "");
    setTitle("");
    setDescription("");
    setKind("activity");
    setArea("Divulgacao");
    setStatus(defaultStatus);
    setPriority("medium");
    setDueDate("");
    setExternalContact("");
    setAssignToAll(false);
    setAssigneeIds([]);
    setModalOpen(true);
  };

  const openEditModal = (item: EventItemDTO) => {
    setEditingItem(item);
    setTargetEventId(item.eventId);
    setTitle(item.title);
    setDescription(item.description ?? "");
    setKind(item.kind);
    setArea(item.area);
    setStatus(item.status);
    setPriority(item.priority);
    setDueDate(item.dueDate ?? "");
    setExternalContact(item.externalContact ?? "");
    setAssignToAll(item.assignToAll);
    setAssigneeIds(item.assigneeIds);
    setModalOpen(true);
  };

  const handleSaveItem = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingItem) {
        await api.updateItem(editingItem.id, {
          title: title.trim(),
          description: description.trim() || null,
          kind,
          area: area.trim() || "Geral",
          status,
          priority,
          dueDate: dueDate || null,
          externalContact: externalContact.trim() || null,
          assignToAll,
          assigneeIds: assignToAll ? [] : assigneeIds,
        });
      } else if (targetEventId) {
        await api.createItem(targetEventId, {
          title: title.trim(),
          description: description.trim() || null,
          kind,
          area: area.trim() || "Geral",
          status,
          priority,
          dueDate: dueDate || null,
          externalContact: externalContact.trim() || null,
          assignToAll,
          assigneeIds: assignToAll ? [] : assigneeIds,
        });
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao salvar item.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteItem = async () => {
    if (!editingItem) return;
    setSaving(true);
    try {
      await api.deleteItem(editingItem.id);
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao excluir item.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="page-title">Gerenciamento de Atividades</h1>
          <p
            className="text-sm mt-1"
            style={{ color: "var(--text-secondary)" }}
          >
            Acompanhe atividades, requisitos e validacoes por coluna ou filtre
            por evento e voluntario.
          </p>
        </div>

        <button
          type="button"
          onClick={() => openCreateModal("todo")}
          disabled={events.length === 0}
          className="min-h-[44px] px-4 py-2.5 text-sm font-semibold cursor-pointer rounded-[4px] shrink-0"
          style={{
            backgroundColor: "var(--accent)",
            color: "var(--accent-fg)",
            opacity: events.length === 0 ? 0.5 : 1,
          }}
        >
          + Nova atividade
        </button>
      </div>

      {/* Filtros do Kanban */}
      <div
        className="border p-4 rounded-[6px] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div>
          <label htmlFor="kb-ev" className="block text-xs font-semibold mb-1">
            Evento
          </label>
          <select
            id="kb-ev"
            value={eventFilter}
            onChange={(e) => setEventFilter(e.target.value)}
            className="w-full min-h-[44px] px-3 text-sm rounded-[4px]"
          >
            <option value="">Todos os eventos</option>
            {events.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.title}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="kb-mem" className="block text-xs font-semibold mb-1">
            Voluntario responsavel
          </label>
          <select
            id="kb-mem"
            value={memberFilter}
            onChange={(e) => setMemberFilter(e.target.value)}
            className="w-full min-h-[44px] px-3 text-sm rounded-[4px]"
          >
            <option value="">Toda a equipe</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="kb-kind" className="block text-xs font-semibold mb-1">
            Tipo de item
          </label>
          <select
            id="kb-kind"
            value={kindFilter}
            onChange={(e) => setKindFilter(e.target.value)}
            className="w-full min-h-[44px] px-3 text-sm rounded-[4px]"
          >
            <option value="">Todos os tipos</option>
            {Object.entries(ITEM_KIND_LABEL).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="kb-area" className="block text-xs font-semibold mb-1">
            Frente / Area
          </label>
          <select
            id="kb-area"
            value={areaFilter}
            onChange={(e) => setAreaFilter(e.target.value)}
            className="w-full min-h-[44px] px-3 text-sm rounded-[4px]"
          >
            <option value="">Todas as frentes</option>
            {distinctAreas.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && <ErrorState message={error} onRetry={loadData} />}

      {loading ? (
        <LoadingState label="cartoes do quadro Kanban" />
      ) : events.length === 0 ? (
        <EmptyState
          title="Crie um evento antes de gerenciar atividades"
          description="As atividades do Kanban pertencem aos eventos planejados do grupo."
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="Nenhum item corresponde aos filtros atuais"
          description="Limpe os filtros acima ou adicione uma nova atividade ao evento."
          actionLabel="Adicionar atividade"
          onAction={() => openCreateModal("todo")}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4 items-start">
          {KANBAN_COLUMNS.map((col) => {
            const colItems = items.filter((i) => i.status === col.id);
            return (
              <section
                key={col.id}
                aria-label={`Coluna ${col.label}`}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  if (draggingId) {
                    void handleMoveStatus(draggingId, col.id);
                    setDraggingId(null);
                  }
                }}
                className="border rounded-[6px] p-3 flex flex-col gap-3 min-w-0"
                style={{
                  backgroundColor: "var(--bg-subtle)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                <div className="flex items-start justify-between gap-2 pb-2 border-b" style={{ borderColor: "var(--border-subtle)" }}>
                  <div>
                    <h2 className="font-display font-semibold text-sm">
                      {col.label}
                    </h2>
                    <p
                      className="text-[11px]"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      {col.helper}
                    </p>
                  </div>
                  <span
                    className="text-xs font-bold px-2 py-0.5 rounded-[3px] tabular-nums"
                    style={{
                      backgroundColor: "var(--bg-surface)",
                      color: "var(--text-primary)",
                    }}
                  >
                    {colItems.length}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {colItems.map((item) => {
                    const names = item.assignToAll
                      ? ["Toda a equipe"]
                      : item.assigneeIds
                          .map((id) => memberMap.get(id)?.name)
                          .filter(Boolean);

                    return (
                      <article
                        key={item.id}
                        draggable
                        onDragStart={() => setDraggingId(item.id)}
                        onDragEnd={() => setDraggingId(null)}
                        className="border p-3 rounded-[4px] space-y-2.5"
                        style={{
                          backgroundColor: "var(--bg-surface)",
                          borderColor: "var(--border-subtle)",
                        }}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                          <span
                            className="px-1.5 py-0.5 rounded-[3px]"
                            style={{
                              backgroundColor: "var(--bg-subtle)",
                              color: "var(--text-primary)",
                            }}
                          >
                            {ITEM_KIND_LABEL[item.kind]}
                          </span>
                          <span style={{ color: "var(--core-forest)" }}>
                            {item.area}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          className="text-left font-semibold text-sm leading-snug hover:underline cursor-pointer block w-full min-h-[28px]"
                        >
                          {item.title}
                        </button>

                        {!eventFilter && item.eventTitle && (
                          <p
                            className="text-[11px] truncate"
                            style={{ color: "var(--text-secondary)" }}
                          >
                            {item.eventTitle}
                          </p>
                        )}

                        {item.externalContact && (
                          <p
                            className="text-[11px] font-medium px-2 py-1 rounded-[3px]"
                            style={{
                              backgroundColor: "var(--status-warn-bg)",
                              color: "var(--status-warn-fg)",
                            }}
                          >
                            Validar com: {item.externalContact}
                          </p>
                        )}

                        <div
                          className="flex items-center justify-between gap-2 text-[11px] tabular-nums"
                          style={{ color: "var(--text-secondary)" }}
                        >
                          <span className="truncate font-medium">
                            {names.length > 0 ? names.join(", ") : "Sem resp."}
                          </span>
                          <span className="shrink-0">
                            {formatIsoDateBr(item.dueDate)}
                          </span>
                        </div>

                        {/* Controle acessivel por teclado para mover de coluna */}
                        <div>
                          <label
                            htmlFor={`move-${item.id}`}
                            className="sr-only"
                          >
                            Mover {item.title} para coluna
                          </label>
                          <select
                            id={`move-${item.id}`}
                            value={item.status}
                            onChange={(e) =>
                              void handleMoveStatus(
                                item.id,
                                e.target.value as KanbanStatus
                              )
                            }
                            className="w-full min-h-[44px] px-2 text-xs font-medium rounded-[4px]"
                          >
                            {KANBAN_COLUMNS.map((c) => (
                              <option key={c.id} value={c.id}>
                                Coluna: {c.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Modal Criar/Editar Item */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingItem ? "Editar atividade" : "Nova atividade"}
      >
        <form onSubmit={handleSaveItem} className="space-y-4">
          {!editingItem && (
            <div>
              <label htmlFor="m-ev" className="block text-xs font-semibold mb-1">
                Evento *
              </label>
              <select
                id="m-ev"
                required
                value={targetEventId}
                onChange={(e) => setTargetEventId(e.target.value)}
                className="w-full min-h-[44px] px-3 text-sm rounded-[4px]"
              >
                {events.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label htmlFor="m-title" className="block text-xs font-semibold mb-1">
              Titulo *
            </label>
            <input
              id="m-title"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full min-h-[44px] px-3 text-sm rounded-[4px]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="m-kind" className="block text-xs font-semibold mb-1">
                Tipo
              </label>
              <select
                id="m-kind"
                value={kind}
                onChange={(e) => setKind(e.target.value as ItemKind)}
                className="w-full min-h-[44px] px-3 text-sm rounded-[4px]"
              >
                {Object.entries(ITEM_KIND_LABEL).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="m-area" className="block text-xs font-semibold mb-1">
                Frente / Area
              </label>
              <input
                id="m-area"
                required
                value={area}
                onChange={(e) => setArea(e.target.value)}
                className="w-full min-h-[44px] px-3 text-sm rounded-[4px]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="m-status" className="block text-xs font-semibold mb-1">
                Coluna
              </label>
              <select
                id="m-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as KanbanStatus)}
                className="w-full min-h-[44px] px-3 text-sm rounded-[4px]"
              >
                {KANBAN_COLUMNS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="m-prio" className="block text-xs font-semibold mb-1">
                Prioridade
              </label>
              <select
                id="m-prio"
                value={priority}
                onChange={(e) => setPriority(e.target.value as Priority)}
                className="w-full min-h-[44px] px-3 text-sm rounded-[4px]"
              >
                {Object.entries(PRIORITY_LABEL).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="m-due" className="block text-xs font-semibold mb-1">
                Prazo
              </label>
              <input
                id="m-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full min-h-[44px] px-3 text-sm rounded-[4px]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="m-ext" className="block text-xs font-semibold mb-1">
              Contato externo (opcional)
            </label>
            <input
              id="m-ext"
              value={externalContact}
              onChange={(e) => setExternalContact(e.target.value)}
              placeholder="Ex.: Fabio, Bola cafe"
              className="w-full min-h-[44px] px-3 text-sm rounded-[4px]"
            />
          </div>

          <div>
            <label htmlFor="m-desc" className="block text-xs font-semibold mb-1">
              Descricao
            </label>
            <textarea
              id="m-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full p-3 text-sm rounded-[4px]"
            />
          </div>

          <div>
            <p className="text-xs font-semibold mb-1.5">Responsaveis</p>
            <label className="flex items-center gap-3 min-h-[44px] text-sm cursor-pointer mb-2">
              <input
                type="checkbox"
                checked={assignToAll}
                onChange={(e) => setAssignToAll(e.target.checked)}
                className="w-5 h-5"
              />
              <span>Toda a equipe</span>
            </label>
            {!assignToAll && (
              <div className="flex flex-wrap gap-2">
                {members.map((m) => {
                  const selected = assigneeIds.includes(m.id);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() =>
                        setAssigneeIds((prev) =>
                          prev.includes(m.id)
                            ? prev.filter((id) => id !== m.id)
                            : [...prev, m.id]
                        )
                      }
                      aria-pressed={selected}
                      className="min-h-[44px] px-3 text-xs font-semibold border rounded-[4px] cursor-pointer"
                      style={{
                        backgroundColor: selected
                          ? "var(--core-forest)"
                          : "var(--bg-surface)",
                        color: selected
                          ? "var(--core-forest-fg)"
                          : "var(--text-primary)",
                        borderColor: selected
                          ? "var(--core-forest)"
                          : "var(--border-control)",
                      }}
                    >
                      {m.name}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            {editingItem ? (
              <button
                type="button"
                onClick={handleDeleteItem}
                disabled={saving}
                className="min-h-[44px] px-3 text-sm font-semibold border rounded-[4px] cursor-pointer"
                style={{
                  borderColor: "var(--status-danger-fg)",
                  color: "var(--status-danger-fg)",
                }}
              >
                Excluir item
              </button>
            ) : (
              <span />
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="min-h-[44px] px-4 text-sm font-medium border rounded-[4px] cursor-pointer"
                style={{ borderColor: "var(--border-control)" }}
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="min-h-[44px] px-5 text-sm font-semibold rounded-[4px] cursor-pointer"
                style={{
                  backgroundColor: "var(--accent)",
                  color: "var(--accent-fg)",
                }}
              >
                {saving ? "Salvando..." : "Salvar"}
              </button>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
