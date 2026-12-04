import { useEffect, useMemo, useState } from "react";
import { api } from "../api.ts";
import { Modal } from "../components/Modal.tsx";
import { EmptyState, ErrorState, LoadingState } from "../components/States.tsx";
import { MONTH_NAMES_PT, formatIsoDateBr } from "../labels.ts";
import {
  buildGoogleCalendarAddUrl,
  getMonthGridDates,
  getWeekDates,
} from "../../domain/calendar.ts";
import { shiftIsoDate } from "../../domain/planning.ts";
import type {
  CalendarEntryDTO,
  GoogleCalendarStatusDTO,
} from "../../shared/types.ts";

interface CalendarPageProps {
  groupId: string;
}

type CalendarView = "week" | "month" | "year";

const WEEKDAYS_PT = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sab", "Dom"];

export function CalendarPage({ groupId }: CalendarPageProps) {
  const todayIso = new Date().toISOString().slice(0, 10);
  const [view, setView] = useState<CalendarView>("month");
  const [anchorDate, setAnchorDate] = useState(todayIso);

  const [entries, setEntries] = useState<CalendarEntryDTO[]>([]);
  const [googleStatus, setGoogleStatus] =
    useState<GoogleCalendarStatusDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showEvents, setShowEvents] = useState(true);
  const [showMilestones, setShowMilestones] = useState(true);
  const [showItems, setShowItems] = useState(true);

  const [selectedEntry, setSelectedEntry] = useState<CalendarEntryDTO | null>(
    null
  );
  const [googleNotice, setGoogleNotice] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);

  const loadCalendar = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getCalendar(groupId);
      setEntries(res.entries);
      setGoogleStatus(res.googleStatus);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erro ao carregar calendario."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadCalendar();
  }, [groupId]);

  const filteredEntries = useMemo(() => {
    return entries.filter((e) => {
      if (e.entryType === "event" && !showEvents) return false;
      if (e.entryType === "milestone" && !showMilestones) return false;
      if (e.entryType === "item" && !showItems) return false;
      return true;
    });
  }, [entries, showEvents, showMilestones, showItems]);

  const entriesByDate = useMemo(() => {
    const map = new Map<string, CalendarEntryDTO[]>();
    for (const entry of filteredEntries) {
      const list = map.get(entry.date) ?? [];
      list.push(entry);
      map.set(entry.date, list);
    }
    return map;
  }, [filteredEntries]);

  const [anchorYear, anchorMonth] = useMemo(() => {
    const [y, m] = anchorDate.split("-").map(Number);
    return [y, m - 1];
  }, [anchorDate]);

  const navigateStep = (dir: -1 | 1) => {
    if (view === "week") {
      setAnchorDate(shiftIsoDate(anchorDate, dir * 7));
      return;
    }
    if (view === "month") {
      const next = new Date(Date.UTC(anchorYear, anchorMonth + dir, 1));
      setAnchorDate(next.toISOString().slice(0, 10));
      return;
    }
    const next = new Date(Date.UTC(anchorYear + dir, anchorMonth, 1));
    setAnchorDate(next.toISOString().slice(0, 10));
  };

  const weekDates = useMemo(() => getWeekDates(anchorDate), [anchorDate]);
  const monthGrid = useMemo(
    () => getMonthGridDates(anchorYear, anchorMonth),
    [anchorYear, anchorMonth]
  );

  const currentMonthPrefix = `${anchorYear}-${String(anchorMonth + 1).padStart(2, "0")}`;
  const currentMonthEntries = useMemo(
    () => filteredEntries.filter((e) => e.date.startsWith(currentMonthPrefix)),
    [filteredEntries, currentMonthPrefix]
  );

  const periodHeading = useMemo(() => {
    if (view === "week") {
      return `Semana de ${formatIsoDateBr(weekDates[0])} a ${formatIsoDateBr(weekDates[6])}`;
    }
    if (view === "month") {
      return `${MONTH_NAMES_PT[anchorMonth]} de ${anchorYear}`;
    }
    return `Ano ${anchorYear}`;
  }, [view, weekDates, anchorMonth, anchorYear]);

  const handleConnectGoogle = async () => {
    setGoogleNotice(null);
    try {
      const res = await api.getGoogleAuthUrl(groupId);
      if (res.configured && res.authUrl) {
        window.location.href = res.authUrl;
        return;
      }
      setGoogleNotice(
        res.message ||
          "Defina GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET e GOOGLE_REDIRECT_URI para habilitar o OAuth direto."
      );
    } catch (err) {
      setGoogleNotice(
        err instanceof Error
          ? err.message
          : "Nao foi possivel iniciar conexao com Google Agenda."
      );
    }
  };

  const handleSyncGoogle = async () => {
    setSyncing(true);
    setGoogleNotice(null);
    try {
      const res = await api.syncGoogleCalendar(groupId);
      setGoogleNotice(
        `Sincronizacao concluida: ${res.syncedEvents ?? 0} evento(s) enviados ao Google Agenda.`
      );
      await loadCalendar();
    } catch (err) {
      setGoogleNotice(
        err instanceof Error ? err.message : "Erro ao sincronizar agenda."
      );
    } finally {
      setSyncing(false);
    }
  };

  const entryTone = (type: CalendarEntryDTO["entryType"]) => {
    if (type === "event") {
      return {
        bg: "var(--accent)",
        fg: "var(--accent-fg)",
        label: "Evento",
      };
    }
    if (type === "milestone") {
      return {
        bg: "var(--core-forest)",
        fg: "var(--core-forest-fg)",
        label: "Marco",
      };
    }
    return {
      bg: "var(--bg-subtle)",
      fg: "var(--text-primary)",
      label: "Prazo",
    };
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="page-title">Calendario e Google Agenda</h1>
          <p
            className="text-sm mt-1"
            style={{ color: "var(--text-secondary)" }}
          >
            Visualize eventos, marcos de check-in e prazos em visao semanal,
            mensal ou anual.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <a
            href={`/api/groups/${groupId}/calendar/export.ics`}
            download
            className="min-h-[44px] px-4 py-2.5 text-sm font-semibold border inline-flex items-center rounded-[4px]"
            style={{
              borderColor: "var(--border-control)",
              backgroundColor: "var(--bg-surface)",
              color: "var(--text-primary)",
            }}
          >
            Exportar .ics
          </a>

          {googleStatus?.connected ? (
            <button
              type="button"
              onClick={handleSyncGoogle}
              disabled={syncing}
              className="min-h-[44px] px-4 py-2.5 text-sm font-semibold rounded-[4px] cursor-pointer"
              style={{
                backgroundColor: "var(--core-forest)",
                color: "var(--core-forest-fg)",
              }}
            >
              {syncing ? "Sincronizando..." : "Sincronizar Google Agenda"}
            </button>
          ) : (
            <button
              type="button"
              onClick={handleConnectGoogle}
              className="min-h-[44px] px-4 py-2.5 text-sm font-semibold rounded-[4px] cursor-pointer"
              style={{
                backgroundColor: "var(--accent)",
                color: "var(--accent-fg)",
              }}
            >
              Conectar Google Agenda
            </button>
          )}
        </div>
      </div>

      {/* Painel de status Google Agenda */}
      <section
        aria-label="Status da sincronizacao com Google Agenda"
        className="border p-4 rounded-[6px] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="text-sm">
          <p className="font-semibold">
            Google Agenda:{" "}
            <span
              style={{
                color: googleStatus?.connected
                  ? "var(--status-done-fg)"
                  : "var(--text-secondary)",
              }}
            >
              {googleStatus?.connected
                ? `Conectado (${googleStatus.calendarName ?? "Principal"})`
                : googleStatus?.oauthConfigured
                  ? "OAuth pronto para conectar"
                  : "Exportacao .ics ativa (OAuth pendente de variaveis no servidor)"}
            </span>
          </p>
          {googleStatus?.lastSyncedAt && (
            <p
              className="text-xs mt-0.5 tabular-nums"
              style={{ color: "var(--text-secondary)" }}
            >
              Ultima sincronizacao:{" "}
              {new Date(googleStatus.lastSyncedAt).toLocaleString("pt-BR")}
            </p>
          )}
          {googleNotice && (
            <p
              className="text-xs mt-1.5 p-2 rounded-[4px]"
              style={{
                backgroundColor: "var(--status-warn-bg)",
                color: "var(--status-warn-fg)",
              }}
            >
              {googleNotice}
            </p>
          )}
        </div>

        <div className="flex flex-wrap gap-3 text-xs">
          <label className="flex items-center gap-2 min-h-[44px] cursor-pointer">
            <input
              type="checkbox"
              checked={showEvents}
              onChange={(e) => setShowEvents(e.target.checked)}
              className="w-4 h-4"
            />
            <span>Eventos</span>
          </label>
          <label className="flex items-center gap-2 min-h-[44px] cursor-pointer">
            <input
              type="checkbox"
              checked={showMilestones}
              onChange={(e) => setShowMilestones(e.target.checked)}
              className="w-4 h-4"
            />
            <span>Marcos</span>
          </label>
          <label className="flex items-center gap-2 min-h-[44px] cursor-pointer">
            <input
              type="checkbox"
              checked={showItems}
              onChange={(e) => setShowItems(e.target.checked)}
              className="w-4 h-4"
            />
            <span>Prazos</span>
          </label>
        </div>
      </section>

      {/* Barra de navegacao do calendario */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigateStep(-1)}
            className="min-h-[44px] px-3.5 text-sm font-semibold border rounded-[4px] cursor-pointer"
            style={{
              borderColor: "var(--border-control)",
              backgroundColor: "var(--bg-surface)",
            }}
          >
            Anterior
          </button>
          <button
            type="button"
            onClick={() => setAnchorDate(todayIso)}
            className="min-h-[44px] px-3.5 text-sm font-semibold border rounded-[4px] cursor-pointer"
            style={{
              borderColor: "var(--border-control)",
              backgroundColor: "var(--bg-surface)",
            }}
          >
            Hoje
          </button>
          <button
            type="button"
            onClick={() => navigateStep(1)}
            className="min-h-[44px] px-3.5 text-sm font-semibold border rounded-[4px] cursor-pointer"
            style={{
              borderColor: "var(--border-control)",
              backgroundColor: "var(--bg-surface)",
            }}
          >
            Proximo
          </button>
        </div>

        <h2 className="section-title tabular-nums">{periodHeading}</h2>

        <div className="flex gap-1.5" role="tablist" aria-label="Modo de exibicao do calendario">
          {(
            [
              { id: "week", label: "Semanal" },
              { id: "month", label: "Mensal" },
              { id: "year", label: "Anual" },
            ] as const
          ).map((mode) => {
            const active = view === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setView(mode.id)}
                className="min-h-[44px] px-3.5 text-sm font-semibold border rounded-[4px] cursor-pointer"
                style={{
                  backgroundColor: active
                    ? "var(--core-forest)"
                    : "var(--bg-surface)",
                  color: active
                    ? "var(--core-forest-fg)"
                    : "var(--text-primary)",
                  borderColor: active
                    ? "var(--core-forest)"
                    : "var(--border-control)",
                }}
              >
                {mode.label}
              </button>
            );
          })}
        </div>
      </div>

      {error && <ErrorState message={error} onRetry={loadCalendar} />}

      {loading ? (
        <LoadingState label="compromissos e marcos do calendario" />
      ) : (
        <>
          {/* VISAO SEMANAL */}
          {view === "week" && (
            <div className="grid grid-cols-1 lg:grid-cols-7 gap-3">
              {weekDates.map((dateIso, idx) => {
                const dayEntries = entriesByDate.get(dateIso) ?? [];
                const isToday = dateIso === todayIso;
                return (
                  <div
                    key={dateIso}
                    className="border rounded-[6px] p-3 min-h-[140px] flex flex-col gap-2"
                    style={{
                      backgroundColor: "var(--bg-surface)",
                      borderColor: isToday
                        ? "var(--accent)"
                        : "var(--border-subtle)",
                      borderWidth: isToday ? "2px" : "1px",
                    }}
                  >
                    <div
                      className="flex items-center justify-between pb-1.5 border-b tabular-nums"
                      style={{ borderColor: "var(--border-subtle)" }}
                    >
                      <span
                        className="text-xs font-bold uppercase"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        {WEEKDAYS_PT[idx]}
                      </span>
                      <span className="font-display font-semibold text-sm">
                        {formatIsoDateBr(dateIso).slice(0, 5)}
                      </span>
                    </div>

                    {dayEntries.length === 0 ? (
                      <p
                        className="text-xs"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        Livre
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        {dayEntries.map((entry) => {
                          const tone = entryTone(entry.entryType);
                          return (
                            <button
                              key={`${entry.entryType}-${entry.id}`}
                              type="button"
                              onClick={() => setSelectedEntry(entry)}
                              className="w-full text-left p-2 rounded-[4px] text-xs font-medium cursor-pointer min-h-[44px]"
                              style={{
                                backgroundColor: tone.bg,
                                color: tone.fg,
                              }}
                            >
                              <span className="block text-[10px] font-bold uppercase opacity-90">
                                {tone.label}
                              </span>
                              <span className="block leading-snug">
                                {entry.title}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* VISAO MENSAL */}
          {view === "month" && (
            <>
              {/* Grade desktop/tablet */}
              <div
                className="hidden md:block border rounded-[6px] overflow-hidden"
                style={{
                  borderColor: "var(--border-subtle)",
                  backgroundColor: "var(--bg-surface)",
                }}
              >
                <div
                  className="grid grid-cols-7 border-b"
                  style={{
                    backgroundColor: "var(--bg-subtle)",
                    borderColor: "var(--border-subtle)",
                  }}
                >
                  {WEEKDAYS_PT.map((day) => (
                    <div
                      key={day}
                      className="p-2.5 text-xs font-bold uppercase text-center"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      {day}
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-7">
                  {monthGrid.map((dateIso) => {
                    const inMonth = dateIso.startsWith(currentMonthPrefix);
                    const dayNum = dateIso.slice(8, 10);
                    const dayEntries = entriesByDate.get(dateIso) ?? [];
                    const isToday = dateIso === todayIso;
                    return (
                      <div
                        key={dateIso}
                        className="min-h-[112px] p-2 border-r border-b flex flex-col gap-1.5"
                        style={{
                          borderColor: "var(--border-subtle)",
                          backgroundColor: inMonth
                            ? "var(--bg-surface)"
                            : "var(--bg-canvas)",
                          opacity: inMonth ? 1 : 0.6,
                        }}
                      >
                        <span
                          className="text-xs font-bold tabular-nums self-end px-1.5 py-0.5 rounded-[3px]"
                          style={{
                            backgroundColor: isToday
                              ? "var(--accent)"
                              : "transparent",
                            color: isToday
                              ? "var(--accent-fg)"
                              : "var(--text-primary)",
                          }}
                        >
                          {dayNum}
                        </span>
                        {dayEntries.map((entry) => {
                          const tone = entryTone(entry.entryType);
                          return (
                            <button
                              key={`${entry.entryType}-${entry.id}`}
                              type="button"
                              onClick={() => setSelectedEntry(entry)}
                              className="w-full text-left px-2 py-1 rounded-[3px] text-[11px] font-medium truncate cursor-pointer min-h-[28px]"
                              style={{
                                backgroundColor: tone.bg,
                                color: tone.fg,
                              }}
                              title={entry.title}
                            >
                              {entry.title}
                            </button>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Lista mensal adaptada para Mobile (< 768px) */}
              <div className="md:hidden space-y-2.5">
                {currentMonthEntries.length === 0 ? (
                  <EmptyState
                    title={`Sem registros em ${MONTH_NAMES_PT[anchorMonth]}`}
                    description="Navegue para outro mes ou cadastre novos eventos e marcos."
                  />
                ) : (
                  currentMonthEntries.map((entry) => {
                    const tone = entryTone(entry.entryType);
                    return (
                      <button
                        key={`${entry.entryType}-${entry.id}`}
                        type="button"
                        onClick={() => setSelectedEntry(entry)}
                        className="w-full text-left border p-3.5 rounded-[6px] flex items-center justify-between gap-3 cursor-pointer"
                        style={{
                          backgroundColor: "var(--bg-surface)",
                          borderColor: "var(--border-subtle)",
                        }}
                      >
                        <div className="min-w-0">
                          <span
                            className="inline-block text-[10px] font-bold uppercase px-2 py-0.5 rounded-[3px] mb-1"
                            style={{
                              backgroundColor: tone.bg,
                              color: tone.fg,
                            }}
                          >
                            {tone.label}
                          </span>
                          <p className="font-semibold text-sm">{entry.title}</p>
                          <p
                            className="text-xs mt-0.5 truncate"
                            style={{ color: "var(--text-secondary)" }}
                          >
                            {entry.eventTitle}
                          </p>
                        </div>
                        <span className="text-xs font-bold tabular-nums shrink-0">
                          {formatIsoDateBr(entry.date)}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </>
          )}

          {/* VISAO ANUAL */}
          {view === "year" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {MONTH_NAMES_PT.map((monthName, idx) => {
                const prefix = `${anchorYear}-${String(idx + 1).padStart(2, "0")}`;
                const monthItems = filteredEntries.filter((e) =>
                  e.date.startsWith(prefix)
                );
                const eventsCount = monthItems.filter(
                  (e) => e.entryType === "event"
                ).length;
                const milestonesCount = monthItems.filter(
                  (e) => e.entryType === "milestone"
                ).length;
                const itemsCount = monthItems.filter(
                  (e) => e.entryType === "item"
                ).length;

                return (
                  <button
                    key={monthName}
                    type="button"
                    onClick={() => {
                      setAnchorDate(`${prefix}-01`);
                      setView("month");
                    }}
                    className="text-left border p-4 rounded-[6px] flex flex-col justify-between gap-3 cursor-pointer min-h-[140px]"
                    style={{
                      backgroundColor: "var(--bg-surface)",
                      borderColor:
                        eventsCount > 0
                          ? "var(--accent)"
                          : "var(--border-subtle)",
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display font-semibold text-base">
                        {monthName}
                      </h3>
                      <span
                        className="text-xs font-bold tabular-nums"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        {monthItems.length} reg.
                      </span>
                    </div>

                    {monthItems.length === 0 ? (
                      <p
                        className="text-xs"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        Nenhum evento ou marco programado.
                      </p>
                    ) : (
                      <div className="space-y-1 text-xs tabular-nums">
                        {eventsCount > 0 && (
                          <p
                            className="font-semibold"
                            style={{ color: "var(--accent)" }}
                          >
                            {eventsCount} evento(s)
                          </p>
                        )}
                        {milestonesCount > 0 && (
                          <p
                            className="font-semibold"
                            style={{ color: "var(--core-forest)" }}
                          >
                            {milestonesCount} marco(s) de check-in
                          </p>
                        )}
                        {itemsCount > 0 && (
                          <p style={{ color: "var(--text-secondary)" }}>
                            {itemsCount} prazo(s) de atividade
                          </p>
                        )}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Modal de detalhe do item no calendario + link direto Google Agenda */}
      <Modal
        open={Boolean(selectedEntry)}
        onClose={() => setSelectedEntry(null)}
        title={selectedEntry?.title ?? ""}
        subtitle={
          selectedEntry
            ? `Evento: ${selectedEntry.eventTitle} · Data: ${formatIsoDateBr(selectedEntry.date)}`
            : undefined
        }
      >
        {selectedEntry && (
          <div className="space-y-4">
            <div className="text-sm space-y-1.5">
              {selectedEntry.theme && (
                <p>
                  <strong>Tema:</strong> {selectedEntry.theme}
                </p>
              )}
              {selectedEntry.location && (
                <p>
                  <strong>Local:</strong> {selectedEntry.location}
                </p>
              )}
              {selectedEntry.area && (
                <p>
                  <strong>Frente:</strong> {selectedEntry.area}
                </p>
              )}
              <p>
                <strong>Status:</strong> {selectedEntry.status}
              </p>
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <a
                href={buildGoogleCalendarAddUrl(selectedEntry)}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] px-4 py-2.5 text-sm font-semibold rounded-[4px] inline-flex items-center"
                style={{
                  backgroundColor: "var(--core-forest)",
                  color: "var(--core-forest-fg)",
                }}
              >
                Abrir no Google Agenda
              </a>
              <button
                type="button"
                onClick={() => setSelectedEntry(null)}
                className="min-h-[44px] px-4 text-sm font-medium border rounded-[4px] cursor-pointer"
                style={{ borderColor: "var(--border-control)" }}
              >
                Fechar
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
