import { useState, type FormEvent } from "react";
import { api } from "../api.ts";
import { Modal } from "../components/Modal.tsx";
import { EmptyState, ErrorState } from "../components/States.tsx";
import { MEMBER_KIND_LABEL, MEMBER_ROLE_LABEL } from "../labels.ts";
import type {
  GroupDTO,
  GroupMemberDTO,
  MemberKind,
  MemberRole,
} from "../../shared/types.ts";

interface GroupMembersPageProps {
  group: GroupDTO;
  members: GroupMemberDTO[];
  onRefresh: () => Promise<void>;
  onOpenNewGroup: () => void;
}

export function GroupMembersPage({
  group,
  members,
  onRefresh,
  onOpenNewGroup,
}: GroupMembersPageProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [memberKind, setMemberKind] =
    useState<MemberKind>("managed_volunteer");
  const [role, setRole] = useState<MemberRole>("volunteer");
  const [email, setEmail] = useState("");
  const [specialty, setSpecialty] = useState("");
  const [phone, setPhone] = useState("");

  const handleAddMember = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      await api.createMember(group.id, {
        name: name.trim(),
        memberKind,
        role,
        email: email.trim() || null,
        specialty: specialty.trim() || null,
        phone: phone.trim() || null,
      });
      setModalOpen(false);
      setName("");
      setEmail("");
      setSpecialty("");
      setPhone("");
      await onRefresh();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Erro ao adicionar integrante."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleRole = async (member: GroupMemberDTO) => {
    setError(null);
    const nextRole: MemberRole =
      member.role === "organizer" ? "volunteer" : "organizer";
    try {
      await api.updateMember(member.id, { role: nextRole });
      await onRefresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erro ao alterar papel do membro."
      );
    }
  };

  const handleDeleteMember = async (memberId: string) => {
    setError(null);
    try {
      await api.deleteMember(memberId);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao remover membro.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="page-title">Grupo e Voluntarios</h1>
          <p
            className="text-sm mt-1"
            style={{ color: "var(--text-secondary)" }}
          >
            Cadastre usuarios reais com conta ou voluntarios gerenciados pelo
            organizador para distribuir tarefas.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onOpenNewGroup}
            className="min-h-[44px] px-4 py-2.5 text-sm font-semibold border rounded-[4px] cursor-pointer"
            style={{
              borderColor: "var(--border-control)",
              backgroundColor: "var(--bg-surface)",
            }}
          >
            + Novo grupo
          </button>
          <button
            type="button"
            onClick={() => {
              setFormError(null);
              setModalOpen(true);
            }}
            className="min-h-[44px] px-4 py-2.5 text-sm font-semibold rounded-[4px] cursor-pointer"
            style={{
              backgroundColor: "var(--accent)",
              color: "var(--accent-fg)",
            }}
          >
            + Adicionar voluntario
          </button>
        </div>
      </div>

      {/* Ficha do grupo ativo */}
      <section
        aria-label="Dados do grupo ativo"
        className="border p-5 rounded-[6px]"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="section-title">{group.name}</h2>
            {group.description && (
              <p
                className="text-sm mt-1"
                style={{ color: "var(--text-secondary)" }}
              >
                {group.description}
              </p>
            )}
          </div>
          <div className="text-xs font-semibold tabular-nums flex gap-3">
            <span
              className="px-2.5 py-1 rounded-[3px]"
              style={{ backgroundColor: "var(--bg-subtle)" }}
            >
              {members.length} integrante(s)
            </span>
            <span
              className="px-2.5 py-1 rounded-[3px]"
              style={{
                backgroundColor: "var(--status-done-bg)",
                color: "var(--status-done-fg)",
              }}
            >
              {members.filter((m) => m.role === "organizer").length} organizador(es)
            </span>
          </div>
        </div>
      </section>

      {error && <ErrorState message={error} />}

      {members.length === 0 ? (
        <EmptyState
          title="Nenhum integrante cadastrado neste grupo"
          description="Adicione organizadores ou voluntarios gerenciados para atribuir atividades e validacoes."
          actionLabel="Adicionar primeiro voluntario"
          onAction={() => setModalOpen(true)}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {members.map((m) => (
            <article
              key={m.id}
              className="border p-4 rounded-[6px] flex flex-col justify-between gap-4"
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display font-semibold text-lg">
                    {m.name}
                  </h3>
                  <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold">
                    <span
                      className="px-2 py-0.5 rounded-[3px]"
                      style={{
                        backgroundColor:
                          m.role === "organizer"
                            ? "var(--core-forest)"
                            : "var(--bg-subtle)",
                        color:
                          m.role === "organizer"
                            ? "var(--core-forest-fg)"
                            : "var(--text-primary)",
                      }}
                    >
                      {MEMBER_ROLE_LABEL[m.role]}
                    </span>
                    <span
                      className="px-2 py-0.5 rounded-[3px]"
                      style={{
                        backgroundColor: "var(--bg-canvas)",
                        border: "1px solid var(--border-subtle)",
                        color: "var(--text-secondary)",
                      }}
                    >
                      {MEMBER_KIND_LABEL[m.memberKind]}
                    </span>
                  </div>
                </div>

                <div
                  className="text-xs space-y-1"
                  style={{ color: "var(--text-secondary)" }}
                >
                  {m.specialty && (
                    <p>
                      <strong>Frente / Especialidade:</strong> {m.specialty}
                    </p>
                  )}
                  {m.email && (
                    <p>
                      <strong>E-mail:</strong> {m.email}
                    </p>
                  )}
                  {m.phone && (
                    <p>
                      <strong>Contato:</strong> {m.phone}
                    </p>
                  )}
                </div>
              </div>

              <div
                className="pt-3 border-t flex flex-wrap justify-between gap-2"
                style={{ borderColor: "var(--border-subtle)" }}
              >
                <button
                  type="button"
                  onClick={() => handleToggleRole(m)}
                  className="min-h-[44px] px-3 text-xs font-semibold border rounded-[4px] cursor-pointer"
                  style={{ borderColor: "var(--border-control)" }}
                >
                  {m.role === "organizer"
                    ? "Mudar para Voluntario"
                    : "Promover a Organizador"}
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteMember(m.id)}
                  className="min-h-[44px] px-3 text-xs font-semibold border rounded-[4px] cursor-pointer"
                  style={{
                    borderColor: "var(--status-danger-fg)",
                    color: "var(--status-danger-fg)",
                  }}
                >
                  Remover
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Modal Adicionar Voluntario / Usuario */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Adicionar integrante ao grupo"
        subtitle="Voluntarios criados pelo organizador nao precisam de e-mail para comecar."
      >
        <form onSubmit={handleAddMember} className="space-y-4">
          {formError && (
            <p
              className="text-sm p-3 rounded-[4px]"
              style={{
                backgroundColor: "var(--status-danger-bg)",
                color: "var(--status-danger-fg)",
              }}
            >
              {formError}
            </p>
          )}

          <div>
            <p className="text-xs font-semibold mb-1.5">Tipo de cadastro</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {(
                [
                  {
                    id: "managed_volunteer",
                    label: "Voluntario gerenciado",
                    hint: "Criado pelo organizador, sem conta obrigatoria",
                  },
                  {
                    id: "real_user",
                    label: "Usuario real",
                    hint: "Possui e-mail proprio",
                  },
                ] as const
              ).map((opt) => {
                const selected = memberKind === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setMemberKind(opt.id)}
                    aria-pressed={selected}
                    className="min-h-[44px] p-3 text-left border rounded-[4px] cursor-pointer"
                    style={{
                      borderColor: selected
                        ? "var(--core-forest)"
                        : "var(--border-control)",
                      backgroundColor: selected
                        ? "var(--bg-subtle)"
                        : "var(--bg-surface)",
                    }}
                  >
                    <span className="block text-sm font-semibold">
                      {opt.label}
                    </span>
                    <span
                      className="block text-xs mt-0.5"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      {opt.hint}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="mb-name" className="block text-xs font-semibold mb-1">
                Nome *
              </label>
              <input
                id="mb-name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nome do voluntario"
                className="w-full min-h-[44px] px-3 text-sm rounded-[4px]"
              />
            </div>
            <div>
              <label htmlFor="mb-role" className="block text-xs font-semibold mb-1">
                Papel no grupo
              </label>
              <select
                id="mb-role"
                value={role}
                onChange={(e) => setRole(e.target.value as MemberRole)}
                className="w-full min-h-[44px] px-3 text-sm rounded-[4px]"
              >
                <option value="volunteer">Voluntario</option>
                <option value="organizer">Organizador</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="mb-email" className="block text-xs font-semibold mb-1">
                E-mail {memberKind === "real_user" ? "*" : "(opcional)"}
              </label>
              <input
                id="mb-email"
                type="email"
                required={memberKind === "real_user"}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="email@exemplo.com"
                className="w-full min-h-[44px] px-3 text-sm rounded-[4px]"
              />
            </div>
            <div>
              <label htmlFor="mb-spec" className="block text-xs font-semibold mb-1">
                Frente / Especialidade
              </label>
              <input
                id="mb-spec"
                value={specialty}
                onChange={(e) => setSpecialty(e.target.value)}
                placeholder="Ex.: Arte, Louvor, Som"
                className="w-full min-h-[44px] px-3 text-sm rounded-[4px]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="mb-phone" className="block text-xs font-semibold mb-1">
              Telefone / WhatsApp (opcional)
            </label>
            <input
              id="mb-phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="(00) 00000-0000"
              className="w-full min-h-[44px] px-3 text-sm rounded-[4px]"
            />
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
              {saving ? "Salvando..." : "Adicionar ao grupo"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
