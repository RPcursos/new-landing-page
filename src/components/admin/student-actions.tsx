"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import { FormAlert, FormField, fieldA11y } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { createEnrollmentAction } from "@/lib/actions/admin/enrollments";
import {
  addStudentNoteAction,
  deleteStudentAction,
  resendInvitationAction,
  resetTemporaryCredentialsAction,
  sendPasswordRecoveryAction,
  setStudentStatusAction,
  updateStudentAction,
} from "@/lib/actions/admin/students";
import { formatDateTime } from "@/lib/format";
import { updateStudentSchema } from "@/lib/validation/admin";
import { ConfirmAction } from "./confirm-action";
import type { CourseOption } from "./course-multi-select";
import { SecretReveal } from "./secret-reveal";
import { useAction } from "./use-action";

export function StudentEditForm({ id, defaults }: { id: string; defaults: { full_name: string; phone: string | null; username: string } }) {
  const { pending, error, fieldErrors, run } = useAction();
  const form = useForm<z.input<typeof updateStudentSchema>>({ resolver: zodResolver(updateStudentSchema), defaultValues: { ...defaults, phone: defaults.phone ?? "" } });
  const e = form.formState.errors;
  const err = (k: "full_name" | "phone" | "username") => e[k]?.message ?? fieldErrors[k]?.[0];
  return (
    <form noValidate className="space-y-4" onSubmit={form.handleSubmit((v) => run(() => updateStudentAction(id, v)))}>
      {error ? <FormAlert>{error}</FormAlert> : null}
      <FormField id="full_name" label="Nome completo" error={err("full_name")}><Input {...fieldA11y("full_name", err("full_name"))} {...form.register("full_name")} /></FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="username" label="Usuário" error={err("username")}><Input {...fieldA11y("username", err("username"))} {...form.register("username")} /></FormField>
        <FormField id="phone" label="Telefone" error={err("phone")}><Input {...fieldA11y("phone", err("phone"))} {...form.register("phone")} /></FormField>
      </div>
      <Button type="submit" disabled={pending}>{pending ? "Salvando…" : "Salvar"}</Button>
    </form>
  );
}

type Revealed = { items: { label: string; value: string; mono?: boolean }[]; shareText: string } | null;

export function StudentAccessActions({
  id,
  firstName,
  status,
  hasEmail,
  siteName,
  loginUrl,
}: {
  id: string;
  firstName: string;
  status: "active" | "inactive";
  hasEmail: boolean;
  siteName: string;
  loginUrl: string;
}) {
  const router = useRouter();
  const [revealed, setRevealed] = useState<Revealed>(null);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {hasEmail ? (
          <ConfirmAction
            trigger={<Button variant="outline" size="sm">Enviar recuperação de senha</Button>}
            title="Enviar e-mail de recuperação?"
            description="O aluno receberá um link para definir uma nova senha."
            action={() => sendPasswordRecoveryAction(id)}
          />
        ) : (
          <ConfirmAction
            trigger={<Button variant="outline" size="sm">Gerar novo convite</Button>}
            title="Gerar novo link de convite?"
            description="Convites pendentes anteriores serão revogados. O link será exibido uma única vez."
            action={() => resendInvitationAction(id)}
            onSuccess={(d) => {
              const x = d as { inviteUrl: string; expiresAt: string };
              setRevealed({
                items: [{ label: "Link de convite", value: x.inviteUrl, mono: true }, { label: "Válido até", value: formatDateTime(x.expiresAt) }],
                shareText: `Olá, ${firstName}! Acesse o link para criar sua senha na plataforma da ${siteName}: ${x.inviteUrl}`,
              });
            }}
          />
        )}
        <ConfirmAction
          trigger={<Button variant="outline" size="sm">Gerar senha temporária</Button>}
          title="Gerar novas credenciais temporárias?"
          description="A senha atual deixa de funcionar e as sessões abertas são encerradas. O aluno deverá trocar a senha no próximo acesso."
          action={() => resetTemporaryCredentialsAction(id)}
          onSuccess={(d) => {
            const x = d as { username: string; temporaryPassword: string; expiresAt: string };
            setRevealed({
              items: [
                { label: "Usuário", value: x.username, mono: true },
                { label: "Senha temporária", value: x.temporaryPassword, mono: true },
                { label: "Expira em", value: formatDateTime(x.expiresAt) },
              ],
              shareText: `Olá, ${firstName}! Entre em ${loginUrl} com o usuário ${x.username} e a senha temporária ${x.temporaryPassword}. No primeiro acesso você vai definir uma nova senha.`,
            });
          }}
        />
        {status === "active" ? (
          <ConfirmAction
            trigger={<Button variant="outline" size="sm" className="text-destructive">Desativar conta</Button>}
            title="Desativar a conta?"
            description="O aluno perde o acesso imediatamente. Matrículas e certificados são preservados."
            destructive
            confirmLabel="Desativar"
            action={() => setStudentStatusAction(id, "inactive")}
          />
        ) : (
          <ConfirmAction trigger={<Button size="sm">Reativar conta</Button>} title="Reativar a conta?" action={() => setStudentStatusAction(id, "active")} />
        )}
        <ConfirmAction
          trigger={<Button variant="ghost" size="sm" className="text-destructive">Excluir conta</Button>}
          title="Excluir definitivamente?"
          description="Use somente para atender a uma solicitação de exclusão (LGPD). Contas com certificados não podem ser excluídas. Esta ação não pode ser desfeita."
          destructive
          typeToConfirm="EXCLUIR"
          confirmLabel="Excluir"
          action={(word) => deleteStudentAction(id, word)}
          onSuccess={() => router.push("/admin/alunos")}
        />
      </div>
      {revealed ? <SecretReveal items={revealed.items} shareText={revealed.shareText} /> : null}
    </div>
  );
}

export function NoteForm({ id }: { id: string }) {
  const [content, setContent] = useState("");
  const { pending, error, run } = useAction();
  return (
    <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); run(() => addStudentNoteAction(id, { content }), { onSuccess: () => setContent("") }); }}>
      <label htmlFor="note" className="sr-only">Nova anotação</label>
      <Textarea id="note" value={content} onChange={(e) => setContent(e.target.value)} rows={3} maxLength={4000} placeholder="Anotação interna (visível somente para administradores)" />
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
      <Button type="submit" size="sm" disabled={pending || !content.trim()}>Adicionar anotação</Button>
    </form>
  );
}

export function AddEnrollmentDialog({ studentId, courses }: { studentId: string; courses: CourseOption[] }) {
  const [open, setOpen] = useState(false);
  const [courseId, setCourseId] = useState("");
  const [expires, setExpires] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const { pending, error, run } = useAction();
  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)}>Nova matrícula</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Matricular aluno</DialogTitle></DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              run(() => createEnrollmentAction({ student_id: studentId, course_id: courseId, expires_at: expires, commercial_confirmation: confirmation }), { onSuccess: () => { setOpen(false); setCourseId(""); setExpires(""); setConfirmation(""); } });
            }}
          >
            {error ? <FormAlert>{error}</FormAlert> : null}
            <FormField id="enroll-course" label="Curso" required>
              <select id="enroll-course" required value={courseId} onChange={(e) => setCourseId(e.target.value)} className="h-10 w-full rounded-md border bg-white px-3 text-sm">
                <option value="">Selecione…</option>
                {courses.map((c) => <option key={c.id} value={c.id}>{c.title}{c.status === "draft" ? " (rascunho)" : ""}</option>)}
              </select>
            </FormField>
            <FormField id="enroll-expires" label="Acesso até (opcional)" description="Deixe vazio para acesso sem prazo.">
              <Input id="enroll-expires" type="date" value={expires} onChange={(e) => setExpires(e.target.value)} />
            </FormField>
            <FormField id="enroll-conf" label="Confirmação comercial (opcional)">
              <Input id="enroll-conf" value={confirmation} onChange={(e) => setConfirmation(e.target.value)} maxLength={500} placeholder="Ex.: pagamento confirmado em 03/12" />
            </FormField>
            <Button type="submit" disabled={pending || !courseId}>{pending ? "Matriculando…" : "Matricular e liberar acesso"}</Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
