import {
  boolean,
  date,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

export const memberRoleEnum = pgEnum("member_role", [
  "organizer",
  "volunteer",
]);

export const memberKindEnum = pgEnum("member_kind", [
  "real_user",
  "managed_volunteer",
]);

export const eventStatusEnum = pgEnum("event_status", [
  "draft",
  "planning",
  "ready",
  "in_progress",
  "completed",
  "archived",
]);

export const milestoneStatusEnum = pgEnum("milestone_status", [
  "pending",
  "checked_in",
  "missed",
]);

export const itemKindEnum = pgEnum("item_kind", [
  "activity",
  "requirement",
  "validation",
  "demand",
  "integration",
]);

export const kanbanStatusEnum = pgEnum("kanban_status", [
  "backlog",
  "todo",
  "in_progress",
  "waiting_validation",
  "done",
]);

export const itemPriorityEnum = pgEnum("item_priority", [
  "low",
  "medium",
  "high",
  "urgent",
]);

export const groups = pgTable("groups", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  description: text("description"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const groupMembers = pgTable("group_members", {
  id: uuid("id").defaultRandom().primaryKey(),
  groupId: uuid("group_id")
    .notNull()
    .references(() => groups.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  email: text("email"),
  role: memberRoleEnum("role").default("volunteer").notNull(),
  memberKind: memberKindEnum("member_kind")
    .default("managed_volunteer")
    .notNull(),
  specialty: text("specialty"),
  phone: text("phone"),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const eventTypes = pgTable("event_types", {
  id: uuid("id").defaultRandom().primaryKey(),
  groupId: uuid("group_id")
    .notNull()
    .references(() => groups.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  description: text("description"),
  leadTimeDays: integer("lead_time_days").default(30).notNull(),
  defaultAreas: jsonb("default_areas")
    .$type<string[]>()
    .default(["Geral"])
    .notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const eventTypeMilestones = pgTable("event_type_milestones", {
  id: uuid("id").defaultRandom().primaryKey(),
  eventTypeId: uuid("event_type_id")
    .notNull()
    .references(() => eventTypes.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description"),
  offsetDays: integer("offset_days").notNull(),
  sortOrder: integer("sort_order").default(0).notNull(),
});

export const eventTypeItems = pgTable("event_type_items", {
  id: uuid("id").defaultRandom().primaryKey(),
  eventTypeId: uuid("event_type_id")
    .notNull()
    .references(() => eventTypes.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description"),
  kind: itemKindEnum("kind").default("activity").notNull(),
  area: text("area").default("Geral").notNull(),
  priority: itemPriorityEnum("priority").default("medium").notNull(),
  offsetDays: integer("offset_days").default(-7).notNull(),
  sortOrder: integer("sort_order").default(0).notNull(),
});

export const events = pgTable("events", {
  id: uuid("id").defaultRandom().primaryKey(),
  groupId: uuid("group_id")
    .notNull()
    .references(() => groups.id, { onDelete: "cascade" }),
  eventTypeId: uuid("event_type_id").references(() => eventTypes.id, {
    onDelete: "set null",
  }),
  sourceEventId: uuid("source_event_id"),
  title: text("title").notNull(),
  theme: text("theme"),
  description: text("description"),
  location: text("location"),
  status: eventStatusEnum("status").default("planning").notNull(),
  planningStartDate: date("planning_start_date", { mode: "string" }).notNull(),
  startDate: date("start_date", { mode: "string" }).notNull(),
  endDate: date("end_date", { mode: "string" }).notNull(),
  googleEventId: text("google_event_id"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const eventMilestones = pgTable("event_milestones", {
  id: uuid("id").defaultRandom().primaryKey(),
  eventId: uuid("event_id")
    .notNull()
    .references(() => events.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description"),
  targetDate: date("target_date", { mode: "string" }).notNull(),
  status: milestoneStatusEnum("status").default("pending").notNull(),
  checkedInAt: timestamp("checked_in_at", { withTimezone: true }),
  notes: text("notes"),
  sortOrder: integer("sort_order").default(0).notNull(),
});

export const eventItems = pgTable("event_items", {
  id: uuid("id").defaultRandom().primaryKey(),
  eventId: uuid("event_id")
    .notNull()
    .references(() => events.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description"),
  kind: itemKindEnum("kind").default("activity").notNull(),
  area: text("area").default("Geral").notNull(),
  status: kanbanStatusEnum("status").default("todo").notNull(),
  priority: itemPriorityEnum("priority").default("medium").notNull(),
  dueDate: date("due_date", { mode: "string" }),
  externalContact: text("external_contact"),
  assignToAll: boolean("assign_to_all").default(false).notNull(),
  position: integer("position").default(0).notNull(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const eventItemAssignees = pgTable(
  "event_item_assignees",
  {
    itemId: uuid("item_id")
      .notNull()
      .references(() => eventItems.id, { onDelete: "cascade" }),
    memberId: uuid("member_id")
      .notNull()
      .references(() => groupMembers.id, { onDelete: "cascade" }),
  },
  (table) => [primaryKey({ columns: [table.itemId, table.memberId] })]
);

export const googleCalendarConnections = pgTable(
  "google_calendar_connections",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    groupId: uuid("group_id")
      .notNull()
      .unique()
      .references(() => groups.id, { onDelete: "cascade" }),
    calendarId: text("calendar_id").default("primary").notNull(),
    calendarName: text("calendar_name").default("Agenda Principal").notNull(),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    lastSyncedAt: timestamp("last_synced_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  }
);
