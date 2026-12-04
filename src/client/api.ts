import type {
  CalendarEntryDTO,
  EventDetailDTO,
  EventItemDTO,
  EventMilestoneDTO,
  EventSummaryDTO,
  EventTypeDTO,
  GoogleCalendarStatusDTO,
  GroupDTO,
  GroupMemberDTO,
} from "../shared/types.ts";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });

  if (!res.ok) {
    let message = `Erro HTTP ${res.status}`;
    try {
      const body = (await res.json()) as { error?: string; message?: string };
      message = body.error || body.message || message;
    } catch {
      // ignore non-json body
    }
    throw new Error(message);
  }

  return (await res.json()) as T;
}

export const api = {
  getGroups: () => request<GroupDTO[]>("/api/groups"),
  createGroup: (payload: { name: string; description?: string | null }) =>
    request<GroupDTO>("/api/groups", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getMembers: (groupId: string) =>
    request<GroupMemberDTO[]>(`/api/groups/${groupId}/members`),
  createMember: (
    groupId: string,
    payload: {
      name: string;
      email?: string | null;
      role: "organizer" | "volunteer";
      memberKind: "real_user" | "managed_volunteer";
      specialty?: string | null;
      phone?: string | null;
    }
  ) =>
    request<GroupMemberDTO>(`/api/groups/${groupId}/members`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateMember: (
    memberId: string,
    payload: Partial<{
      name: string;
      email: string | null;
      role: "organizer" | "volunteer";
      memberKind: "real_user" | "managed_volunteer";
      specialty: string | null;
      phone: string | null;
      isActive: boolean;
    }>
  ) =>
    request<GroupMemberDTO>(`/api/members/${memberId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  deleteMember: (memberId: string) =>
    request<{ deleted: boolean }>(`/api/members/${memberId}`, {
      method: "DELETE",
    }),

  getEventTypes: (groupId: string) =>
    request<EventTypeDTO[]>(`/api/groups/${groupId}/event-types`),
  createEventType: (
    groupId: string,
    payload: {
      name: string;
      description?: string | null;
      leadTimeDays: number;
      defaultAreas: string[];
      milestones: {
        title: string;
        description?: string | null;
        offsetDays: number;
      }[];
      items: {
        title: string;
        description?: string | null;
        kind: string;
        area: string;
        priority: string;
        offsetDays: number;
      }[];
    }
  ) =>
    request<EventTypeDTO>(`/api/groups/${groupId}/event-types`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  deleteEventType: (typeId: string) =>
    request<{ deleted: boolean }>(`/api/event-types/${typeId}`, {
      method: "DELETE",
    }),

  getEvents: (groupId: string) =>
    request<EventSummaryDTO[]>(`/api/groups/${groupId}/events`),
  getEventDetail: (eventId: string) =>
    request<EventDetailDTO>(`/api/events/${eventId}`),
  createEvent: (
    groupId: string,
    payload: {
      title: string;
      theme?: string | null;
      description?: string | null;
      location?: string | null;
      eventTypeId?: string | null;
      planningStartDate?: string;
      startDate: string;
      endDate?: string;
    }
  ) =>
    request<EventDetailDTO>(`/api/groups/${groupId}/events`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateEvent: (
    eventId: string,
    payload: Partial<{
      title: string;
      theme: string | null;
      description: string | null;
      location: string | null;
      status: string;
      planningStartDate: string;
      startDate: string;
      endDate: string;
    }>
  ) =>
    request<EventDetailDTO>(`/api/events/${eventId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  replicateEvent: (
    eventId: string,
    payload: {
      title: string;
      theme?: string | null;
      location?: string | null;
      newStartDate: string;
      newEndDate?: string;
      keepAssignees: boolean;
      copyMilestones: boolean;
      copyItems: boolean;
    }
  ) =>
    request<EventDetailDTO>(`/api/events/${eventId}/replicate`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  createMilestone: (
    eventId: string,
    payload: {
      title: string;
      description?: string | null;
      targetDate: string;
    }
  ) =>
    request<EventMilestoneDTO>(`/api/events/${eventId}/milestones`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateMilestone: (
    milestoneId: string,
    payload: Partial<{
      title: string;
      status: "pending" | "checked_in" | "missed";
      targetDate: string;
      notes: string | null;
    }>
  ) =>
    request<EventMilestoneDTO>(`/api/milestones/${milestoneId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  deleteMilestone: (milestoneId: string) =>
    request<{ deleted: boolean }>(`/api/milestones/${milestoneId}`, {
      method: "DELETE",
    }),

  getGroupItems: (
    groupId: string,
    filters?: {
      eventId?: string;
      memberId?: string;
      kind?: string;
      area?: string;
    }
  ) => {
    const params = new URLSearchParams();
    if (filters?.eventId) params.set("eventId", filters.eventId);
    if (filters?.memberId) params.set("memberId", filters.memberId);
    if (filters?.kind) params.set("kind", filters.kind);
    if (filters?.area) params.set("area", filters.area);
    const qs = params.toString();
    return request<EventItemDTO[]>(
      `/api/groups/${groupId}/items${qs ? `?${qs}` : ""}`
    );
  },
  createItem: (
    eventId: string,
    payload: {
      title: string;
      description?: string | null;
      kind: string;
      area: string;
      status: string;
      priority: string;
      dueDate?: string | null;
      externalContact?: string | null;
      assignToAll: boolean;
      assigneeIds: string[];
    }
  ) =>
    request<EventItemDTO>(`/api/events/${eventId}/items`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateItem: (
    itemId: string,
    payload: Partial<{
      title: string;
      description: string | null;
      kind: string;
      area: string;
      status: string;
      priority: string;
      dueDate: string | null;
      externalContact: string | null;
      assignToAll: boolean;
      assigneeIds: string[];
    }>
  ) =>
    request<EventItemDTO>(`/api/items/${itemId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  deleteItem: (itemId: string) =>
    request<{ deleted: boolean }>(`/api/items/${itemId}`, {
      method: "DELETE",
    }),

  getCalendar: (groupId: string) =>
    request<{
      entries: CalendarEntryDTO[];
      googleStatus: GoogleCalendarStatusDTO;
    }>(`/api/groups/${groupId}/calendar`),
  getGoogleAuthUrl: (groupId: string) =>
    request<{
      configured: boolean;
      authUrl?: string;
      missingEnvVars?: string[];
      message?: string;
    }>(`/api/groups/${groupId}/calendar/google/auth-url`, {
      method: "POST",
    }),
  syncGoogleCalendar: (groupId: string) =>
    request<{ synced: boolean; syncedEvents?: number; message?: string }>(
      `/api/groups/${groupId}/calendar/google/sync`,
      { method: "POST" }
    ),
};
