import { useState, type FormEvent } from "react";
import { api } from "../api.ts";
import { Modal } from "../components/Modal.tsx";
import { EmptyState, ErrorState } from "../components/States.tsx";
import { ITEM_KIND_LABEL } from "../labels.ts";
import type { EventTypeDTO, ItemKind } from "../../shared/types.ts";

interface EventTypesPageProps {
  groupId: string;
  eventTypes: EventTypeDTO[];
  onRefresh: () => Promise<void>;
  onUseTemplate: (typeId: string) => void;
}

interface DraftMilestone {
  title: string;
  offsetDays: number;
}

interface DraftItem {
  title: string;
  kind: ItemKind;
  area: string;
  offsetDays: number;
}

export function EventTypesPage({
  groupId,
  eventTypes,
  onRefresh,
  onUseTemplate,
}: EventTypesPageProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [leadTimeDays, setLeadTimeDays] = useState(30);
  const [areasText, setAreasText] = useState("Divulgacao, Logistica, Equipe");

  const [milestones, setMilestones] = useState<DraftMilestone[]>([
    { title: "Definicao de tema e equipe", offsetDays: -21 },
    { title: "Check-in final antes do evento", offsetDays: -2 },
  ]);
  const [items, setItems] = useState<DraftItem[]>([
    {
      title: "Criar arte de divulgacao",
      kind: "activity",
      area: "Divulgacao",
      offsetDays: -14,
    },
  ]);

  const addMilestoneRow = () => {
    setMilestones((prev) => [...prev, { title: "", offsetDays: -7 }]);
  };

  const addItemRow = () => {
    setItems((prev) => [
      ...prev,
      { title: "", kind: "activity", area: "Geral", offsetDays: -7 },
    ]);
  };

  const handleCreateType = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const defaultAreas = areasText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      await api.createEventType(groupId, {
        name: name.trim(),
        description: description.trim() || null,
        leadTimeDays: Number(leadTimeDays) || 30,
        defaultAreas: defaultAreas.length > 0 ? defaultAreas : ["Geral"],
        milestones: milestones
          .filter((m) => m.title.trim())
          .map((m) => ({
            title: m.title.trim(),
            offsetDays: Number(m.offsetDays),
          })),
        items: items
          .filter((i) => i.title.trim())
          .map((i) => ({
            title: i.title.trim(),
            kind: i.kind,
            area: i.area.trim() || "Geral",
            priority: "medium",
            offsetDays: Number(i.offsetDays),
          })),
      });

      setModalOpen(false);
      setName("");
      setDescription("");
      await onRefresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erro ao criar tipo de evento."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteType = async (typeId: string) => {
    setError(null);
    try {
      await api.deleteEventType(typeId);
      await onRefresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erro ao excluir tipo de evento."
      );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="page-title">Tipos de Evento</h1>
          <p
            className="text-sm mt-1"
            style={{ color: "var(--text-secondary)" }}
          >
            Esqueletos pre-fabricados com antecedencia de planejamento, marcos e
            itens padrao.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setError(null);
            setModalOpen(true);
          }}
          className="min-h-[44px] px-4 py-2.5 text-sm font-semibold rounded-[4px] cursor-pointer shrink-0"
          style={{
            backgroundColor: "var(--accent)",
            color: "var(--accent-fg)",
          }}
        >
          + Novo tipo de evento
        </button>
      </div>

      {error && <ErrorState message={error} />}

      {eventTypes.length === 0 ? (
        <EmptyState
          title="Nenhum tipo de evento cadastrado"
          description="Crie modelos reutilizaveis com marcos e atividades padrao para acelerar o planejamento de novos eventos."
          actionLabel="Criar primeiro tipo"
          onAction={() => setModalOpen(true)}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {eventTypes.map((t) => (
            <article
              key={t.id}
              className="border p-5 rounded-[6px] flex flex-col justify-between gap-5"
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="section-title">{t.name}</h2>
                    {t.description && (
                      <p
                        className="text-sm mt-1"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        {t.description}
                      </p>
                    )}
                  </div>
                  <span
                    className="text-xs font-bold px-2.5 py-1 rounded-[3px] shrink-0 tabular-nums"
                    style={{
                      backgroundColor: "var(--bg-subtle)",
                      color: "var(--text-primary)",
                    }}
                  >
                    {t.leadTimeDays} dias antes
                  </span>
                </div>

                <div>
                  <p
                    className="text-xs font-semibold mb-1.5"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    Frentes padrao
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {t.defaultAreas.map((area) => (
                      <span
                        key={area}
                        className="text-xs font-medium px-2 py-1 rounded-[3px]"
                        style={{
                          backgroundColor: "var(--bg-canvas)",
                          border: "1px solid var(--border-subtle)",
                        }}
                      >
                        {area}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <p
                      className="text-xs font-semibold mb-1.5"
                      style={{ color: "var(--core-forest)" }}
                    >
                      Marcos do esqueleto ({t.milestones.length})
                    </p>
                    <ul className="space-y-1 text-xs">
                      {t.milestones.map((m) => (
                        <li key={m.id} className="tabular-nums">
                          <span className="font-bold">D{m.offsetDays}:</span>{" "}
                          {m.title}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <p
                      className="text-xs font-semibold mb-1.5"
                      style={{ color: "var(--core-forest)" }}
                    >
                      Itens-modelo ({t.items.length})
                    </p>
                    <ul className="space-y-1 text-xs">
                      {t.items.map((item) => (
                        <li key={item.id} className="tabular-nums">
                          <span className="font-bold">D{item.offsetDays}:</span>{" "}
                          {item.title}{" "}
                          <span style={{ color: "var(--text-secondary)" }}>
                            ({ITEM_KIND_LABEL[item.kind]})
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>

              <div
                className="pt-4 border-t flex flex-wrap items-center justify-between gap-2"
                style={{ borderColor: "var(--border-subtle)" }}
              >
                <button
                  type="button"
                  onClick={() => handleDeleteType(t.id)}
                  className="min-h-[44px] px-3 text-xs font-semibold border rounded-[4px] cursor-pointer"
                  style={{
                    borderColor: "var(--status-danger-fg)",
                    color: "var(--status-danger-fg)",
                  }}
                >
                  Excluir tipo
                </button>
                <button
                  type="button"
                  onClick={() => onUseTemplate(t.id)}
                  className="min-h-[44px] px-4 text-sm font-semibold rounded-[4px] cursor-pointer"
                  style={{
                    backgroundColor: "var(--core-forest)",
                    color: "var(--core-forest-fg)",
                  }}
                >
                  Usar em novo evento
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Modal Criar Tipo de Evento */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Novo Tipo de Evento"
        subtitle="Defina a antecedencia e os marcos/atividades que serao gerados automaticamente."
      >
        <form onSubmit={handleCreateType} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label htmlFor="et-name" className="block text-xs font-semibold mb-1">
                Nome do tipo *
              </label>
              <input
                id="et-name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex.: Retiro de Fim de Semana"
                className="w-full min-h-[44px] px-3 text-sm rounded-[4px]"
              />
            </div>
            <div>
              <label htmlFor="et-lead" className="block text-xs font-semibold mb-1">
                Antecedencia (dias)
              </label>
              <input
                id="et-lead"
                type="number"
                min={0}
                max={365}
                value={leadTimeDays}
                onChange={(e) => setLeadTimeDays(Number(e.target.value))}
                className="w-full min-h-[44px] px-3 text-sm rounded-[4px]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="et-areas" className="block text-xs font-semibold mb-1">
              Frentes / Areas padrao (separadas por virgula)
            </label>
            <input
              id="et-areas"
              value={areasText}
              onChange={(e) => setAreasText(e.target.value)}
              className="w-full min-h-[44px] px-3 text-sm rounded-[4px]"
            />
          </div>

          <div>
            <label htmlFor="et-desc" className="block text-xs font-semibold mb-1">
              Descricao
            </label>
            <textarea
              id="et-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full p-3 text-sm rounded-[4px]"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold">Marcos (dias relativos)</p>
              <button
                type="button"
                onClick={addMilestoneRow}
                className="min-h-[44px] px-2.5 text-xs font-semibold border rounded-[4px] cursor-pointer"
                style={{ borderColor: "var(--border-control)" }}
              >
                + Marco
              </button>
            </div>
            {milestones.map((m, idx) => (
              <div key={idx} className="flex gap-2">
                <input
                  value={m.title}
                  onChange={(e) =>
                    setMilestones((prev) =>
                      prev.map((row, i) =>
                        i === idx ? { ...row, title: e.target.value } : row
                      )
                    )
                  }
                  placeholder="Titulo do marco"
                  className="flex-1 min-h-[44px] px-3 text-sm rounded-[4px]"
                />
                <input
                  type="number"
                  value={m.offsetDays}
                  onChange={(e) =>
                    setMilestones((prev) =>
                      prev.map((row, i) =>
                        i === idx
                          ? { ...row, offsetDays: Number(e.target.value) }
                          : row
                      )
                    )
                  }
                  aria-label="Dias relativos do marco"
                  className="w-24 min-h-[44px] px-2 text-sm rounded-[4px] tabular-nums"
                />
              </div>
            ))}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold">Itens do esqueleto</p>
              <button
                type="button"
                onClick={addItemRow}
                className="min-h-[44px] px-2.5 text-xs font-semibold border rounded-[4px] cursor-pointer"
                style={{ borderColor: "var(--border-control)" }}
              >
                + Item
              </button>
            </div>
            {items.map((item, idx) => (
              <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <input
                  value={item.title}
                  onChange={(e) =>
                    setItems((prev) =>
                      prev.map((row, i) =>
                        i === idx ? { ...row, title: e.target.value } : row
                      )
                    )
                  }
                  placeholder="Titulo do item"
                  className="sm:col-span-5 min-h-[44px] px-3 text-sm rounded-[4px]"
                />
                <select
                  value={item.kind}
                  onChange={(e) =>
                    setItems((prev) =>
                      prev.map((row, i) =>
                        i === idx
                          ? { ...row, kind: e.target.value as ItemKind }
                          : row
                      )
                    )
                  }
                  className="sm:col-span-3 min-h-[44px] px-2 text-xs rounded-[4px]"
                >
                  {Object.entries(ITEM_KIND_LABEL).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
                <input
                  value={item.area}
                  onChange={(e) =>
                    setItems((prev) =>
                      prev.map((row, i) =>
                        i === idx ? { ...row, area: e.target.value } : row
                      )
                    )
                  }
                  placeholder="Frente"
                  className="sm:col-span-2 min-h-[44px] px-2 text-xs rounded-[4px]"
                />
                <input
                  type="number"
                  value={item.offsetDays}
                  onChange={(e) =>
                    setItems((prev) =>
                      prev.map((row, i) =>
                        i === idx
                          ? { ...row, offsetDays: Number(e.target.value) }
                          : row
                      )
                    )
                  }
                  aria-label="Dias relativos do item"
                  className="sm:col-span-2 min-h-[44px] px-2 text-xs rounded-[4px] tabular-nums"
                />
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="min-h-[44px] px-4 text-sm font-medium border rounded-[4px] cursor-pointer"
              style={{ borderColor: "var(--border-control)" }}
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] px-5 text-sm font-semibold rounded-[4px] cursor-pointer"
              style={{
                backgroundColor: "var(--accent)",
                color: "var(--accent-fg)",
              }}
            >
              {saving ? "Salvando..." : "Salvar tipo de evento"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
