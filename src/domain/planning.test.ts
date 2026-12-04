import { describe, expect, it } from "vitest";
import {
  buildEventFromType,
  buildReplicatedEvent,
  diffIsoDays,
  resolveKanbanCompletedAt,
  shiftIsoDate,
  slugifyGroupName,
} from "./planning.ts";
import {
  buildGoogleCalendarAddUrl,
  generateIcsCalendar,
  getMonthGridDates,
  getWeekDates,
} from "./calendar.ts";

describe("Regras de planejamento de eventos", () => {
  it("desloca datas ISO corretamente na virada de mes e ano", () => {
    expect(shiftIsoDate("2026-12-12", -27)).toBe("2026-11-15");
    expect(shiftIsoDate("2025-12-13", 364)).toBe("2026-12-12");
    expect(diffIsoDays("2025-12-13", "2026-12-12")).toBe(364);
  });

  it("gera slug limpo para nomes de grupos com acentuacao", () => {
    expect(slugifyGroupName("AVL Eventos & Louvor!")).toBe("avl-eventos-louvor");
  });

  it("instancia evento a partir de um Tipo de Evento calculando planningStartDate, marcos e itens", () => {
    const built = buildEventFromType(
      { startDate: "2026-12-12" },
      {
        leadTimeDays: 28,
        milestones: [
          {
            id: "m1",
            eventTypeId: "t1",
            title: "Fechamento de tema",
            description: null,
            offsetDays: -21,
            sortOrder: 0,
          },
          {
            id: "m2",
            eventTypeId: "t1",
            title: "Dia do evento",
            description: null,
            offsetDays: 0,
            sortOrder: 1,
          },
        ],
        items: [
          {
            id: "i1",
            eventTypeId: "t1",
            title: "Arte de divulgacao",
            description: null,
            kind: "activity",
            area: "Divulgacao",
            priority: "high",
            offsetDays: -14,
            sortOrder: 0,
          },
        ],
      }
    );

    expect(built.planningStartDate).toBe("2026-11-14");
    expect(built.endDate).toBe("2026-12-12");
    expect(built.milestones[0].targetDate).toBe("2026-11-21");
    expect(built.milestones[1].targetDate).toBe("2026-12-12");
    expect(built.items[0].dueDate).toBe("2026-11-28");
    expect(built.items[0].status).toBe("todo");
  });

  it("replica evento anterior recalculando datas, resetando status e respeitando keepAssignees", () => {
    const source = {
      startDate: "2025-12-13",
      endDate: "2025-12-13",
      planningStartDate: "2025-11-16",
      milestones: [
        {
          id: "ms-1",
          eventId: "ev-1",
          title: "Alinhamento inicial",
          description: null,
          targetDate: "2025-11-23",
          status: "checked_in" as const,
          checkedInAt: "2025-11-23T15:00:00.000Z",
          notes: null,
          sortOrder: 0,
        },
      ],
      items: [
        {
          id: "it-1",
          eventId: "ev-1",
          title: "Arte de divulgacao",
          description: null,
          kind: "activity" as const,
          area: "Divulgacao",
          status: "done" as const,
          priority: "high" as const,
          dueDate: "2025-11-29",
          externalContact: null,
          assignToAll: false,
          assigneeIds: ["vol-lorena", "vol-duda"],
          position: 0,
          completedAt: "2025-11-28T18:00:00.000Z",
          createdAt: "2025-11-16T10:00:00.000Z",
        },
      ],
    };

    const withAssignees = buildReplicatedEvent(source, {
      newStartDate: "2026-12-12",
      keepAssignees: true,
      copyMilestones: true,
      copyItems: true,
    });

    expect(withAssignees.deltaDays).toBe(364);
    expect(withAssignees.planningStartDate).toBe("2026-11-15");
    expect(withAssignees.milestones[0].targetDate).toBe("2026-11-22");
    expect(withAssignees.milestones[0].status).toBe("pending");
    expect(withAssignees.items[0].dueDate).toBe("2026-11-28");
    expect(withAssignees.items[0].status).toBe("todo");
    expect(withAssignees.items[0].assigneeIds).toEqual([
      "vol-lorena",
      "vol-duda",
    ]);

    const withoutAssignees = buildReplicatedEvent(source, {
      newStartDate: "2026-12-12",
      keepAssignees: false,
      copyMilestones: true,
      copyItems: true,
    });

    expect(withoutAssignees.items[0].assigneeIds).toEqual([]);
  });

  it("preenche e limpa completedAt corretamente nas transicoes do Kanban", () => {
    const fixedNow = new Date("2026-12-04T12:00:00.000Z");
    const doneAt = resolveKanbanCompletedAt("done", null, fixedNow);
    expect(doneAt?.toISOString()).toBe("2026-12-04T12:00:00.000Z");

    const preserved = resolveKanbanCompletedAt("done", doneAt, new Date());
    expect(preserved).toBe(doneAt);

    const reopened = resolveKanbanCompletedAt("in_progress", doneAt, new Date());
    expect(reopened).toBeNull();
  });
});

describe("Calendario e sincronizacao Google Agenda", () => {
  it("gera arquivo ICS RFC 5545 valido com eventos e marcos", () => {
    const ics = generateIcsCalendar(
      "AVL Eventos",
      [
        {
          id: "ev-2026",
          entryType: "event",
          title: "Culto dia 12/12 - Encerramento AVL 2026",
          date: "2026-12-12",
          endDate: "2026-12-12",
          eventId: "ev-2026",
          eventTitle: "Culto dia 12/12 - Encerramento AVL 2026",
          status: "planning",
          theme: "Anos 2000",
          location: "Auditorio Principal",
        },
      ],
      new Date("2026-12-04T17:00:00.000Z")
    );

    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("SUMMARY:Culto dia 12/12 - Encerramento AVL 2026");
    expect(ics).toContain("DTSTART;VALUE=DATE:20261212");
    expect(ics).toContain("DTEND;VALUE=DATE:20261213");
    expect(ics).toContain("END:VCALENDAR");
  });

  it("monta URL de adicao rapida para Google Agenda e grades semanal/mensal", () => {
    const url = buildGoogleCalendarAddUrl({
      id: "ev-2026",
      entryType: "event",
      title: "Culto Encerramento AVL 2026",
      date: "2026-12-12",
      endDate: "2026-12-12",
      eventId: "ev-2026",
      eventTitle: "Culto Encerramento AVL 2026",
      status: "planning",
      theme: "Anos 2000",
    });

    expect(url).toContain("https://calendar.google.com/calendar/render?");
    expect(url).toContain("dates=20261212%2F20261213");

    const week = getWeekDates("2026-12-12"); // Sabado
    expect(week).toHaveLength(7);
    expect(week[0]).toBe("2026-12-07");
    expect(week[6]).toBe("2026-12-13");

    const monthGrid = getMonthGridDates(2026, 11); // Dezembro 2026
    expect(monthGrid).toHaveLength(42);
    expect(monthGrid).toContain("2026-12-12");
  });
});
