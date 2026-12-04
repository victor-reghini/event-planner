export type MemberRole = "organizer" | "volunteer";
export type MemberKind = "real_user" | "managed_volunteer";

export type EventStatus =
  | "draft"
  | "planning"
  | "ready"
  | "in_progress"
  | "completed"
  | "archived";

export type MilestoneStatus = "pending" | "checked_in" | "missed";

export type ItemKind =
  | "activity"
  | "requirement"
  | "validation"
  | "demand"
  | "integration";

export type KanbanStatus =
  | "backlog"
  | "todo"
  | "in_progress"
  | "waiting_validation"
  | "done";

export type Priority = "low" | "medium" | "high" | "urgent";

export interface GroupDTO {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  createdAt: string;
}

export interface GroupMemberDTO {
  id: string;
  groupId: string;
  name: string;
  email: string | null;
  role: MemberRole;
  memberKind: MemberKind;
  specialty: string | null;
  phone: string | null;
  isActive: boolean;
  createdAt: string;
}

export interface EventTypeMilestoneDTO {
  id: string;
  eventTypeId: string;
  title: string;
  description: string | null;
  offsetDays: number;
  sortOrder: number;
}

export interface EventTypeItemDTO {
  id: string;
  eventTypeId: string;
  title: string;
  description: string | null;
  kind: ItemKind;
  area: string;
  priority: Priority;
  offsetDays: number;
  sortOrder: number;
}

export interface EventTypeDTO {
  id: string;
  groupId: string;
  name: string;
  description: string | null;
  leadTimeDays: number;
  defaultAreas: string[];
  createdAt: string;
  milestones: EventTypeMilestoneDTO[];
  items: EventTypeItemDTO[];
}

export interface EventMilestoneDTO {
  id: string;
  eventId: string;
  title: string;
  description: string | null;
  targetDate: string;
  status: MilestoneStatus;
  checkedInAt: string | null;
  notes: string | null;
  sortOrder: number;
}

export interface EventItemDTO {
  id: string;
  eventId: string;
  eventTitle?: string;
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
  completedAt: string | null;
  createdAt: string;
}

export interface EventSummaryDTO {
  id: string;
  groupId: string;
  eventTypeId: string | null;
  sourceEventId: string | null;
  title: string;
  theme: string | null;
  description: string | null;
  location: string | null;
  status: EventStatus;
  planningStartDate: string;
  startDate: string;
  endDate: string;
  googleEventId: string | null;
  createdAt: string;
  totalItems: number;
  doneItems: number;
  totalMilestones: number;
  checkedInMilestones: number;
}

export interface EventDetailDTO extends EventSummaryDTO {
  milestones: EventMilestoneDTO[];
  items: EventItemDTO[];
}

export interface CalendarEntryDTO {
  id: string;
  entryType: "event" | "milestone" | "item";
  title: string;
  date: string;
  endDate: string;
  eventId: string;
  eventTitle: string;
  status: string;
  area?: string | null;
  kind?: ItemKind | null;
  theme?: string | null;
  location?: string | null;
}

export interface GoogleCalendarStatusDTO {
  oauthConfigured: boolean;
  connected: boolean;
  calendarId: string | null;
  calendarName: string | null;
  lastSyncedAt: string | null;
  missingEnvVars: string[];
}
