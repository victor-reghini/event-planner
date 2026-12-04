import { useEffect, useMemo, useState, type FormEvent } from "react";
import { api } from "../api.ts";
import { DateStamp } from "../components/DateStamp.tsx";
import { CheckIcon, CopyIcon } from "../components/icons.tsx";
import { Modal } from "../components/Modal.tsx";
import { EmptyState, ErrorState, LoadingState } from "../components/States.tsx";
import {
  EVENT_STATUS_LABEL,
  ITEM_KIND_LABEL,
  KANBAN_COLUMNS,
  MILESTONE_STATUS_LABEL,
  PRIORITY_LABEL,
  formatIsoDateBr,
} from "../labels.ts";
import { diffIsoDays, shiftIsoDate } from "../../domain/planning.ts";
import type {
  EventDetailDTO,
  EventStatus,
  EventSummaryDTO,
  EventTypeDTO,
  GroupMemberDTO,
  ItemKind,
  Priority,
} from "../../shared/types.ts";

interface EventsPageProps {
  groupId: string;
  members: GroupMemberDTO[];
  eventTypes: EventTypeDTO[];
  preselectedTypeId: string | null;
  onClearPreselectedType: () => void;
  onOpenKanbanForEvent: (eventId: string) => void;
}

export function EventsPage({
  groupId,
  members,
  eventTypes,
  preselectedTypeId,
  onClearPreselectedType,
  onOpenKanbanForEvent,
}: EventsPageProps) {
  const [events, setEvents] = useState<EventSummaryDTO[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [detail, setDetail] = useState<EventDetailDTO | null>(null);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "completed">("all");

  // Modais
  const [createOpen, setCreateOpen] = useState(false);
  const [replicateOpen, setReplicateOpen] = useState(false);
  const [milestoneOpen, setMilestoneOpen] = useState(false);
  const [itemOpen, setItemOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Form Novo Evento
  const [evTitle, setEvTitle] = useState("");
  const [evTheme, setEvTheme] = useState("");
  const [evLocation, setEvLocation] = useState("");
  const [evDescription, setEvDescription] = useState("");
  const [evTypeId, setEvTypeId] = useState<string>("");
  const [evStartDate, setEvStartDate] = useState("2026-12-20");
  const [evPlanningStartDate, setEvPlanningStartDate] = useState("");

  // Form Replicar
  const [repTitle, setRepTitle] = useState("");
  const [repTheme, setRepTheme] = useState("");
  const [repStartDate, setRepStartDate] = useState("");
  const [repKeepAssignees, setRepKeepAssignees] = useState(true);
  const [repCopyMilestones, setRepCopyMilestones] = useState(true);
  const [repCopyItems, setRepCopyItems] = useState(true);

  // Form Marco
  const [msTitle, setMsTitle] = useState("");
  const [msDate, setMsDate] = useState("");
  const [msDescription, setMsDescription] = useState("");

  // Form Item
  const [itTitle, setItTitle] = useState("");
  const [itDescription, setItDescription] = useState("");
  const [itKind, setItKind] = useState<ItemKind>("activity");
  const [itArea, setItArea] = useState("Divulgacao");
  const [itPriority, setItPriority] = useState<Priority>("medium");
  const [itDueDate, setItDueDate] = useState("");
  const [itExternalContact, setItExternalContact] = useState("");
  const [itAssignToAll, setItAssignToAll] = useState(false);
  const [itAssigneeIds, setItAssigneeIds] = useState<string[]>([]);

  const memberMap = useMemo(
    () => new Map(members.map((m) => [m.id, m])),
    [members]
  );

  const loadEvents = async (selectId?: string) => {
    setLoadingList(true);
    setError(null);
    try {
      const list = await api.getEvents(groupId);
      setEvents(list);
      const nextId =
        selectId && list.some((e) => e.id === selectId)
          ? selectId
          : selectedEventId && list.some((e) => e.id === selectedEventId)
            ? selectedEventId
            : list[0]?.id ?? null;
      setSelectedEventId(nextId);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erro ao listar eventos do grupo."
      );
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    setSelectedEventId(null);
    setDetail(null);
    void loadEvents();
  }, [groupId]);

  useEffect(() => {
    if (!selectedEventId) {
      setDetail(null);
      return;
    }
    let cancelled = false;
    setLoadingDetail(true);
    api
      .getEventDetail(selectedEventId)
      .then((res) => {
        if (!cancelled) setDetail(res);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Erro ao carregar detalhes do evento."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingDetail(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedEventId]);

  useEffect(() => {
    if (preselectedTypeId) {
      setEvTypeId(preselectedTypeId);
      setCreateOpen(true);
      onClearPreselectedType();
    }
  }, [preselectedTypeId, onClearPreselectedType]);

  const selectedEventType = useMemo(
    () => eventTypes.find((t) => t.id === evTypeId) ?? null,
    [eventTypes, evTypeId]
  );

  const filteredEvents = useMemo(() => {
    if (statusFilter === "completed") {
      return events.filter(
        (e) => e.status === "completed" || e.status === "archived"
      );
    }
    if (statusFilter === "active") {
      return events.filter(
        (e) => e.status !== "completed" && e.status !== "archived"
      );
    }
    return events;
  }, [events, statusFilter]);

  const itemsByArea = useMemo(() => {
    if (!detail) return [];
    const groupsMap = new Map<string, typeof detail.items>();
    for (const item of detail.items) {
      const list = groupsMap.get(item.area) ?? [];
      list.push(item);
      groupsMap.set(item.area, list);
    }
    return Array.from(groupsMap.entries());
  }, [detail]);

  const openReplicateModal = () => {
    if (!detail) return;
    setFormError(null);
    setRepTitle(`${detail.title} (Nova Edicao)`);
    setRepTheme(detail.theme ?? "");
    setRepStartDate(shiftIsoDate(detail.startDate, 364));
    setRepKeepAssignees(true);
    setRepCopyMilestones(true);
    setRepCopyItems(true);
    setReplicateOpen(true);
  };

  const handleCreateEvent = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFormError(null);
    try {
      const created = await api.createEvent(groupId, {
        title: evTitle.trim(),
        theme: evTheme.trim() || null,
        location: evLocation.trim() || null,
        description: evDescription.trim() || null,
        eventTypeId: evTypeId || null,
        startDate: evStartDate,
        planningStartDate: evPlanningStartDate || undefined,
      });
      setCreateOpen(false);
      setEvTitle("");
      setEvTheme("");
      setEvLocation("");
      setEvDescription("");
      setEvTypeId("");
      setEvPlanningStartDate("");
      await loadEvents(created.id);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Erro ao criar evento."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleReplicateEvent = async (e: FormEvent) => {
    e.preventDefault();
    if (!detail) return;
    setSubmitting(true);
    setFormError(null);
    try {
      const replicated = await api.replicateEvent(detail.id, {
        title: repTitle.trim(),
        theme: repTheme.trim() || null,
        newStartDate: repStartDate,
        keepAssignees: repKeepAssignees,
        copyMilestones: repCopyMilestones,
        copyItems: repCopyItems,
      });
      setReplicateOpen(false);
      await loadEvents(replicated.id);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Erro ao replicar evento."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleMilestone = async (
    milestoneId: string,
    currentStatus: string
  ) => {
    if (!detail) return;
    const nextStatus =
      currentStatus === "checked_in" ? "pending" : "checked_in";
    try {
      await api.updateMilestone(milestoneId, { status: nextStatus });
      const fresh = await api.getEventDetail(detail.id);
      setDetail(fresh);
      await loadEvents(detail.id);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erro ao atualizar marco."
      );
    }
  };

  const handleCreateMilestone = async (e: FormEvent) => {
    e.preventDefault();
    if (!detail) return;
    setSubmitting(true);
    setFormError(null);
    try {
      await api.createMilestone(detail.id, {
        title: msTitle.trim(),
        targetDate: msDate,
        description: msDescription.trim() || null,
      });
      setMilestoneOpen(false);
      setMsTitle("");
      setMsDescription("");
      const fresh = await api.getEventDetail(detail.id);
      setDetail(fresh);
      await loadEvents(detail.id);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Erro ao criar marco."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateItem = async (e: FormEvent) => {
    e.preventDefault();
    if (!detail) return;
    setSubmitting(true);
    setFormError(null);
    try {
      await api.createItem(detail.id, {
        title: itTitle.trim(),
        description: itDescription.trim() || null,
        kind: itKind,
        area: itArea.trim() || "Geral",
        status: "todo",
        priority: itPriority,
        dueDate: itDueDate || null,
        externalContact: itExternalContact.trim() || null,
        assignToAll: itAssignToAll,
        assigneeIds: itAssignToAll ? [] : itAssigneeIds,
      });
      setItemOpen(false);
      setItTitle("");
      setItDescription("");
      setItExternalContact("");
      setItAssignToAll(false);
      setItAssigneeIds([]);
      const fresh = await api.getEventDetail(detail.id);
      setDetail(fresh);
      await loadEvents(detail.id);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Erro ao criar item.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleChangeEventStatus = async (nextStatus: EventStatus) => {
    if (!detail) return;
    try {
      const updated = await api.updateEvent(detail.id, { status: nextStatus });
      setDetail(updated);
      await loadEvents(detail.id);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erro ao atualizar status."
      );
    }
  };

  const toggleAssignee = (memberId: string) => {
    setItAssigneeIds((prev) =>
      prev.includes(memberId)
        ? prev.filter((id) => id !== memberId)
        : [...prev, memberId]
    );
  };

  const replicationDelta =
    detail && repStartDate
      ? diffIsoDays(detail.startDate, repStartDate)
      : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="page-title">Eventos e Planejamento</h1>
          <p
            className="text-sm mt-1"
            style={{ color: "var(--text-secondary)" }}
          >
            Organize horizontes longos com marcos de check-in, atividades,
            requisitos e replicacao de edicoes anteriores.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setFormError(null);
            setCreateOpen(true);
          }}
          className="min-h-[44px] px-4 py-2.5 text-sm font-semibold cursor-pointer rounded-[4px] shrink-0"
          style={{
            backgroundColor: "var(--accent)",
            color: "var(--accent-fg)",
          }}
        >
          + Novo evento
        </button>
      </div>

      {/* Filtros de status */}
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filtrar eventos">
        {(
          [
            { id: "all", label: `Todos (${events.length})` },
            {
              id: "active",
              label: `Em andamento (${events.filter((e) => e.status !== "completed" && e.status !== "archived").length})`,
            },
            {
              id: "completed",
              label: `Finalizados (${events.filter((e) => e.status === "completed" || e.status === "archived").length})`,
            },
          ] as const
        ).map((tab) => {
          const active = statusFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setStatusFilter(tab.id)}
              className="min-h-[44px] px-3.5 text-sm font-medium border rounded-[4px] cursor-pointer"
              style={{
                backgroundColor: active
                  ? "var(--core-forest)"
                  : "var(--bg-surface)",
                color: active ? "var(--core-forest-fg)" : "var(--text-primary)",
                borderColor: active
                  ? "var(--core-forest)"
                  : "var(--border-control)",
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {error && <ErrorState message={error} onRetry={() => loadEvents()} />}

      {loadingList ? (
        <LoadingState label="eventos e marcos do grupo" />
      ) : filteredEvents.length === 0 ? (
        <EmptyState
          title="Nenhum evento encontrado neste filtro"
          description="Crie um evento do zero ou utilize um Tipo de Evento pre-fabricado para gerar marcos e tarefas automaticamente."
          actionLabel="Criar primeiro evento"
          onAction={() => setCreateOpen(true)}
        />
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-[360px_1fr] gap-6 items-start">
          {/* Lista de eventos */}
          <div className="space-y-3" aria-label="Lista de eventos">
            {filteredEvents.map((ev) => {
              const isSelected = ev.id === selectedEventId;
              return (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => setSelectedEventId(ev.id)}
                  className="w-full text-left border p-4 flex items-start gap-3.5 cursor-pointer rounded-[6px]"
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    borderColor: isSelected
                      ? "var(--accent)"
                      : "var(--border-subtle)",
                    borderWidth: isSelected ? "2px" : "1px",
                  }}
                >
                  <DateStamp
                    isoDate={ev.startDate}
                    size="sm"
                    highlight={isSelected}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span
                        className="text-[11px] font-semibold px-2 py-0.5 rounded-[3px]"
                        style={{
                          backgroundColor:
                            ev.status === "completed"
                              ? "var(--status-done-bg)"
                              : "var(--bg-subtle)",
                          color:
                            ev.status === "completed"
                              ? "var(--status-done-fg)"
                              : "var(--text-secondary)",
                        }}
                      >
                        {EVENT_STATUS_LABEL[ev.status]}
                      </span>
                      {ev.theme && (
                        <span
                          className="text-[11px] font-medium"
                          style={{ color: "var(--text-secondary)" }}
                        >
                          Tema: {ev.theme}
                        </span>
                      )}
                    </div>
                    <p className="font-display font-semibold text-base leading-snug">
                      {ev.title}
                    </p>
                    <p
                      className="text-xs mt-1.5 tabular-nums"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      {ev.doneItems}/{ev.totalItems} itens concluidos ·{" "}
                      {ev.checkedInMilestones}/{ev.totalMilestones} marcos
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Folha de producao do evento selecionado */}
          <section
            aria-label="Detalhes do evento selecionado"
            className="border p-5 sm:p-6 rounded-[6px] min-w-0"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
            }}
          >
            {loadingDetail || !detail ? (
              <LoadingState label="folha de producao do evento" />
            ) : (
              <div className="space-y-7">
                {/* Cabecalho da folha */}
                <div
                  className="pb-5 border-b flex flex-col gap-4"
                  style={{ borderColor: "var(--border-subtle)" }}
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="flex items-start gap-4 min-w-0">
                      <DateStamp isoDate={detail.startDate} highlight />
                      <div className="min-w-0">
                        <h2 className="font-display text-xl sm:text-2xl font-semibold leading-tight">
                          {detail.title}
                        </h2>
                        <div
                          className="flex flex-wrap gap-x-4 gap-y-1 text-sm mt-1.5 tabular-nums"
                          style={{ color: "var(--text-secondary)" }}
                        >
                          {detail.theme && <span>Tema: {detail.theme}</span>}
                          {detail.location && (
                            <span>Local: {detail.location}</span>
                          )}
                          <span>
                            Preparacao:{" "}
                            {formatIsoDateBr(detail.planningStartDate)} ate{" "}
                            {formatIsoDateBr(detail.startDate)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <select
                        aria-label="Status do evento"
                        value={detail.status}
                        onChange={(e) =>
                          handleChangeEventStatus(
                            e.target.value as EventStatus
                          )
                        }
                        className="min-h-[44px] px-3 text-sm font-medium rounded-[4px]"
                      >
                        {Object.entries(EVENT_STATUS_LABEL).map(([k, label]) => (
                          <option key={k} value={k}>
                            {label}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={openReplicateModal}
                        className="min-h-[44px] px-3.5 text-sm font-semibold border flex items-center gap-2 cursor-pointer rounded-[4px]"
                        style={{
                          borderColor: "var(--border-control)",
                          backgroundColor: "var(--bg-subtle)",
                          color: "var(--text-primary)",
                        }}
                      >
                        <CopyIcon className="w-4 h-4" />
                        <span>Replicar evento</span>
                      </button>
                    </div>
                  </div>

                  {detail.description && (
                    <p
                      className="text-sm leading-relaxed"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      {detail.description}
                    </p>
                  )}
                </div>

                {/* Marcos de Check-in */}
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                    <div>
                      <h3 className="section-title">Marcos de Check-in</h3>
                      <p
                        className="text-xs mt-0.5"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        Pontos de validacao previa ao longo das semanas de
                        preparacao.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setFormError(null);
                        setMsDate(detail.startDate);
                        setMilestoneOpen(true);
                      }}
                      className="min-h-[44px] px-3 text-sm font-semibold border cursor-pointer rounded-[4px]"
                      style={{
                        borderColor: "var(--border-control)",
                        backgroundColor: "var(--bg-surface)",
                        color: "var(--text-primary)",
                      }}
                    >
                      + Novo marco
                    </button>
                  </div>

                  {detail.milestones.length === 0 ? (
                    <p
                      className="text-sm border p-4 rounded-[4px]"
                      style={{
                        borderColor: "var(--border-subtle)",
                        color: "var(--text-secondary)",
                      }}
                    >
                      Nenhum marco cadastrado ainda. Adicione check-ins
                      intermediarios para acompanhar o prazo ate{" "}
                      {formatIsoDateBr(detail.startDate)}.
                    </p>
                  ) : (
                    <ul className="space-y-2.5">
                      {detail.milestones.map((m) => {
                        const checked = m.status === "checked_in";
                        return (
                          <li
                            key={m.id}
                            className="border p-3.5 rounded-[4px] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                            style={{
                              borderColor: "var(--border-subtle)",
                              backgroundColor: checked
                                ? "var(--status-done-bg)"
                                : "var(--bg-canvas)",
                            }}
                          >
                            <div className="flex items-start gap-3 min-w-0">
                              <button
                                type="button"
                                onClick={() =>
                                  handleToggleMilestone(m.id, m.status)
                                }
                                aria-label={
                                  checked
                                    ? `Desmarcar check-in de ${m.title}`
                                    : `Confirmar check-in de ${m.title}`
                                }
                                className="min-h-[44px] min-w-[44px] shrink-0 border flex items-center justify-center cursor-pointer rounded-[4px]"
                                style={{
                                  backgroundColor: checked
                                    ? "var(--core-forest)"
                                    : "var(--bg-surface)",
                                  borderColor: checked
                                    ? "var(--core-forest)"
                                    : "var(--border-control)",
                                  color: checked
                                    ? "var(--core-forest-fg)"
                                    : "var(--text-primary)",
                                }}
                              >
                                {checked && <CheckIcon className="w-4 h-4" />}
                              </button>
                              <div className="min-w-0">
                                <p className="font-semibold text-sm">
                                  {m.title}
                                </p>
                                {m.description && (
                                  <p
                                    className="text-xs mt-0.5"
                                    style={{ color: "var(--text-secondary)" }}
                                  >
                                    {m.description}
                                  </p>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-3 shrink-0 tabular-nums text-xs">
                              <span
                                className="font-semibold px-2 py-1 rounded-[3px]"
                                style={{
                                  backgroundColor: checked
                                    ? "var(--bg-surface)"
                                    : "var(--bg-subtle)",
                                  color: checked
                                    ? "var(--status-done-fg)"
                                    : "var(--text-secondary)",
                                }}
                              >
                                {MILESTONE_STATUS_LABEL[m.status]}
                              </span>
                              <span className="font-semibold">
                                {formatIsoDateBr(m.targetDate)}
                              </span>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>

                {/* Atividades, Requisitos, Validacoes e Exigencias por Frente */}
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                    <div>
                      <h3 className="section-title">
                        Plano de Acao, Requisitos e Validacoes
                      </h3>
                      <p
                        className="text-xs mt-0.5"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        Distribuicao por frente e voluntarios responsaveis.
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenKanbanForEvent(detail.id)}
                        className="min-h-[44px] px-3 text-sm font-semibold border cursor-pointer rounded-[4px]"
                        style={{
                          borderColor: "var(--border-control)",
                          backgroundColor: "var(--bg-subtle)",
                          color: "var(--text-primary)",
                        }}
                      >
                        Abrir no Kanban
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setFormError(null);
                          setItDueDate(detail.startDate);
                          setItemOpen(true);
                        }}
                        className="min-h-[44px] px-3.5 text-sm font-semibold cursor-pointer rounded-[4px]"
                        style={{
                          backgroundColor: "var(--accent)",
                          color: "var(--accent-fg)",
                        }}
                      >
                        + Adicionar item
                      </button>
                    </div>
                  </div>

                  {detail.items.length === 0 ? (
                    <EmptyState
                      title="Nenhuma atividade ou requisito cadastrado"
                      description="Adicione tarefas praticas, requisitos de estrutura ou validacoes com parceiros para este evento."
                      actionLabel="Adicionar primeiro item"
                      onAction={() => {
                        setItDueDate(detail.startDate);
                        setItemOpen(true);
                      }}
                    />
                  ) : (
                    <div className="space-y-5">
                      {itemsByArea.map(([area, areaItems]) => (
                        <div key={area} className="space-y-2">
                          <h4
                            className="text-xs font-bold uppercase tracking-wider pb-1 border-b"
                            style={{
                              color: "var(--core-forest)",
                              borderColor: "var(--border-subtle)",
                            }}
                          >
                            {area} ({areaItems.length})
                          </h4>
                          <ul className="space-y-2">
                            {areaItems.map((item) => {
                              const statusLabel =
                                KANBAN_COLUMNS.find((c) => c.id === item.status)
                                  ?.label ?? item.status;
                              const assigneesNames = item.assignToAll
                                ? ["Toda a equipe"]
                                : item.assigneeIds
                                    .map((id) => memberMap.get(id)?.name)
                                    .filter(Boolean);

                              return (
                                <li
                                  key={item.id}
                                  className="border p-3.5 rounded-[4px] flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                                  style={{
                                    borderColor: "var(--border-subtle)",
                                    backgroundColor: "var(--bg-canvas)",
                                  }}
                                >
                                  <div className="min-w-0 space-y-1">
                                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                                      <span
                                        className="px-2 py-0.5 rounded-[3px]"
                                        style={{
                                          backgroundColor: "var(--bg-subtle)",
                                          color: "var(--text-primary)",
                                        }}
                                      >
                                        {ITEM_KIND_LABEL[item.kind]}
                                      </span>
                                      <span
                                        className="px-2 py-0.5 rounded-[3px]"
                                        style={{
                                          backgroundColor:
                                            item.status === "done"
                                              ? "var(--status-done-bg)"
                                              : item.status ===
                                                  "waiting_validation"
                                                ? "var(--status-warn-bg)"
                                                : "var(--bg-surface)",
                                          color:
                                            item.status === "done"
                                              ? "var(--status-done-fg)"
                                              : item.status ===
                                                  "waiting_validation"
                                                ? "var(--status-warn-fg)"
                                                : "var(--text-secondary)",
                                        }}
                                      >
                                        {statusLabel}
                                      </span>
                                      {item.externalContact && (
                                        <span
                                          style={{
                                            color: "var(--status-warn-fg)",
                                          }}
                                        >
                                          Contato externo: {item.externalContact}
                                        </span>
                                      )}
                                    </div>
                                    <p className="font-semibold text-sm">
                                      {item.title}
                                    </p>
                                    {item.description && (
                                      <p
                                        className="text-xs"
                                        style={{ color: "var(--text-secondary)" }}
                                      >
                                        {item.description}
                                      </p>
                                    )}
                                  </div>

                                  <div className="text-xs sm:text-right shrink-0 space-y-1 tabular-nums">
                                    <p className="font-semibold">
                                      {assigneesNames.length > 0
                                        ? assigneesNames.join(", ")
                                        : "Sem responsavel"}
                                    </p>
                                    <p style={{ color: "var(--text-secondary)" }}>
                                      Prazo: {formatIsoDateBr(item.dueDate)}
                                    </p>
                                  </div>
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* Modal: Novo Evento */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Criar novo evento"
        subtitle="Use um Tipo de Evento pre-fabricado para gerar o esqueleto ou crie livremente."
      >
        <form onSubmit={handleCreateEvent} className="space-y-4">
          {formError && (
            <p
              className="text-sm p-3 rounded-[4px]"
              style={{
                backgroundColor: "var(--status-danger-bg)",
                color: "var(--status-danger-fg)",
              }}
            >
              {formError}
            </p>
          )}

          <div>
            <label
              htmlFor="ev-type"
              className="block text-xs font-semibold mb-1"
            >
              Tipo de Evento (opcional)
            </label>
            <select
              id="ev-type"
              value={evTypeId}
              onChange={(e) => setEvTypeId(e.target.value)}
              className="w-full min-h-[44px] px-3 text-sm rounded-[4px]"
            >
              <option value="">Evento livre (sem esqueleto)</option>
              {eventTypes.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.leadTimeDays} dias antes · {t.milestones.length}{" "}
                  marcos · {t.items.length} itens)
                </option>
              ))}
            </select>
            {selectedEventType && evStartDate && (
              <p
                className="text-xs mt-1.5 p-2.5 rounded-[4px] tabular-nums"
                style={{
                  backgroundColor: "var(--bg-subtle)",
                  color: "var(--text-secondary)",
                }}
              >
                Planejamento inicia em{" "}
                <strong>
                  {formatIsoDateBr(
                    shiftIsoDate(evStartDate, -selectedEventType.leadTimeDays)
                  )}
                </strong>{" "}
                e gera {selectedEventType.milestones.length} marcos +{" "}
                {selectedEventType.items.length} itens.
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="ev-title"
              className="block text-xs font-semibold mb-1"
            >
              Nome do evento *
            </label>
            <input
              id="ev-title"
              required
              value={evTitle}
              onChange={(e) => setEvTitle(e.target.value)}
              placeholder="Ex.: Culto de Pascoa 2027"
              className="w-full min-h-[44px] px-3 text-sm rounded-[4px]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="ev-theme"
                className="block text-xs font-semibold mb-1"
              >
                Tema
              </label>
              <input
                id="ev-theme"
                value={evTheme}
                onChange={(e) => setEvTheme(e.target.value)}
                placeholder="Ex.: Anos 2000"
                className="w-full min-h-[44px] px-3 text-sm rounded-[4px]"
              />
            </div>
            <div>
              <label
                htmlFor="ev-location"
                className="block text-xs font-semibold mb-1"
              >
                Local
              </label>
              <input
                id="ev-location"
                value={evLocation}
                onChange={(e) => setEvLocation(e.target.value)}
                placeholder="Ex.: Auditorio principal"
                className="w-full min-h-[44px] px-3 text-sm rounded-[4px]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="ev-start"
                className="block text-xs font-semibold mb-1"
              >
                Data do evento *
              </label>
              <input
                id="ev-start"
                type="date"
                required
                value={evStartDate}
                onChange={(e) => setEvStartDate(e.target.value)}
                className="w-full min-h-[44px] px-3 text-sm rounded-[4px]"
              />
            </div>
            <div>
              <label
                htmlFor="ev-plan-start"
                className="block text-xs font-semibold mb-1"
              >
                Inicio do planejamento
              </label>
              <input
                id="ev-plan-start"
                type="date"
                value={evPlanningStartDate}
                onChange={(e) => setEvPlanningStartDate(e.target.value)}
                className="w-full min-h-[44px] px-3 text-sm rounded-[4px]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="ev-desc"
              className="block text-xs font-semibold mb-1"
            >
              Notas gerais
            </label>
            <textarea
              id="ev-desc"
              rows={3}
              value={evDescription}
              onChange={(e) => setEvDescription(e.target.value)}
              placeholder="Resumo do formato, publico ou observacoes importantes"
              className="w-full p-3 text-sm rounded-[4px]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="min-h-[44px] px-4 text-sm font-medium border rounded-[4px] cursor-pointer"
              style={{ borderColor: "var(--border-control)" }}
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] px-5 text-sm font-semibold rounded-[4px] cursor-pointer"
              style={{
                backgroundColor: "var(--accent)",
                color: "var(--accent-fg)",
              }}
            >
              {submitting ? "Criando..." : "Criar evento"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Replicar Evento */}
      <Modal
        open={replicateOpen}
        onClose={() => setReplicateOpen(false)}
        title="Replicar evento anterior"
        subtitle={
          detail
            ? `Copia estrutura de "${detail.title}" ajustando datas automaticamente.`
            : undefined
        }
      >
        <form onSubmit={handleReplicateEvent} className="space-y-4">
          {formError && (
            <p
              className="text-sm p-3 rounded-[4px]"
              style={{
                backgroundColor: "var(--status-danger-bg)",
                color: "var(--status-danger-fg)",
              }}
            >
              {formError}
            </p>
          )}

          <div>
            <label
              htmlFor="rep-title"
              className="block text-xs font-semibold mb-1"
            >
              Nome da nova edicao *
            </label>
            <input
              id="rep-title"
              required
              value={repTitle}
              onChange={(e) => setRepTitle(e.target.value)}
              className="w-full min-h-[44px] px-3 text-sm rounded-[4px]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="rep-theme"
                className="block text-xs font-semibold mb-1"
              >
                Novo tema
              </label>
              <input
                id="rep-theme"
                value={repTheme}
                onChange={(e) => setRepTheme(e.target.value)}
                className="w-full min-h-[44px] px-3 text-sm rounded-[4px]"
              />
            </div>
            <div>
              <label
                htmlFor="rep-date"
                className="block text-xs font-semibold mb-1"
              >
                Nova data do evento *
              </label>
              <input
                id="rep-date"
                type="date"
                required
                value={repStartDate}
                onChange={(e) => setRepStartDate(e.target.value)}
                className="w-full min-h-[44px] px-3 text-sm rounded-[4px]"
              />
            </div>
          </div>

          {replicationDelta !== null && (
            <p
              className="text-xs p-3 rounded-[4px] tabular-nums"
              style={{
                backgroundColor: "var(--bg-subtle)",
                color: "var(--text-secondary)",
              }}
            >
              Todas as datas de marcos e prazos serao deslocadas em{" "}
              <strong>{replicationDelta} dias</strong>. Os status serao
              reiniciados para o novo planejamento.
            </p>
          )}

          <div className="space-y-2 pt-1">
            <label className="flex items-center gap-3 min-h-[44px] cursor-pointer text-sm">
              <input
                type="checkbox"
                checked={repCopyMilestones}
                onChange={(e) => setRepCopyMilestones(e.target.checked)}
                className="w-5 h-5"
              />
              <span>Copiar marcos de check-in ({detail?.milestones.length ?? 0})</span>
            </label>
            <label className="flex items-center gap-3 min-h-[44px] cursor-pointer text-sm">
              <input
                type="checkbox"
                checked={repCopyItems}
                onChange={(e) => setRepCopyItems(e.target.checked)}
                className="w-5 h-5"
              />
              <span>Copiar atividades, requisitos e validacoes ({detail?.items.length ?? 0})</span>
            </label>
            <label className="flex items-center gap-3 min-h-[44px] cursor-pointer text-sm">
              <input
                type="checkbox"
                checked={repKeepAssignees}
                onChange={(e) => setRepKeepAssignees(e.target.checked)}
                className="w-5 h-5"
              />
              <span>Manter voluntarios responsaveis atribuidos</span>
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setReplicateOpen(false)}
              className="min-h-[44px] px-4 text-sm font-medium border rounded-[4px] cursor-pointer"
              style={{ borderColor: "var(--border-control)" }}
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] px-5 text-sm font-semibold rounded-[4px] cursor-pointer"
              style={{
                backgroundColor: "var(--accent)",
                color: "var(--accent-fg)",
              }}
            >
              {submitting ? "Replicando..." : "Criar copia planejada"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Novo Marco */}
      <Modal
        open={milestoneOpen}
        onClose={() => setMilestoneOpen(false)}
        title="Adicionar marco de check-in"
      >
        <form onSubmit={handleCreateMilestone} className="space-y-4">
          {formError && (
            <p
              className="text-sm p-3 rounded-[4px]"
              style={{
                backgroundColor: "var(--status-danger-bg)",
                color: "var(--status-danger-fg)",
              }}
            >
              {formError}
            </p>
          )}
          <div>
            <label htmlFor="ms-title" className="block text-xs font-semibold mb-1">
              Titulo do marco *
            </label>
            <input
              id="ms-title"
              required
              value={msTitle}
              onChange={(e) => setMsTitle(e.target.value)}
              placeholder="Ex.: Passagem de som e conferencia de materiais"
              className="w-full min-h-[44px] px-3 text-sm rounded-[4px]"
            />
          </div>
          <div>
            <label htmlFor="ms-date" className="block text-xs font-semibold mb-1">
              Data alvo *
            </label>
            <input
              id="ms-date"
              type="date"
              required
              value={msDate}
              onChange={(e) => setMsDate(e.target.value)}
              className="w-full min-h-[44px] px-3 text-sm rounded-[4px]"
            />
          </div>
          <div>
            <label htmlFor="ms-desc" className="block text-xs font-semibold mb-1">
              O que validar neste check-in
            </label>
            <textarea
              id="ms-desc"
              rows={2}
              value={msDescription}
              onChange={(e) => setMsDescription(e.target.value)}
              className="w-full p-3 text-sm rounded-[4px]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setMilestoneOpen(false)}
              className="min-h-[44px] px-4 text-sm font-medium border rounded-[4px] cursor-pointer"
              style={{ borderColor: "var(--border-control)" }}
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] px-5 text-sm font-semibold rounded-[4px] cursor-pointer"
              style={{
                backgroundColor: "var(--accent)",
                color: "var(--accent-fg)",
              }}
            >
              {submitting ? "Salvando..." : "Salvar marco"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Novo Item */}
      <Modal
        open={itemOpen}
        onClose={() => setItemOpen(false)}
        title="Adicionar item ao evento"
        subtitle="Cadastre uma atividade, requisito, validacao ou exigencia e aponte os voluntarios."
      >
        <form onSubmit={handleCreateItem} className="space-y-4">
          {formError && (
            <p
              className="text-sm p-3 rounded-[4px]"
              style={{
                backgroundColor: "var(--status-danger-bg)",
                color: "var(--status-danger-fg)",
              }}
            >
              {formError}
            </p>
          )}

          <div>
            <label htmlFor="it-title" className="block text-xs font-semibold mb-1">
              Titulo *
            </label>
            <input
              id="it-title"
              required
              value={itTitle}
              onChange={(e) => setItTitle(e.target.value)}
              placeholder="Ex.: Validar painel de fotos com Fabio"
              className="w-full min-h-[44px] px-3 text-sm rounded-[4px]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="it-kind" className="block text-xs font-semibold mb-1">
                Tipo do item
              </label>
              <select
                id="it-kind"
                value={itKind}
                onChange={(e) => setItKind(e.target.value as ItemKind)}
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
              <label htmlFor="it-area" className="block text-xs font-semibold mb-1">
                Frente / Area
              </label>
              <input
                id="it-area"
                required
                value={itArea}
                onChange={(e) => setItArea(e.target.value)}
                placeholder="Ex.: Divulgacao, Louvor, Decoracao"
                className="w-full min-h-[44px] px-3 text-sm rounded-[4px]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="it-prio" className="block text-xs font-semibold mb-1">
                Prioridade
              </label>
              <select
                id="it-prio"
                value={itPriority}
                onChange={(e) => setItPriority(e.target.value as Priority)}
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
              <label htmlFor="it-due" className="block text-xs font-semibold mb-1">
                Prazo
              </label>
              <input
                id="it-due"
                type="date"
                value={itDueDate}
                onChange={(e) => setItDueDate(e.target.value)}
                className="w-full min-h-[44px] px-3 text-sm rounded-[4px]"
              />
            </div>
            <div>
              <label htmlFor="it-ext" className="block text-xs font-semibold mb-1">
                Contato externo
              </label>
              <input
                id="it-ext"
                value={itExternalContact}
                onChange={(e) => setItExternalContact(e.target.value)}
                placeholder="Ex.: Bola cafe"
                className="w-full min-h-[44px] px-3 text-sm rounded-[4px]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="it-desc" className="block text-xs font-semibold mb-1">
              Detalhes / Criterios
            </label>
            <textarea
              id="it-desc"
              rows={2}
              value={itDescription}
              onChange={(e) => setItDescription(e.target.value)}
              className="w-full p-3 text-sm rounded-[4px]"
            />
          </div>

          <div>
            <p className="text-xs font-semibold mb-2">Voluntarios responsaveis</p>
            <label className="flex items-center gap-3 min-h-[44px] cursor-pointer text-sm mb-2">
              <input
                type="checkbox"
                checked={itAssignToAll}
                onChange={(e) => setItAssignToAll(e.target.checked)}
                className="w-5 h-5"
              />
              <span>Envolver toda a equipe (acao coletiva)</span>
            </label>
            {!itAssignToAll && (
              <div className="flex flex-wrap gap-2">
                {members.map((m) => {
                  const selected = itAssigneeIds.includes(m.id);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => toggleAssignee(m.id)}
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

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setItemOpen(false)}
              className="min-h-[44px] px-4 text-sm font-medium border rounded-[4px] cursor-pointer"
              style={{ borderColor: "var(--border-control)" }}
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] px-5 text-sm font-semibold rounded-[4px] cursor-pointer"
              style={{
                backgroundColor: "var(--accent)",
                color: "var(--accent-fg)",
              }}
            >
              {submitting ? "Salvando..." : "Adicionar ao evento"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
