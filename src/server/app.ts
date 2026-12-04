import { Hono } from "hono";
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "../db/client.ts";
import {
  eventItemAssignees,
  eventItems,
  eventMilestones,
  events,
  eventTypeItems,
  eventTypeMilestones,
  eventTypes,
  googleCalendarConnections,
  groupMembers,
  groups,
} from "../db/schema.ts";
import {
  buildEventFromType,
  buildReplicatedEvent,
  resolveKanbanCompletedAt,
  slugifyGroupName,
} from "../domain/planning.ts";
import { generateIcsCalendar } from "../domain/calendar.ts";
import {
  createEventSchema,
  createEventTypeSchema,
  createGroupSchema,
  createItemSchema,
  createMemberSchema,
  createMilestoneSchema,
  replicateEventSchema,
  updateEventSchema,
  updateEventTypeSchema,
  updateGroupSchema,
  updateItemSchema,
  updateMemberSchema,
  updateMilestoneSchema,
} from "../shared/schemas.ts";
import type {
  CalendarEntryDTO,
  EventDetailDTO,
  EventItemDTO,
  EventMilestoneDTO,
  EventSummaryDTO,
  EventTypeDTO,
  GoogleCalendarStatusDTO,
} from "../shared/types.ts";

export const app = new Hono().basePath("/api");

function parseJsonBody<T extends z.ZodTypeAny>(
  schema: T,
  raw: unknown
): { ok: true; data: z.infer<T> } | { ok: false; error: string } {
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return {
      ok: false,
      error: first ? `${first.path.join(".") || "dados"}: ${first.message}` : "Dados invalidos",
    };
  }
  return { ok: true, data: parsed.data };
}

function getGoogleOAuthEnv() {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim() || "";
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim() || "";
  const redirectUri = process.env.GOOGLE_REDIRECT_URI?.trim() || "";
  const missingEnvVars: string[] = [];
  if (!clientId) missingEnvVars.push("GOOGLE_CLIENT_ID");
  if (!clientSecret) missingEnvVars.push("GOOGLE_CLIENT_SECRET");
  if (!redirectUri) missingEnvVars.push("GOOGLE_REDIRECT_URI");
  return {
    configured: missingEnvVars.length === 0,
    clientId,
    clientSecret,
    redirectUri,
    missingEnvVars,
  };
}

async function fetchItemsWithAssignees(
  db: ReturnType<typeof getDb>,
  eventIds: string[],
  eventTitleMap?: Map<string, string>
): Promise<EventItemDTO[]> {
  if (eventIds.length === 0) return [];

  const rows = await db
    .select()
    .from(eventItems)
    .where(inArray(eventItems.eventId, eventIds))
    .orderBy(asc(eventItems.position), asc(eventItems.createdAt));

  if (rows.length === 0) return [];

  const itemIds = rows.map((r) => r.id);
  const assigneeRows = await db
    .select()
    .from(eventItemAssignees)
    .where(inArray(eventItemAssignees.itemId, itemIds));

  const assigneesByItem = new Map<string, string[]>();
  for (const row of assigneeRows) {
    const list = assigneesByItem.get(row.itemId) ?? [];
    list.push(row.memberId);
    assigneesByItem.set(row.itemId, list);
  }

  return rows.map((row) => ({
    id: row.id,
    eventId: row.eventId,
    eventTitle: eventTitleMap?.get(row.eventId),
    title: row.title,
    description: row.description,
    kind: row.kind,
    area: row.area,
    status: row.status,
    priority: row.priority,
    dueDate: row.dueDate,
    externalContact: row.externalContact,
    assignToAll: row.assignToAll,
    assigneeIds: assigneesByItem.get(row.id) ?? [],
    position: row.position,
    completedAt: row.completedAt ? row.completedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  }));
}

async function fetchEventDetail(
  db: ReturnType<typeof getDb>,
  eventId: string
): Promise<EventDetailDTO | null> {
  const [ev] = await db
    .select()
    .from(events)
    .where(eq(events.id, eventId))
    .limit(1);

  if (!ev) return null;

  const [milestonesRows, items] = await Promise.all([
    db
      .select()
      .from(eventMilestones)
      .where(eq(eventMilestones.eventId, eventId))
      .orderBy(asc(eventMilestones.targetDate), asc(eventMilestones.sortOrder)),
    fetchItemsWithAssignees(db, [eventId], new Map([[ev.id, ev.title]])),
  ]);

  const milestones: EventMilestoneDTO[] = milestonesRows.map((m) => ({
    id: m.id,
    eventId: m.eventId,
    title: m.title,
    description: m.description,
    targetDate: m.targetDate,
    status: m.status,
    checkedInAt: m.checkedInAt ? m.checkedInAt.toISOString() : null,
    notes: m.notes,
    sortOrder: m.sortOrder,
  }));

  return {
    id: ev.id,
    groupId: ev.groupId,
    eventTypeId: ev.eventTypeId,
    sourceEventId: ev.sourceEventId,
    title: ev.title,
    theme: ev.theme,
    description: ev.description,
    location: ev.location,
    status: ev.status,
    planningStartDate: ev.planningStartDate,
    startDate: ev.startDate,
    endDate: ev.endDate,
    googleEventId: ev.googleEventId,
    createdAt: ev.createdAt.toISOString(),
    totalItems: items.length,
    doneItems: items.filter((i) => i.status === "done").length,
    totalMilestones: milestones.length,
    checkedInMilestones: milestones.filter((m) => m.status === "checked_in")
      .length,
    milestones,
    items,
  };
}

app.get("/health", async (c) => {
  try {
    const db = getDb();
    await db.execute(sql`SELECT 1`);
    return c.json({ ok: true, database: "connected" });
  } catch (err) {
    return c.json(
      {
        ok: false,
        database: "error",
        message: err instanceof Error ? err.message : "Erro ao conectar ao banco",
      },
      500
    );
  }
});

// --- GRUPOS ---

app.get("/groups", async (c) => {
  const db = getDb();
  const rows = await db.select().from(groups).orderBy(asc(groups.createdAt));
  return c.json(
    rows.map((g) => ({
      id: g.id,
      name: g.name,
      slug: g.slug,
      description: g.description,
      createdAt: g.createdAt.toISOString(),
    }))
  );
});

app.post("/groups", async (c) => {
  const raw = await c.req.json().catch(() => null);
  const parsed = parseJsonBody(createGroupSchema, raw);
  if (!parsed.ok) return c.json({ error: parsed.error }, 400);

  const db = getDb();
  const baseSlug = slugifyGroupName(parsed.data.name);
  const existing = await db
    .select({ id: groups.id })
    .from(groups)
    .where(eq(groups.slug, baseSlug))
    .limit(1);
  const slug =
    existing.length > 0
      ? `${baseSlug}-${Date.now().toString(36).slice(-4)}`
      : baseSlug;

  const [created] = await db
    .insert(groups)
    .values({
      name: parsed.data.name,
      slug,
      description: parsed.data.description ?? null,
    })
    .returning();

  return c.json(
    {
      id: created.id,
      name: created.name,
      slug: created.slug,
      description: created.description,
      createdAt: created.createdAt.toISOString(),
    },
    201
  );
});

app.patch("/groups/:groupId", async (c) => {
  const groupId = c.req.param("groupId");
  const raw = await c.req.json().catch(() => null);
  const parsed = parseJsonBody(updateGroupSchema, raw);
  if (!parsed.ok) return c.json({ error: parsed.error }, 400);

  const db = getDb();
  const [updated] = await db
    .update(groups)
    .set({
      ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
      ...(parsed.data.description !== undefined
        ? { description: parsed.data.description }
        : {}),
    })
    .where(eq(groups.id, groupId))
    .returning();

  if (!updated) return c.json({ error: "Grupo nao encontrado" }, 404);
  return c.json({
    id: updated.id,
    name: updated.name,
    slug: updated.slug,
    description: updated.description,
    createdAt: updated.createdAt.toISOString(),
  });
});

// --- MEMBROS E VOLUNTARIOS ---

app.get("/groups/:groupId/members", async (c) => {
  const groupId = c.req.param("groupId");
  const db = getDb();
  const rows = await db
    .select()
    .from(groupMembers)
    .where(eq(groupMembers.groupId, groupId))
    .orderBy(asc(groupMembers.role), asc(groupMembers.name));

  return c.json(
    rows.map((m) => ({
      id: m.id,
      groupId: m.groupId,
      name: m.name,
      email: m.email,
      role: m.role,
      memberKind: m.memberKind,
      specialty: m.specialty,
      phone: m.phone,
      isActive: m.isActive,
      createdAt: m.createdAt.toISOString(),
    }))
  );
});

app.post("/groups/:groupId/members", async (c) => {
  const groupId = c.req.param("groupId");
  const raw = await c.req.json().catch(() => null);
  const parsed = parseJsonBody(createMemberSchema, raw);
  if (!parsed.ok) return c.json({ error: parsed.error }, 400);

  const db = getDb();
  const [created] = await db
    .insert(groupMembers)
    .values({
      groupId,
      name: parsed.data.name,
      email: parsed.data.email ?? null,
      role: parsed.data.role,
      memberKind: parsed.data.memberKind,
      specialty: parsed.data.specialty ?? null,
      phone: parsed.data.phone ?? null,
    })
    .returning();

  return c.json(
    {
      id: created.id,
      groupId: created.groupId,
      name: created.name,
      email: created.email,
      role: created.role,
      memberKind: created.memberKind,
      specialty: created.specialty,
      phone: created.phone,
      isActive: created.isActive,
      createdAt: created.createdAt.toISOString(),
    },
    201
  );
});

app.patch("/members/:memberId", async (c) => {
  const memberId = c.req.param("memberId");
  const raw = await c.req.json().catch(() => null);
  const parsed = parseJsonBody(updateMemberSchema, raw);
  if (!parsed.ok) return c.json({ error: parsed.error }, 400);

  const db = getDb();
  const [updated] = await db
    .update(groupMembers)
    .set({
      ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
      ...(parsed.data.email !== undefined ? { email: parsed.data.email } : {}),
      ...(parsed.data.role !== undefined ? { role: parsed.data.role } : {}),
      ...(parsed.data.memberKind !== undefined
        ? { memberKind: parsed.data.memberKind }
        : {}),
      ...(parsed.data.specialty !== undefined
        ? { specialty: parsed.data.specialty }
        : {}),
      ...(parsed.data.phone !== undefined ? { phone: parsed.data.phone } : {}),
      ...(parsed.data.isActive !== undefined
        ? { isActive: parsed.data.isActive }
        : {}),
    })
    .where(eq(groupMembers.id, memberId))
    .returning();

  if (!updated) return c.json({ error: "Membro nao encontrado" }, 404);
  return c.json({
    id: updated.id,
    groupId: updated.groupId,
    name: updated.name,
    email: updated.email,
    role: updated.role,
    memberKind: updated.memberKind,
    specialty: updated.specialty,
    phone: updated.phone,
    isActive: updated.isActive,
    createdAt: updated.createdAt.toISOString(),
  });
});

app.delete("/members/:memberId", async (c) => {
  const memberId = c.req.param("memberId");
  const db = getDb();
  const [deleted] = await db
    .delete(groupMembers)
    .where(eq(groupMembers.id, memberId))
    .returning({ id: groupMembers.id });

  if (!deleted) return c.json({ error: "Membro nao encontrado" }, 404);
  return c.json({ deleted: true, id: deleted.id });
});

// --- TIPOS DE EVENTO ---

app.get("/groups/:groupId/event-types", async (c) => {
  const groupId = c.req.param("groupId");
  const db = getDb();

  const typesRows = await db
    .select()
    .from(eventTypes)
    .where(eq(eventTypes.groupId, groupId))
    .orderBy(asc(eventTypes.name));

  if (typesRows.length === 0) return c.json([]);

  const typeIds = typesRows.map((t) => t.id);
  const [milestonesRows, itemsRows] = await Promise.all([
    db
      .select()
      .from(eventTypeMilestones)
      .where(inArray(eventTypeMilestones.eventTypeId, typeIds))
      .orderBy(
        asc(eventTypeMilestones.offsetDays),
        asc(eventTypeMilestones.sortOrder)
      ),
    db
      .select()
      .from(eventTypeItems)
      .where(inArray(eventTypeItems.eventTypeId, typeIds))
      .orderBy(asc(eventTypeItems.offsetDays), asc(eventTypeItems.sortOrder)),
  ]);

  const dto: EventTypeDTO[] = typesRows.map((t) => ({
    id: t.id,
    groupId: t.groupId,
    name: t.name,
    description: t.description,
    leadTimeDays: t.leadTimeDays,
    defaultAreas: t.defaultAreas,
    createdAt: t.createdAt.toISOString(),
    milestones: milestonesRows
      .filter((m) => m.eventTypeId === t.id)
      .map((m) => ({
        id: m.id,
        eventTypeId: m.eventTypeId,
        title: m.title,
        description: m.description,
        offsetDays: m.offsetDays,
        sortOrder: m.sortOrder,
      })),
    items: itemsRows
      .filter((i) => i.eventTypeId === t.id)
      .map((i) => ({
        id: i.id,
        eventTypeId: i.eventTypeId,
        title: i.title,
        description: i.description,
        kind: i.kind,
        area: i.area,
        priority: i.priority,
        offsetDays: i.offsetDays,
        sortOrder: i.sortOrder,
      })),
  }));

  return c.json(dto);
});

app.post("/groups/:groupId/event-types", async (c) => {
  const groupId = c.req.param("groupId");
  const raw = await c.req.json().catch(() => null);
  const parsed = parseJsonBody(createEventTypeSchema, raw);
  if (!parsed.ok) return c.json({ error: parsed.error }, 400);

  const db = getDb();
  const [created] = await db
    .insert(eventTypes)
    .values({
      groupId,
      name: parsed.data.name,
      description: parsed.data.description ?? null,
      leadTimeDays: parsed.data.leadTimeDays,
      defaultAreas:
        parsed.data.defaultAreas.length > 0
          ? parsed.data.defaultAreas
          : ["Geral"],
    })
    .returning();

  const milestones =
    parsed.data.milestones.length > 0
      ? await db
          .insert(eventTypeMilestones)
          .values(
            parsed.data.milestones.map((m, idx) => ({
              eventTypeId: created.id,
              title: m.title,
              description: m.description ?? null,
              offsetDays: m.offsetDays,
              sortOrder: m.sortOrder ?? idx,
            }))
          )
          .returning()
      : [];

  const items =
    parsed.data.items.length > 0
      ? await db
          .insert(eventTypeItems)
          .values(
            parsed.data.items.map((item, idx) => ({
              eventTypeId: created.id,
              title: item.title,
              description: item.description ?? null,
              kind: item.kind,
              area: item.area,
              priority: item.priority,
              offsetDays: item.offsetDays,
              sortOrder: item.sortOrder ?? idx,
            }))
          )
          .returning()
      : [];

  return c.json(
    {
      id: created.id,
      groupId: created.groupId,
      name: created.name,
      description: created.description,
      leadTimeDays: created.leadTimeDays,
      defaultAreas: created.defaultAreas,
      createdAt: created.createdAt.toISOString(),
      milestones,
      items,
    },
    201
  );
});

app.patch("/event-types/:typeId", async (c) => {
  const typeId = c.req.param("typeId");
  const raw = await c.req.json().catch(() => null);
  const parsed = parseJsonBody(updateEventTypeSchema, raw);
  if (!parsed.ok) return c.json({ error: parsed.error }, 400);

  const db = getDb();
  const [updated] = await db
    .update(eventTypes)
    .set({
      ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
      ...(parsed.data.description !== undefined
        ? { description: parsed.data.description }
        : {}),
      ...(parsed.data.leadTimeDays !== undefined
        ? { leadTimeDays: parsed.data.leadTimeDays }
        : {}),
      ...(parsed.data.defaultAreas !== undefined
        ? { defaultAreas: parsed.data.defaultAreas }
        : {}),
    })
    .where(eq(eventTypes.id, typeId))
    .returning();

  if (!updated) return c.json({ error: "Tipo de evento nao encontrado" }, 404);

  if (parsed.data.milestones !== undefined) {
    await db
      .delete(eventTypeMilestones)
      .where(eq(eventTypeMilestones.eventTypeId, typeId));
    if (parsed.data.milestones.length > 0) {
      await db.insert(eventTypeMilestones).values(
        parsed.data.milestones.map((m, idx) => ({
          eventTypeId: typeId,
          title: m.title,
          description: m.description ?? null,
          offsetDays: m.offsetDays,
          sortOrder: m.sortOrder ?? idx,
        }))
      );
    }
  }

  if (parsed.data.items !== undefined) {
    await db
      .delete(eventTypeItems)
      .where(eq(eventTypeItems.eventTypeId, typeId));
    if (parsed.data.items.length > 0) {
      await db.insert(eventTypeItems).values(
        parsed.data.items.map((item, idx) => ({
          eventTypeId: typeId,
          title: item.title,
          description: item.description ?? null,
          kind: item.kind,
          area: item.area,
          priority: item.priority,
          offsetDays: item.offsetDays,
          sortOrder: item.sortOrder ?? idx,
        }))
      );
    }
  }

  const [milestones, items] = await Promise.all([
    db
      .select()
      .from(eventTypeMilestones)
      .where(eq(eventTypeMilestones.eventTypeId, typeId))
      .orderBy(asc(eventTypeMilestones.offsetDays)),
    db
      .select()
      .from(eventTypeItems)
      .where(eq(eventTypeItems.eventTypeId, typeId))
      .orderBy(asc(eventTypeItems.offsetDays)),
  ]);

  return c.json({
    id: updated.id,
    groupId: updated.groupId,
    name: updated.name,
    description: updated.description,
    leadTimeDays: updated.leadTimeDays,
    defaultAreas: updated.defaultAreas,
    createdAt: updated.createdAt.toISOString(),
    milestones,
    items,
  });
});

app.delete("/event-types/:typeId", async (c) => {
  const typeId = c.req.param("typeId");
  const db = getDb();
  const [deleted] = await db
    .delete(eventTypes)
    .where(eq(eventTypes.id, typeId))
    .returning({ id: eventTypes.id });

  if (!deleted) return c.json({ error: "Tipo de evento nao encontrado" }, 404);
  return c.json({ deleted: true, id: deleted.id });
});

// --- EVENTOS E REPLICACAO ---

app.get("/groups/:groupId/events", async (c) => {
  const groupId = c.req.param("groupId");
  const db = getDb();

  const eventRows = await db
    .select()
    .from(events)
    .where(eq(events.groupId, groupId))
    .orderBy(desc(events.startDate));

  if (eventRows.length === 0) return c.json([]);

  const eventIds = eventRows.map((e) => e.id);
  const [itemRows, milestoneRows] = await Promise.all([
    db
      .select({
        eventId: eventItems.eventId,
        status: eventItems.status,
      })
      .from(eventItems)
      .where(inArray(eventItems.eventId, eventIds)),
    db
      .select({
        eventId: eventMilestones.eventId,
        status: eventMilestones.status,
      })
      .from(eventMilestones)
      .where(inArray(eventMilestones.eventId, eventIds)),
  ]);

  const summaries: EventSummaryDTO[] = eventRows.map((ev) => {
    const evItems = itemRows.filter((i) => i.eventId === ev.id);
    const evMilestones = milestoneRows.filter((m) => m.eventId === ev.id);
    return {
      id: ev.id,
      groupId: ev.groupId,
      eventTypeId: ev.eventTypeId,
      sourceEventId: ev.sourceEventId,
      title: ev.title,
      theme: ev.theme,
      description: ev.description,
      location: ev.location,
      status: ev.status,
      planningStartDate: ev.planningStartDate,
      startDate: ev.startDate,
      endDate: ev.endDate,
      googleEventId: ev.googleEventId,
      createdAt: ev.createdAt.toISOString(),
      totalItems: evItems.length,
      doneItems: evItems.filter((i) => i.status === "done").length,
      totalMilestones: evMilestones.length,
      checkedInMilestones: evMilestones.filter(
        (m) => m.status === "checked_in"
      ).length,
    };
  });

  return c.json(summaries);
});

app.post("/groups/:groupId/events", async (c) => {
  const groupId = c.req.param("groupId");
  const raw = await c.req.json().catch(() => null);
  const parsed = parseJsonBody(createEventSchema, raw);
  if (!parsed.ok) return c.json({ error: parsed.error }, 400);

  const db = getDb();
  let planningStartDate =
    parsed.data.planningStartDate ?? parsed.data.startDate;
  let endDate = parsed.data.endDate ?? parsed.data.startDate;
  let templateMilestones: ReturnType<typeof buildEventFromType>["milestones"] =
    [];
  let templateItems: ReturnType<typeof buildEventFromType>["items"] = [];

  if (parsed.data.eventTypeId) {
    const [typeRow] = await db
      .select()
      .from(eventTypes)
      .where(eq(eventTypes.id, parsed.data.eventTypeId))
      .limit(1);

    if (!typeRow) {
      return c.json({ error: "Tipo de evento informado nao existe" }, 404);
    }

    const [mRows, iRows] = await Promise.all([
      db
        .select()
        .from(eventTypeMilestones)
        .where(eq(eventTypeMilestones.eventTypeId, typeRow.id))
        .orderBy(asc(eventTypeMilestones.sortOrder)),
      db
        .select()
        .from(eventTypeItems)
        .where(eq(eventTypeItems.eventTypeId, typeRow.id))
        .orderBy(asc(eventTypeItems.sortOrder)),
    ]);

    const built = buildEventFromType(
      {
        startDate: parsed.data.startDate,
        endDate: parsed.data.endDate,
        planningStartDate: parsed.data.planningStartDate,
      },
      {
        leadTimeDays: typeRow.leadTimeDays,
        milestones: mRows,
        items: iRows,
      }
    );

    planningStartDate = built.planningStartDate;
    endDate = built.endDate;
    templateMilestones = built.milestones;
    templateItems = built.items;
  }

  const [created] = await db
    .insert(events)
    .values({
      groupId,
      eventTypeId: parsed.data.eventTypeId ?? null,
      title: parsed.data.title,
      theme: parsed.data.theme ?? null,
      description: parsed.data.description ?? null,
      location: parsed.data.location ?? null,
      status: parsed.data.status,
      planningStartDate,
      startDate: parsed.data.startDate,
      endDate,
    })
    .returning();

  if (templateMilestones.length > 0) {
    await db.insert(eventMilestones).values(
      templateMilestones.map((m) => ({
        eventId: created.id,
        title: m.title,
        description: m.description,
        targetDate: m.targetDate,
        status: m.status,
        sortOrder: m.sortOrder,
      }))
    );
  }

  if (templateItems.length > 0) {
    await db.insert(eventItems).values(
      templateItems.map((item) => ({
        eventId: created.id,
        title: item.title,
        description: item.description,
        kind: item.kind,
        area: item.area,
        status: item.status,
        priority: item.priority,
        dueDate: item.dueDate,
        assignToAll: false,
        position: item.position,
      }))
    );
  }

  const detail = await fetchEventDetail(db, created.id);
  return c.json(detail, 201);
});

app.get("/events/:eventId", async (c) => {
  const eventId = c.req.param("eventId");
  const db = getDb();
  const detail = await fetchEventDetail(db, eventId);
  if (!detail) return c.json({ error: "Evento nao encontrado" }, 404);
  return c.json(detail);
});

app.patch("/events/:eventId", async (c) => {
  const eventId = c.req.param("eventId");
  const raw = await c.req.json().catch(() => null);
  const parsed = parseJsonBody(updateEventSchema, raw);
  if (!parsed.ok) return c.json({ error: parsed.error }, 400);

  const db = getDb();
  const [updated] = await db
    .update(events)
    .set({
      ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
      ...(parsed.data.theme !== undefined ? { theme: parsed.data.theme } : {}),
      ...(parsed.data.description !== undefined
        ? { description: parsed.data.description }
        : {}),
      ...(parsed.data.location !== undefined
        ? { location: parsed.data.location }
        : {}),
      ...(parsed.data.status !== undefined
        ? { status: parsed.data.status }
        : {}),
      ...(parsed.data.planningStartDate !== undefined
        ? { planningStartDate: parsed.data.planningStartDate }
        : {}),
      ...(parsed.data.startDate !== undefined
        ? { startDate: parsed.data.startDate }
        : {}),
      ...(parsed.data.endDate !== undefined
        ? { endDate: parsed.data.endDate }
        : {}),
    })
    .where(eq(events.id, eventId))
    .returning({ id: events.id });

  if (!updated) return c.json({ error: "Evento nao encontrado" }, 404);
  const detail = await fetchEventDetail(db, updated.id);
  return c.json(detail);
});

app.delete("/events/:eventId", async (c) => {
  const eventId = c.req.param("eventId");
  const db = getDb();
  const [deleted] = await db
    .delete(events)
    .where(eq(events.id, eventId))
    .returning({ id: events.id });

  if (!deleted) return c.json({ error: "Evento nao encontrado" }, 404);
  return c.json({ deleted: true, id: deleted.id });
});

app.post("/events/:eventId/replicate", async (c) => {
  const eventId = c.req.param("eventId");
  const raw = await c.req.json().catch(() => null);
  const parsed = parseJsonBody(replicateEventSchema, raw);
  if (!parsed.ok) return c.json({ error: parsed.error }, 400);

  const db = getDb();
  const source = await fetchEventDetail(db, eventId);
  if (!source) return c.json({ error: "Evento de origem nao encontrado" }, 404);

  const plan = buildReplicatedEvent(source, {
    newStartDate: parsed.data.newStartDate,
    newEndDate: parsed.data.newEndDate,
    keepAssignees: parsed.data.keepAssignees,
    copyMilestones: parsed.data.copyMilestones,
    copyItems: parsed.data.copyItems,
  });

  const [created] = await db
    .insert(events)
    .values({
      groupId: source.groupId,
      eventTypeId: source.eventTypeId,
      sourceEventId: source.id,
      title: parsed.data.title,
      theme:
        parsed.data.theme !== undefined ? parsed.data.theme : source.theme,
      description: source.description,
      location:
        parsed.data.location !== undefined
          ? parsed.data.location
          : source.location,
      status: "planning",
      planningStartDate: plan.planningStartDate,
      startDate: parsed.data.newStartDate,
      endDate: plan.endDate,
    })
    .returning();

  if (plan.milestones.length > 0) {
    await db.insert(eventMilestones).values(
      plan.milestones.map((m) => ({
        eventId: created.id,
        title: m.title,
        description: m.description,
        targetDate: m.targetDate,
        status: m.status,
        sortOrder: m.sortOrder,
      }))
    );
  }

  if (plan.items.length > 0) {
    const insertedItems = await db
      .insert(eventItems)
      .values(
        plan.items.map((item) => ({
          eventId: created.id,
          title: item.title,
          description: item.description,
          kind: item.kind,
          area: item.area,
          status: item.status,
          priority: item.priority,
          dueDate: item.dueDate,
          externalContact: item.externalContact,
          assignToAll: item.assignToAll,
          position: item.position,
        }))
      )
      .returning();

    const assigneePairs: { itemId: string; memberId: string }[] = [];
    insertedItems.forEach((inserted, idx) => {
      const sourceAssigneeIds = plan.items[idx]?.assigneeIds ?? [];
      for (const memberId of sourceAssigneeIds) {
        assigneePairs.push({ itemId: inserted.id, memberId });
      }
    });

    if (assigneePairs.length > 0) {
      await db.insert(eventItemAssignees).values(assigneePairs);
    }
  }

  const detail = await fetchEventDetail(db, created.id);
  return c.json(detail, 201);
});

// --- MARCOS DE CHECK-IN ---

app.post("/events/:eventId/milestones", async (c) => {
  const eventId = c.req.param("eventId");
  const raw = await c.req.json().catch(() => null);
  const parsed = parseJsonBody(createMilestoneSchema, raw);
  if (!parsed.ok) return c.json({ error: parsed.error }, 400);

  const db = getDb();
  const [created] = await db
    .insert(eventMilestones)
    .values({
      eventId,
      title: parsed.data.title,
      description: parsed.data.description ?? null,
      targetDate: parsed.data.targetDate,
      status: parsed.data.status,
      checkedInAt: parsed.data.status === "checked_in" ? new Date() : null,
      notes: parsed.data.notes ?? null,
    })
    .returning();

  return c.json(
    {
      ...created,
      checkedInAt: created.checkedInAt
        ? created.checkedInAt.toISOString()
        : null,
    },
    201
  );
});

app.patch("/milestones/:milestoneId", async (c) => {
  const milestoneId = c.req.param("milestoneId");
  const raw = await c.req.json().catch(() => null);
  const parsed = parseJsonBody(updateMilestoneSchema, raw);
  if (!parsed.ok) return c.json({ error: parsed.error }, 400);

  const db = getDb();
  const [updated] = await db
    .update(eventMilestones)
    .set({
      ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
      ...(parsed.data.description !== undefined
        ? { description: parsed.data.description }
        : {}),
      ...(parsed.data.targetDate !== undefined
        ? { targetDate: parsed.data.targetDate }
        : {}),
      ...(parsed.data.notes !== undefined ? { notes: parsed.data.notes } : {}),
      ...(parsed.data.status !== undefined
        ? {
            status: parsed.data.status,
            checkedInAt:
              parsed.data.status === "checked_in" ? new Date() : null,
          }
        : {}),
    })
    .where(eq(eventMilestones.id, milestoneId))
    .returning();

  if (!updated) return c.json({ error: "Marco nao encontrado" }, 404);
  return c.json({
    ...updated,
    checkedInAt: updated.checkedInAt ? updated.checkedInAt.toISOString() : null,
  });
});

app.delete("/milestones/:milestoneId", async (c) => {
  const milestoneId = c.req.param("milestoneId");
  const db = getDb();
  const [deleted] = await db
    .delete(eventMilestones)
    .where(eq(eventMilestones.id, milestoneId))
    .returning({ id: eventMilestones.id });

  if (!deleted) return c.json({ error: "Marco nao encontrado" }, 404);
  return c.json({ deleted: true, id: deleted.id });
});

// --- ITENS / ATIVIDADES KANBAN ---

app.get("/groups/:groupId/items", async (c) => {
  const groupId = c.req.param("groupId");
  const eventIdFilter = c.req.query("eventId");
  const memberIdFilter = c.req.query("memberId");
  const kindFilter = c.req.query("kind");
  const areaFilter = c.req.query("area");

  const db = getDb();
  const groupEvents = await db
    .select({ id: events.id, title: events.title })
    .from(events)
    .where(eq(events.groupId, groupId));

  if (groupEvents.length === 0) return c.json([]);

  const eventTitleMap = new Map(groupEvents.map((e) => [e.id, e.title]));
  const targetEventIds = eventIdFilter
    ? groupEvents.filter((e) => e.id === eventIdFilter).map((e) => e.id)
    : groupEvents.map((e) => e.id);

  let items = await fetchItemsWithAssignees(db, targetEventIds, eventTitleMap);

  if (memberIdFilter) {
    items = items.filter(
      (i) => i.assignToAll || i.assigneeIds.includes(memberIdFilter)
    );
  }
  if (kindFilter) {
    items = items.filter((i) => i.kind === kindFilter);
  }
  if (areaFilter) {
    items = items.filter((i) => i.area === areaFilter);
  }

  return c.json(items);
});

app.post("/events/:eventId/items", async (c) => {
  const eventId = c.req.param("eventId");
  const raw = await c.req.json().catch(() => null);
  const parsed = parseJsonBody(createItemSchema, raw);
  if (!parsed.ok) return c.json({ error: parsed.error }, 400);

  const db = getDb();
  const [created] = await db
    .insert(eventItems)
    .values({
      eventId,
      title: parsed.data.title,
      description: parsed.data.description ?? null,
      kind: parsed.data.kind,
      area: parsed.data.area,
      status: parsed.data.status,
      priority: parsed.data.priority,
      dueDate: parsed.data.dueDate ?? null,
      externalContact: parsed.data.externalContact ?? null,
      assignToAll: parsed.data.assignToAll,
      completedAt: resolveKanbanCompletedAt(parsed.data.status, null),
    })
    .returning();

  if (!parsed.data.assignToAll && parsed.data.assigneeIds.length > 0) {
    await db.insert(eventItemAssignees).values(
      parsed.data.assigneeIds.map((memberId) => ({
        itemId: created.id,
        memberId,
      }))
    );
  }

  return c.json(
    {
      id: created.id,
      eventId: created.eventId,
      title: created.title,
      description: created.description,
      kind: created.kind,
      area: created.area,
      status: created.status,
      priority: created.priority,
      dueDate: created.dueDate,
      externalContact: created.externalContact,
      assignToAll: created.assignToAll,
      assigneeIds: parsed.data.assignToAll ? [] : parsed.data.assigneeIds,
      position: created.position,
      completedAt: created.completedAt
        ? created.completedAt.toISOString()
        : null,
      createdAt: created.createdAt.toISOString(),
    },
    201
  );
});

app.patch("/items/:itemId", async (c) => {
  const itemId = c.req.param("itemId");
  const raw = await c.req.json().catch(() => null);
  const parsed = parseJsonBody(updateItemSchema, raw);
  if (!parsed.ok) return c.json({ error: parsed.error }, 400);

  const db = getDb();
  const [current] = await db
    .select()
    .from(eventItems)
    .where(eq(eventItems.id, itemId))
    .limit(1);

  if (!current) return c.json({ error: "Item nao encontrado" }, 404);

  const nextStatus = parsed.data.status ?? current.status;
  const nextCompletedAt =
    parsed.data.status !== undefined
      ? resolveKanbanCompletedAt(nextStatus, current.completedAt)
      : current.completedAt;

  const [updated] = await db
    .update(eventItems)
    .set({
      ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
      ...(parsed.data.description !== undefined
        ? { description: parsed.data.description }
        : {}),
      ...(parsed.data.kind !== undefined ? { kind: parsed.data.kind } : {}),
      ...(parsed.data.area !== undefined ? { area: parsed.data.area } : {}),
      ...(parsed.data.status !== undefined
        ? { status: parsed.data.status, completedAt: nextCompletedAt }
        : {}),
      ...(parsed.data.priority !== undefined
        ? { priority: parsed.data.priority }
        : {}),
      ...(parsed.data.dueDate !== undefined
        ? { dueDate: parsed.data.dueDate }
        : {}),
      ...(parsed.data.externalContact !== undefined
        ? { externalContact: parsed.data.externalContact }
        : {}),
      ...(parsed.data.assignToAll !== undefined
        ? { assignToAll: parsed.data.assignToAll }
        : {}),
      ...(parsed.data.position !== undefined
        ? { position: parsed.data.position }
        : {}),
    })
    .where(eq(eventItems.id, itemId))
    .returning();

  if (parsed.data.assigneeIds !== undefined || parsed.data.assignToAll === true) {
    await db
      .delete(eventItemAssignees)
      .where(eq(eventItemAssignees.itemId, itemId));

    const nextAssignees = updated.assignToAll
      ? []
      : parsed.data.assigneeIds ?? [];
    if (nextAssignees.length > 0) {
      await db.insert(eventItemAssignees).values(
        nextAssignees.map((memberId) => ({
          itemId,
          memberId,
        }))
      );
    }
  }

  const assigneeRows = await db
    .select({ memberId: eventItemAssignees.memberId })
    .from(eventItemAssignees)
    .where(eq(eventItemAssignees.itemId, itemId));

  return c.json({
    id: updated.id,
    eventId: updated.eventId,
    title: updated.title,
    description: updated.description,
    kind: updated.kind,
    area: updated.area,
    status: updated.status,
    priority: updated.priority,
    dueDate: updated.dueDate,
    externalContact: updated.externalContact,
    assignToAll: updated.assignToAll,
    assigneeIds: assigneeRows.map((a) => a.memberId),
    position: updated.position,
    completedAt: updated.completedAt ? updated.completedAt.toISOString() : null,
    createdAt: updated.createdAt.toISOString(),
  });
});

app.delete("/items/:itemId", async (c) => {
  const itemId = c.req.param("itemId");
  const db = getDb();
  const [deleted] = await db
    .delete(eventItems)
    .where(eq(eventItems.id, itemId))
    .returning({ id: eventItems.id });

  if (!deleted) return c.json({ error: "Item nao encontrado" }, 404);
  return c.json({ deleted: true, id: deleted.id });
});

// --- CALENDARIO E SINCRONIZACAO GOOGLE AGENDA ---

async function buildGroupCalendarEntries(
  db: ReturnType<typeof getDb>,
  groupId: string
): Promise<CalendarEntryDTO[]> {
  const groupEvents = await db
    .select()
    .from(events)
    .where(eq(events.groupId, groupId))
    .orderBy(asc(events.startDate));

  if (groupEvents.length === 0) return [];

  const eventIds = groupEvents.map((e) => e.id);
  const eventMap = new Map(groupEvents.map((e) => [e.id, e]));

  const [milestonesRows, itemRows] = await Promise.all([
    db
      .select()
      .from(eventMilestones)
      .where(inArray(eventMilestones.eventId, eventIds)),
    db
      .select()
      .from(eventItems)
      .where(inArray(eventItems.eventId, eventIds)),
  ]);

  const entries: CalendarEntryDTO[] = [];

  for (const ev of groupEvents) {
    entries.push({
      id: ev.id,
      entryType: "event",
      title: ev.title,
      date: ev.startDate,
      endDate: ev.endDate,
      eventId: ev.id,
      eventTitle: ev.title,
      status: ev.status,
      theme: ev.theme,
      location: ev.location,
    });
  }

  for (const m of milestonesRows) {
    const ev = eventMap.get(m.eventId);
    if (!ev) continue;
    entries.push({
      id: m.id,
      entryType: "milestone",
      title: m.title,
      date: m.targetDate,
      endDate: m.targetDate,
      eventId: ev.id,
      eventTitle: ev.title,
      status: m.status,
      theme: ev.theme,
      location: ev.location,
    });
  }

  for (const item of itemRows) {
    if (!item.dueDate) continue;
    const ev = eventMap.get(item.eventId);
    if (!ev) continue;
    entries.push({
      id: item.id,
      entryType: "item",
      title: item.title,
      date: item.dueDate,
      endDate: item.dueDate,
      eventId: ev.id,
      eventTitle: ev.title,
      status: item.status,
      area: item.area,
      kind: item.kind,
      theme: ev.theme,
    });
  }

  return entries.sort((a, b) => a.date.localeCompare(b.date));
}

async function getGoogleStatus(
  db: ReturnType<typeof getDb>,
  groupId: string
): Promise<GoogleCalendarStatusDTO> {
  const oauth = getGoogleOAuthEnv();
  const [conn] = await db
    .select({
      calendarId: googleCalendarConnections.calendarId,
      calendarName: googleCalendarConnections.calendarName,
      refreshToken: googleCalendarConnections.refreshToken,
      accessToken: googleCalendarConnections.accessToken,
      lastSyncedAt: googleCalendarConnections.lastSyncedAt,
    })
    .from(googleCalendarConnections)
    .where(eq(googleCalendarConnections.groupId, groupId))
    .limit(1);

  return {
    oauthConfigured: oauth.configured,
    connected: Boolean(conn?.accessToken || conn?.refreshToken),
    calendarId: conn?.calendarId ?? null,
    calendarName: conn?.calendarName ?? null,
    lastSyncedAt: conn?.lastSyncedAt ? conn.lastSyncedAt.toISOString() : null,
    missingEnvVars: oauth.missingEnvVars,
  };
}

app.get("/groups/:groupId/calendar", async (c) => {
  const groupId = c.req.param("groupId");
  const from = c.req.query("from");
  const to = c.req.query("to");

  const db = getDb();
  const [allEntries, googleStatus] = await Promise.all([
    buildGroupCalendarEntries(db, groupId),
    getGoogleStatus(db, groupId),
  ]);

  const entries = allEntries.filter((e) => {
    if (from && e.endDate < from) return false;
    if (to && e.date > to) return false;
    return true;
  });

  return c.json({ entries, googleStatus });
});

app.get("/groups/:groupId/calendar/export.ics", async (c) => {
  const groupId = c.req.param("groupId");
  const db = getDb();

  const [group] = await db
    .select({ name: groups.name, slug: groups.slug })
    .from(groups)
    .where(eq(groups.id, groupId))
    .limit(1);

  if (!group) return c.json({ error: "Grupo nao encontrado" }, 404);

  const entries = await buildGroupCalendarEntries(db, groupId);
  const icsContent = generateIcsCalendar(group.name, entries);

  return new Response(icsContent, {
    status: 200,
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${group.slug}-agenda.ics"`,
    },
  });
});

app.get("/groups/:groupId/calendar/google/status", async (c) => {
  const groupId = c.req.param("groupId");
  const db = getDb();
  const status = await getGoogleStatus(db, groupId);
  return c.json(status);
});

app.post("/groups/:groupId/calendar/google/auth-url", async (c) => {
  const groupId = c.req.param("groupId");
  const oauth = getGoogleOAuthEnv();

  if (!oauth.configured) {
    return c.json(
      {
        configured: false,
        missingEnvVars: oauth.missingEnvVars,
        message:
          "Credenciais OAuth do Google Agenda nao estao configuradas neste ambiente. Defina GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET e GOOGLE_REDIRECT_URI ou use a exportacao .ics e links diretos do Google Agenda.",
      },
      200
    );
  }

  const params = new URLSearchParams({
    client_id: oauth.clientId,
    redirect_uri: oauth.redirectUri,
    response_type: "code",
    access_type: "offline",
    prompt: "consent",
    scope: "https://www.googleapis.com/auth/calendar.events",
    state: groupId,
  });

  return c.json({
    configured: true,
    authUrl: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`,
  });
});

app.get("/calendar/google/callback", async (c) => {
  const code = c.req.query("code");
  const groupId = c.req.query("state");
  const oauth = getGoogleOAuthEnv();

  if (!oauth.configured || !code || !groupId) {
    return c.json(
      {
        error:
          "Parametros OAuth incompletos ou variaveis GOOGLE_CLIENT_* nao configuradas.",
      },
      400
    );
  }

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: oauth.clientId,
      client_secret: oauth.clientSecret,
      redirect_uri: oauth.redirectUri,
      grant_type: "authorization_code",
    }),
  });

  if (!tokenRes.ok) {
    return c.json({ error: "Falha ao trocar codigo OAuth com o Google" }, 502);
  }

  const tokens = (await tokenRes.json()) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
  };

  const db = getDb();
  const expiresAt = tokens.expires_in
    ? new Date(Date.now() + tokens.expires_in * 1000)
    : null;

  await db
    .insert(googleCalendarConnections)
    .values({
      groupId,
      calendarId: "primary",
      calendarName: "Google Agenda",
      accessToken: tokens.access_token ?? null,
      refreshToken: tokens.refresh_token ?? null,
      expiresAt,
    })
    .onConflictDoUpdate({
      target: googleCalendarConnections.groupId,
      set: {
        accessToken: tokens.access_token ?? null,
        ...(tokens.refresh_token
          ? { refreshToken: tokens.refresh_token }
          : {}),
        expiresAt,
      },
    });

  return c.redirect("/?calendarSync=connected");
});

app.post("/groups/:groupId/calendar/google/sync", async (c) => {
  const groupId = c.req.param("groupId");
  const db = getDb();
  const oauth = getGoogleOAuthEnv();

  const [conn] = await db
    .select()
    .from(googleCalendarConnections)
    .where(eq(googleCalendarConnections.groupId, groupId))
    .limit(1);

  if (!conn || !conn.accessToken) {
    return c.json(
      {
        synced: false,
        message: oauth.configured
          ? "Grupo ainda nao autenticado com o Google Agenda. Conecte primeiro via OAuth."
          : "Credenciais OAuth do Google nao configuradas neste ambiente. Use Exportar .ics para importar no Google Agenda.",
      },
      400
    );
  }

  let accessToken = conn.accessToken;
  if (
    conn.expiresAt &&
    conn.expiresAt.getTime() < Date.now() + 60_000 &&
    conn.refreshToken &&
    oauth.configured
  ) {
    const refreshRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: oauth.clientId,
        client_secret: oauth.clientSecret,
        refresh_token: conn.refreshToken,
        grant_type: "refresh_token",
      }),
    });
    if (refreshRes.ok) {
      const refreshed = (await refreshRes.json()) as {
        access_token?: string;
        expires_in?: number;
      };
      if (refreshed.access_token) {
        accessToken = refreshed.access_token;
      }
    }
  }

  const groupEvents = await db
    .select()
    .from(events)
    .where(eq(events.groupId, groupId));

  let syncedCount = 0;
  for (const ev of groupEvents) {
    const endExclusive = new Date(
      Date.parse(`${ev.endDate}T00:00:00Z`) + 86_400_000
    )
      .toISOString()
      .slice(0, 10);

    const payload = {
      summary: ev.title,
      location: ev.location ?? undefined,
      description: [ev.theme ? `Tema: ${ev.theme}` : "", ev.description ?? ""]
        .filter(Boolean)
        .join("\n"),
      start: { date: ev.startDate },
      end: { date: endExclusive },
    };

    const url = ev.googleEventId
      ? `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(conn.calendarId)}/events/${encodeURIComponent(ev.googleEventId)}`
      : `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(conn.calendarId)}/events`;

    const res = await fetch(url, {
      method: ev.googleEventId ? "PATCH" : "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    if (res.ok) {
      const created = (await res.json()) as { id?: string };
      if (created.id && !ev.googleEventId) {
        await db
          .update(events)
          .set({ googleEventId: created.id })
          .where(and(eq(events.id, ev.id), eq(events.groupId, groupId)));
      }
      syncedCount += 1;
    }
  }

  await db
    .update(googleCalendarConnections)
    .set({ lastSyncedAt: new Date() })
    .where(eq(googleCalendarConnections.id, conn.id));

  return c.json({
    synced: true,
    syncedEvents: syncedCount,
    lastSyncedAt: new Date().toISOString(),
  });
});
