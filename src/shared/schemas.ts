import { z } from "zod";

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const isoDateSchema = z
  .string()
  .regex(isoDateRegex, "Use o formato YYYY-MM-DD");

export const memberRoleSchema = z.enum(["organizer", "volunteer"]);
export const memberKindSchema = z.enum(["real_user", "managed_volunteer"]);
export const eventStatusSchema = z.enum([
  "draft",
  "planning",
  "ready",
  "in_progress",
  "completed",
  "archived",
]);
export const milestoneStatusSchema = z.enum(["pending", "checked_in", "missed"]);
export const itemKindSchema = z.enum([
  "activity",
  "requirement",
  "validation",
  "demand",
  "integration",
]);
export const kanbanStatusSchema = z.enum([
  "backlog",
  "todo",
  "in_progress",
  "waiting_validation",
  "done",
]);
export const prioritySchema = z.enum(["low", "medium", "high", "urgent"]);

export const createGroupSchema = z.object({
  name: z.string().trim().min(2, "Nome do grupo obrigatorio").max(120),
  description: z.string().trim().max(500).nullable().optional(),
});

export const updateGroupSchema = createGroupSchema.partial();

export const createMemberSchema = z
  .object({
    name: z.string().trim().min(2, "Nome obrigatorio").max(120),
    email: z.string().trim().email("E-mail invalido").nullable().optional(),
    role: memberRoleSchema.default("volunteer"),
    memberKind: memberKindSchema.default("managed_volunteer"),
    specialty: z.string().trim().max(120).nullable().optional(),
    phone: z.string().trim().max(40).nullable().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.memberKind === "real_user" && !data.email) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Usuarios reais precisam de um e-mail valido.",
        path: ["email"],
      });
    }
  });

export const updateMemberSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  email: z.string().trim().email("E-mail invalido").nullable().optional(),
  role: memberRoleSchema.optional(),
  memberKind: memberKindSchema.optional(),
  specialty: z.string().trim().max(120).nullable().optional(),
  phone: z.string().trim().max(40).nullable().optional(),
  isActive: z.boolean().optional(),
});

export const eventTypeMilestoneInputSchema = z.object({
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().max(400).nullable().optional(),
  offsetDays: z.number().int().min(-365).max(30),
  sortOrder: z.number().int().min(0).optional(),
});

export const eventTypeItemInputSchema = z.object({
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().max(500).nullable().optional(),
  kind: itemKindSchema.default("activity"),
  area: z.string().trim().min(1).max(80).default("Geral"),
  priority: prioritySchema.default("medium"),
  offsetDays: z.number().int().min(-365).max(30).default(-7),
  sortOrder: z.number().int().min(0).optional(),
});

export const createEventTypeSchema = z.object({
  name: z.string().trim().min(2, "Nome do tipo obrigatorio").max(120),
  description: z.string().trim().max(500).nullable().optional(),
  leadTimeDays: z.number().int().min(0).max(365).default(30),
  defaultAreas: z.array(z.string().trim().min(1).max(80)).default(["Geral"]),
  milestones: z.array(eventTypeMilestoneInputSchema).default([]),
  items: z.array(eventTypeItemInputSchema).default([]),
});

export const updateEventTypeSchema = createEventTypeSchema.partial();

export const createEventSchema = z.object({
  title: z.string().trim().min(2, "Titulo obrigatorio").max(160),
  theme: z.string().trim().max(120).nullable().optional(),
  description: z.string().trim().max(1000).nullable().optional(),
  location: z.string().trim().max(160).nullable().optional(),
  eventTypeId: z.string().uuid().nullable().optional(),
  status: eventStatusSchema.default("planning"),
  planningStartDate: isoDateSchema.optional(),
  startDate: isoDateSchema,
  endDate: isoDateSchema.optional(),
});

export const updateEventSchema = z.object({
  title: z.string().trim().min(2).max(160).optional(),
  theme: z.string().trim().max(120).nullable().optional(),
  description: z.string().trim().max(1000).nullable().optional(),
  location: z.string().trim().max(160).nullable().optional(),
  status: eventStatusSchema.optional(),
  planningStartDate: isoDateSchema.optional(),
  startDate: isoDateSchema.optional(),
  endDate: isoDateSchema.optional(),
});

export const replicateEventSchema = z.object({
  title: z.string().trim().min(2, "Titulo obrigatorio").max(160),
  theme: z.string().trim().max(120).nullable().optional(),
  location: z.string().trim().max(160).nullable().optional(),
  newStartDate: isoDateSchema,
  newEndDate: isoDateSchema.optional(),
  keepAssignees: z.boolean().default(true),
  copyMilestones: z.boolean().default(true),
  copyItems: z.boolean().default(true),
});

export const createMilestoneSchema = z.object({
  title: z.string().trim().min(2, "Titulo do marco obrigatorio").max(160),
  description: z.string().trim().max(400).nullable().optional(),
  targetDate: isoDateSchema,
  status: milestoneStatusSchema.default("pending"),
  notes: z.string().trim().max(500).nullable().optional(),
});

export const updateMilestoneSchema = z.object({
  title: z.string().trim().min(2).max(160).optional(),
  description: z.string().trim().max(400).nullable().optional(),
  targetDate: isoDateSchema.optional(),
  status: milestoneStatusSchema.optional(),
  notes: z.string().trim().max(500).nullable().optional(),
});

export const createItemSchema = z.object({
  title: z.string().trim().min(2, "Titulo do item obrigatorio").max(200),
  description: z.string().trim().max(1000).nullable().optional(),
  kind: itemKindSchema.default("activity"),
  area: z.string().trim().min(1).max(80).default("Geral"),
  status: kanbanStatusSchema.default("todo"),
  priority: prioritySchema.default("medium"),
  dueDate: isoDateSchema.nullable().optional(),
  externalContact: z.string().trim().max(120).nullable().optional(),
  assignToAll: z.boolean().default(false),
  assigneeIds: z.array(z.string().uuid()).default([]),
});

export const updateItemSchema = z.object({
  title: z.string().trim().min(2).max(200).optional(),
  description: z.string().trim().max(1000).nullable().optional(),
  kind: itemKindSchema.optional(),
  area: z.string().trim().min(1).max(80).optional(),
  status: kanbanStatusSchema.optional(),
  priority: prioritySchema.optional(),
  dueDate: isoDateSchema.nullable().optional(),
  externalContact: z.string().trim().max(120).nullable().optional(),
  assignToAll: z.boolean().optional(),
  assigneeIds: z.array(z.string().uuid()).optional(),
  position: z.number().int().min(0).optional(),
});
