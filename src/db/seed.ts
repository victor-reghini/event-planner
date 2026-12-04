import "dotenv/config";
import { eq } from "drizzle-orm";
import { getDb } from "./client.ts";
import {
  eventItemAssignees,
  eventItems,
  eventMilestones,
  events,
  eventTypeItems,
  eventTypeMilestones,
  eventTypes,
  groupMembers,
  groups,
} from "./schema.ts";

export async function runSeed() {
  const db = getDb();

  const existing = await db
    .select({ id: groups.id })
    .from(groups)
    .where(eq(groups.slug, "avl-eventos"))
    .limit(1);

  if (existing.length > 0) {
    console.log("Seed ja aplicado anteriormente para o grupo avl-eventos.");
    return;
  }

  const [group] = await db
    .insert(groups)
    .values({
      name: "AVL Eventos",
      slug: "avl-eventos",
      description:
        "Grupo de planejamento de cultos tematicos, encontros e celebracoes da equipe.",
    })
    .returning();

  const insertedMembers = await db
    .insert(groupMembers)
    .values([
      {
        groupId: group.id,
        name: "Organizador AVL",
        email: "organizacao@avl-eventos.local",
        role: "organizer",
        memberKind: "real_user",
        specialty: "Coordenacao Geral",
      },
      {
        groupId: group.id,
        name: "Lorena",
        role: "volunteer",
        memberKind: "managed_volunteer",
        specialty: "Arte e Decoracao",
      },
      {
        groupId: group.id,
        name: "Duda",
        role: "volunteer",
        memberKind: "managed_volunteer",
        specialty: "Arte e Design",
      },
      {
        groupId: group.id,
        name: "Beatriz",
        role: "volunteer",
        memberKind: "managed_volunteer",
        specialty: "Captacao e Publicacao de Videos",
      },
      {
        groupId: group.id,
        name: "Fusca",
        role: "volunteer",
        memberKind: "managed_volunteer",
        specialty: "Comunicacao e Parcerias",
      },
      {
        groupId: group.id,
        name: "Vitao",
        role: "volunteer",
        memberKind: "managed_volunteer",
        specialty: "Louvor e Repertorio",
      },
      {
        groupId: group.id,
        name: "Lidia",
        role: "volunteer",
        memberKind: "managed_volunteer",
        specialty: "Decoracao e Cenografia",
      },
    ])
    .returning();

  const memberByName = new Map(insertedMembers.map((m) => [m.name, m.id]));

  const [cultoTematico] = await db
    .insert(eventTypes)
    .values({
      groupId: group.id,
      name: "Culto Tematico",
      description:
        "Esqueleto padrao de planejamento com 4 semanas de antecedencia, divulgacao, louvor, after e decoracao.",
      leadTimeDays: 28,
      defaultAreas: [
        "Divulgacao",
        "Louvor",
        "After / Alimentacao",
        "Decoracao",
      ],
    })
    .returning();

  await db.insert(eventTypeMilestones).values([
    {
      eventTypeId: cultoTematico.id,
      title: "Definicao de tema e repertorio base",
      description: "Alinhar direcao visual, tema e linhas gerais do louvor.",
      offsetDays: -21,
      sortOrder: 0,
    },
    {
      eventTypeId: cultoTematico.id,
      title: "Inicio da divulgacao e captacao de videos",
      description: "Liberar arte principal e roteiro de videos com a equipe.",
      offsetDays: -14,
      sortOrder: 1,
    },
    {
      eventTypeId: cultoTematico.id,
      title: "Validacao de parcerias e materiais de cenario",
      description:
        "Confirmar fornecedores, espaco do after e estoque de materiais.",
      offsetDays: -7,
      sortOrder: 2,
    },
    {
      eventTypeId: cultoTematico.id,
      title: "Montagem, passagem de som e realizacao",
      description: "Check-in final de cenario, iluminacao, banda e alimentacao.",
      offsetDays: 0,
      sortOrder: 3,
    },
  ]);

  await db.insert(eventTypeItems).values([
    {
      eventTypeId: cultoTematico.id,
      title: "Criar arte oficial de divulgacao do tema",
      kind: "activity",
      area: "Divulgacao",
      priority: "high",
      offsetDays: -16,
      sortOrder: 0,
    },
    {
      eventTypeId: cultoTematico.id,
      title: "Captar e publicar videos de convite",
      kind: "activity",
      area: "Divulgacao",
      priority: "medium",
      offsetDays: -10,
      sortOrder: 1,
    },
    {
      eventTypeId: cultoTematico.id,
      title: "Anunciar evento nos cultos de domingo",
      kind: "activity",
      area: "Divulgacao",
      priority: "medium",
      offsetDays: -6,
      sortOrder: 2,
    },
    {
      eventTypeId: cultoTematico.id,
      title: "Organizar repertorio e formato da banda",
      kind: "demand",
      area: "Louvor",
      priority: "high",
      offsetDays: -10,
      sortOrder: 3,
    },
    {
      eventTypeId: cultoTematico.id,
      title: "Validar parcerias e cardapio do after",
      kind: "validation",
      area: "After / Alimentacao",
      priority: "medium",
      offsetDays: -7,
      sortOrder: 4,
    },
    {
      eventTypeId: cultoTematico.id,
      title: "Conferir estrutura e itens de decoracao",
      kind: "requirement",
      area: "Decoracao",
      priority: "medium",
      offsetDays: -5,
      sortOrder: 5,
    },
  ]);

  // Evento 2 (concluido, para demonstrar replicacao de edicao anterior)
  const [evento2025] = await db
    .insert(events)
    .values({
      groupId: group.id,
      eventTypeId: cultoTematico.id,
      title: "Culto de Encerramento AVL 2025",
      theme: "Acustico",
      description:
        "Edicao anterior finalizada, usada como referencia para replicar cultos de encerramento.",
      location: "Auditorio AVL",
      status: "completed",
      planningStartDate: "2025-11-16",
      startDate: "2025-12-13",
      endDate: "2025-12-13",
    })
    .returning();

  await db.insert(eventMilestones).values([
    {
      eventId: evento2025.id,
      title: "Alinhamento inicial e escolha do tema",
      targetDate: "2025-11-23",
      status: "checked_in",
      checkedInAt: new Date("2025-11-23T20:00:00Z"),
      sortOrder: 0,
    },
    {
      eventId: evento2025.id,
      title: "Divulgacao e ensaio geral",
      targetDate: "2025-12-06",
      status: "checked_in",
      checkedInAt: new Date("2025-12-06T18:00:00Z"),
      sortOrder: 1,
    },
    {
      eventId: evento2025.id,
      title: "Realizacao do culto e after",
      targetDate: "2025-12-13",
      status: "checked_in",
      checkedInAt: new Date("2025-12-13T22:00:00Z"),
      sortOrder: 2,
    },
  ]);

  const items2025 = await db
    .insert(eventItems)
    .values([
      {
        eventId: evento2025.id,
        title: "Arte de divulgacao encerramento 2025",
        kind: "activity",
        area: "Divulgacao",
        status: "done",
        priority: "high",
        dueDate: "2025-11-29",
        position: 0,
        completedAt: new Date("2025-11-28T19:00:00Z"),
      },
      {
        eventId: evento2025.id,
        title: "Repertorio acustico completo",
        kind: "demand",
        area: "Louvor",
        status: "done",
        priority: "high",
        dueDate: "2025-12-05",
        position: 1,
        completedAt: new Date("2025-12-04T21:00:00Z"),
      },
      {
        eventId: evento2025.id,
        title: "Confirmar bebidas com Bola cafe",
        kind: "validation",
        area: "After / Alimentacao",
        status: "done",
        priority: "medium",
        dueDate: "2025-12-06",
        externalContact: "Bola cafe",
        position: 2,
        completedAt: new Date("2025-12-05T17:00:00Z"),
      },
      {
        eventId: evento2025.id,
        title: "Varal de luz e cenario acustico",
        kind: "requirement",
        area: "Decoracao",
        status: "done",
        priority: "medium",
        dueDate: "2025-12-11",
        position: 3,
        completedAt: new Date("2025-12-11T16:00:00Z"),
      },
    ])
    .returning();

  await db.insert(eventItemAssignees).values([
    { itemId: items2025[0].id, memberId: memberByName.get("Lorena")! },
    { itemId: items2025[0].id, memberId: memberByName.get("Duda")! },
    { itemId: items2025[1].id, memberId: memberByName.get("Vitao")! },
    { itemId: items2025[2].id, memberId: memberByName.get("Fusca")! },
    { itemId: items2025[3].id, memberId: memberByName.get("Lidia")! },
  ]);

  // Evento 1 (em planejamento: exemplo real enviado pelo usuario)
  const [evento2026] = await db
    .insert(events)
    .values({
      groupId: group.id,
      eventTypeId: cultoTematico.id,
      sourceEventId: evento2025.id,
      title: "Culto dia 12/12 - Encerramento AVL 2026",
      theme: "Anos 2000",
      description:
        "Culto tematico de encerramento com divulgacao em video e cultos de domingo, louvor estendido anos 2000/reggae, after com pizzas e bebidas, e cenario graffiti/prancha.",
      location: "Auditorio AVL",
      status: "planning",
      planningStartDate: "2026-11-15",
      startDate: "2026-12-12",
      endDate: "2026-12-12",
    })
    .returning();

  await db.insert(eventMilestones).values([
    {
      eventId: evento2026.id,
      title: "Alinhamento de tema e repertorio",
      description: "Confirmacao do tema Anos 2000 e divisao inicial das frentes.",
      targetDate: "2026-11-22",
      status: "checked_in",
      checkedInAt: new Date("2026-11-22T20:00:00Z"),
      sortOrder: 0,
    },
    {
      eventId: evento2026.id,
      title: "Gravacao de videos no fim de semana",
      description: "Reunir ideias de toda a equipe e gravar material de divulgacao.",
      targetDate: "2026-11-29",
      status: "pending",
      sortOrder: 1,
    },
    {
      eventId: evento2026.id,
      title: "Divulgacao nos cultos de domingo",
      description: "Fala criativa para reforcar a participacao de amigos e celulas.",
      targetDate: "2026-12-06",
      status: "pending",
      sortOrder: 2,
    },
    {
      eventId: evento2026.id,
      title: "Montagem de decoracao e passagem de som",
      description: "Painel graffiti, prancha, varal de luz e configuracao da banda.",
      targetDate: "2026-12-12",
      status: "pending",
      sortOrder: 3,
    },
  ]);

  const items2026 = await db
    .insert(eventItems)
    .values([
      {
        eventId: evento2026.id,
        title: "Arte de divulgacao tema Anos 2000",
        description: "Criar pecas visuais principais e formatos para redes sociais.",
        kind: "activity",
        area: "Divulgacao",
        status: "in_progress",
        priority: "high",
        dueDate: "2026-11-28",
        position: 0,
      },
      {
        eventId: evento2026.id,
        title: "Captacao e publicacao de videos",
        description: "Captar, editar e publicar videos de chamada do culto.",
        kind: "activity",
        area: "Divulgacao",
        status: "todo",
        priority: "high",
        dueDate: "2026-12-02",
        position: 1,
      },
      {
        eventId: evento2026.id,
        title: "Ideias de videos e apoio na gravacao do fim de semana",
        description:
          "Todos da equipe enviarem ideias de videos, apoiarem na gravacao e incentivarem amigos e celula.",
        kind: "activity",
        area: "Divulgacao",
        status: "todo",
        priority: "medium",
        dueDate: "2026-11-29",
        assignToAll: true,
        position: 2,
      },
      {
        eventId: evento2026.id,
        title: "Fala criativa de divulgacao nos cultos de domingo",
        description: "Apresentar convite criativo ao vivo para reforcar a participacao.",
        kind: "activity",
        area: "Divulgacao",
        status: "todo",
        priority: "medium",
        dueDate: "2026-12-06",
        position: 3,
      },
      {
        eventId: evento2026.id,
        title: "Organizar repertorio focado nos anos 2000 incluindo reggae",
        description:
          "Avaliar possibilidade de banda posicionada em baixo e tempo mais estendido de louvor.",
        kind: "demand",
        area: "Louvor",
        status: "in_progress",
        priority: "high",
        dueDate: "2026-12-04",
        position: 4,
      },
      {
        eventId: evento2026.id,
        title: "Validar uso e parceria com Bola cafe para bebidas do after",
        description: "Confirmar uso do espaco e fornecimento de bebidas.",
        kind: "validation",
        area: "After / Alimentacao",
        status: "waiting_validation",
        priority: "high",
        dueDate: "2026-12-05",
        externalContact: "Bola cafe",
        position: 5,
      },
      {
        eventId: evento2026.id,
        title: "Planejar pedido de pizzas na hora para o after",
        description: "Definir fornecedor e logistica de pedido durante o evento.",
        kind: "requirement",
        area: "After / Alimentacao",
        status: "backlog",
        priority: "medium",
        dueDate: "2026-12-12",
        position: 6,
      },
      {
        eventId: evento2026.id,
        title: "Validar com Fabio possibilidade de painel para fotos (graffiti)",
        description: "Alinhar tamanho, material e viabilidade de execucao do painel.",
        kind: "validation",
        area: "Decoracao",
        status: "waiting_validation",
        priority: "high",
        dueDate: "2026-12-03",
        externalContact: "Fabio",
        position: 7,
      },
      {
        eventId: evento2026.id,
        title: "Verificar disponibilidade de spray e estrutura da equipe eventos",
        description: "Checar estoque de tintas spray e estrutura reutilizavel.",
        kind: "requirement",
        area: "Decoracao",
        status: "todo",
        priority: "medium",
        dueDate: "2026-12-04",
        position: 8,
      },
      {
        eventId: evento2026.id,
        title: "Separar prancha antiga com suporte nas cadeiras e varal de luz",
        description: "Montar prancha antiga sobre suportes e luzes/varal em volta da banda.",
        kind: "requirement",
        area: "Decoracao",
        status: "backlog",
        priority: "medium",
        dueDate: "2026-12-10",
        position: 9,
      },
    ])
    .returning();

  await db.insert(eventItemAssignees).values([
    { itemId: items2026[0].id, memberId: memberByName.get("Lorena")! },
    { itemId: items2026[0].id, memberId: memberByName.get("Duda")! },
    { itemId: items2026[1].id, memberId: memberByName.get("Beatriz")! },
    { itemId: items2026[3].id, memberId: memberByName.get("Fusca")! },
    { itemId: items2026[4].id, memberId: memberByName.get("Vitao")! },
    { itemId: items2026[5].id, memberId: memberByName.get("Fusca")! },
    { itemId: items2026[6].id, memberId: memberByName.get("Organizador AVL")! },
    { itemId: items2026[7].id, memberId: memberByName.get("Lidia")! },
    { itemId: items2026[8].id, memberId: memberByName.get("Lorena")! },
    { itemId: items2026[8].id, memberId: memberByName.get("Beatriz")! },
    { itemId: items2026[9].id, memberId: memberByName.get("Lidia")! },
    { itemId: items2026[9].id, memberId: memberByName.get("Lorena")! },
  ]);

  console.log("Seed concluido com sucesso: grupo AVL Eventos criado no NeonDB.");
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runSeed()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error("Erro ao executar seed:", err);
      process.exit(1);
    });
}
