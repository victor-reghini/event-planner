import type {
  EventDetailDTO,
  EventTypeDTO,
  KanbanStatus,
  Priority,
  ItemKind,
} from "../shared/types.ts";

const MS_PER_DAY = 86_400_000;

function parseIsoUtc(isoDate: string): number {
  const [year, month, day] = isoDate.split("-").map(Number);
  return Date.UTC(year, month - 1, day);
}

export function shiftIsoDate(isoDate: string, deltaDays: number): string {
  const shifted = new Date(parseIsoUtc(isoDate) + deltaDays * MS_PER_DAY);
  return shifted.toISOString().slice(0, 10);
}

export function diffIsoDays(fromIso: string, toIso: string): number {
  return Math.round((parseIsoUtc(toIso) - parseIsoUtc(fromIso)) / MS_PER_DAY);
}

export function slugifyGroupName(name: string): string {
  const base = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return base || "grupo";
}

export interface InstantiatedMilestoneInput {
  title: string;
  description: string | null;
  targetDate: string;
  status: "pending";
  sortOrder: number;
}

export interface InstantiatedItemInput {
  title: string;
  description: string | null;
  kind: ItemKind;
  area: string;
  status: KanbanStatus;
  priority: Priority;
  dueDate: string | null;
  externalContact: string | null;
  assignToAll: boolean;
  assigneeIds: string[];
  position: number;
}

export function buildEventFromType(
  input: {
    startDate: string;
    endDate?: string;
    planningStartDate?: string;
  },
  eventType: Pick<EventTypeDTO, "leadTimeDays" | "milestones" | "items">
): {
  planningStartDate: string;
  endDate: string;
  milestones: InstantiatedMilestoneInput[];
  items: InstantiatedItemInput[];
} {
  const planningStartDate =
    input.planningStartDate ??
    shiftIsoDate(input.startDate, -eventType.leadTimeDays);
  const endDate = input.endDate ?? input.startDate;

  const milestones: InstantiatedMilestoneInput[] = eventType.milestones.map(
    (m, index) => ({
      title: m.title,
      description: m.description,
      targetDate: shiftIsoDate(input.startDate, m.offsetDays),
      status: "pending",
      sortOrder: m.sortOrder ?? index,
    })
  );

  const items: InstantiatedItemInput[] = eventType.items.map((item, index) => ({
    title: item.title,
    description: item.description,
    kind: item.kind,
    area: item.area,
    status: "todo",
    priority: item.priority,
    dueDate: shiftIsoDate(input.startDate, item.offsetDays),
    externalContact: null,
    assignToAll: false,
    assigneeIds: [],
    position: item.sortOrder ?? index,
  }));

  return { planningStartDate, endDate, milestones, items };
}

export function buildReplicatedEvent(
  sourceEvent: Pick<
    EventDetailDTO,
    "startDate" | "endDate" | "planningStartDate" | "milestones" | "items"
  >,
  options: {
    newStartDate: string;
    newEndDate?: string;
    keepAssignees: boolean;
    copyMilestones: boolean;
    copyItems: boolean;
  }
): {
  deltaDays: number;
  planningStartDate: string;
  endDate: string;
  milestones: InstantiatedMilestoneInput[];
  items: InstantiatedItemInput[];
} {
  const deltaDays = diffIsoDays(sourceEvent.startDate, options.newStartDate);
  const planningStartDate = shiftIsoDate(
    sourceEvent.planningStartDate,
    deltaDays
  );
  const endDate =
    options.newEndDate ?? shiftIsoDate(sourceEvent.endDate, deltaDays);

  const milestones: InstantiatedMilestoneInput[] = options.copyMilestones
    ? sourceEvent.milestones.map((m, index) => ({
        title: m.title,
        description: m.description,
        targetDate: shiftIsoDate(m.targetDate, deltaDays),
        status: "pending",
        sortOrder: m.sortOrder ?? index,
      }))
    : [];

  const items: InstantiatedItemInput[] = options.copyItems
    ? sourceEvent.items.map((item, index) => ({
        title: item.title,
        description: item.description,
        kind: item.kind,
        area: item.area,
        status: item.status === "backlog" ? "backlog" : "todo",
        priority: item.priority,
        dueDate: item.dueDate ? shiftIsoDate(item.dueDate, deltaDays) : null,
        externalContact: item.externalContact,
        assignToAll: item.assignToAll,
        assigneeIds: options.keepAssignees ? [...item.assigneeIds] : [],
        position: item.position ?? index,
      }))
    : [];

  return {
    deltaDays,
    planningStartDate,
    endDate,
    milestones,
    items,
  };
}

export function resolveKanbanCompletedAt(
  nextStatus: KanbanStatus,
  currentCompletedAt: Date | null,
  now: Date = new Date()
): Date | null {
  if (nextStatus === "done") {
    return currentCompletedAt ?? now;
  }
  return null;
}
