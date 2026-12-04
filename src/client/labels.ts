import type {
  EventStatus,
  ItemKind,
  KanbanStatus,
  MemberKind,
  MemberRole,
  MilestoneStatus,
  Priority,
} from "../shared/types.ts";

export const EVENT_STATUS_LABEL: Record<EventStatus, string> = {
  draft: "Rascunho",
  planning: "Em planejamento",
  ready: "Pronto",
  in_progress: "Em realizacao",
  completed: "Finalizado",
  archived: "Arquivado",
};

export const MILESTONE_STATUS_LABEL: Record<MilestoneStatus, string> = {
  pending: "Pendente",
  checked_in: "Check-in realizado",
  missed: "Atrasado",
};

export const ITEM_KIND_LABEL: Record<ItemKind, string> = {
  activity: "Atividade",
  requirement: "Requisito",
  validation: "Validacao",
  demand: "Exigencia",
  integration: "Integracao",
};

export const KANBAN_COLUMNS: {
  id: KanbanStatus;
  label: string;
  helper: string;
}[] = [
  { id: "backlog", label: "A Planejar", helper: "Ideias e itens iniciais" },
  { id: "todo", label: "A Fazer", helper: "Pronto para execucao" },
  { id: "in_progress", label: "Em Andamento", helper: "Em producao agora" },
  {
    id: "waiting_validation",
    label: "Aguardando Validacao",
    helper: "Depende de retorno ou aprovacao",
  },
  { id: "done", label: "Concluido", helper: "Finalizado pela equipe" },
];

export const PRIORITY_LABEL: Record<Priority, string> = {
  low: "Baixa",
  medium: "Media",
  high: "Alta",
  urgent: "Urgente",
};

export const MEMBER_ROLE_LABEL: Record<MemberRole, string> = {
  organizer: "Organizador",
  volunteer: "Voluntario",
};

export const MEMBER_KIND_LABEL: Record<MemberKind, string> = {
  real_user: "Usuario real",
  managed_volunteer: "Voluntario gerenciado",
};

const SHORT_MONTHS = [
  "JAN",
  "FEV",
  "MAR",
  "ABR",
  "MAI",
  "JUN",
  "JUL",
  "AGO",
  "SET",
  "OUT",
  "NOV",
  "DEZ",
];

export const MONTH_NAMES_PT = [
  "Janeiro",
  "Fevereiro",
  "Marco",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

export function formatIsoDateBr(isoDate: string | null | undefined): string {
  if (!isoDate) return "Sem prazo";
  const [y, m, d] = isoDate.split("-");
  if (!y || !m || !d) return isoDate;
  return `${d}/${m}/${y}`;
}

export function getDateParts(isoDate: string): {
  day: string;
  monthShort: string;
  year: string;
} {
  const [y, m, d] = isoDate.split("-");
  const monthIdx = Math.max(0, Math.min(11, Number(m) - 1));
  return {
    day: d || "--",
    monthShort: SHORT_MONTHS[monthIdx] ?? "---",
    year: y || "----",
  };
}
