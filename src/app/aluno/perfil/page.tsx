import type { Metadata } from "next";
import { LinkGoogleButton } from "@/components/auth/google-button";
import { FormAlert } from "@/components/shared/form-field";
import { WhatsAppButton } from "@/components/shared/whatsapp-button";
import { ChangePasswordForm, KIND_LABELS, LinkEmailForm, PrivacyRequestForm, ProfileForm } from "@/components/student/profile-forms";
import { Badge } from "@/components/ui/badge";
import { requireStudent } from "@/lib/auth/dal";
import { googleAuthEnabled } from "@/lib/env";
import { formatDate, formatDateTime } from "@/lib/format";
import { getSiteSettings } from "@/lib/settings";
import { createClient } from "@/lib/supabase/server";
import { whatsappMessages } from "@/lib/whatsapp";

export const metadata: Metadata = { title: "Meu perfil" };

const STATUS = { open: "Aberta", in_progress: "Em andamento", resolved: "Resolvida", rejected: "Não atendida" } as const;

export default async function ProfilePage({ searchParams }: PageProps<"/aluno/perfil">) {
  const user = await requireStudent();
  const sp = await searchParams;
  const supabase = await createClient();
  const [{ data: profile }, { data: requests }, { count: certCount }, { data: auth }, settings] = await Promise.all([
    supabase.from("profiles").select("full_name, username, phone, created_at, terms_accepted_at, terms_version, privacy_version").eq("id", user.id).single(),
    supabase.from("privacy_requests").select("id, kind, status, created_at, resolution_note").eq("user_id", user.id).order("created_at", { ascending: false }),
    supabase.from("certificates").select("id", { count: "exact", head: true }).eq("student_id", user.id).eq("status", "issued"),
    supabase.auth.getUser(),
    getSiteSettings(),
  ]);
  const identities = (auth.user?.identities ?? []).map((i) => i.provider);
  const hasGoogle = identities.includes("google");

  return (
    <div className="container-page max-w-4xl space-y-8 py-8 sm:py-10">
      <div>
        <h1 className="text-2xl font-bold sm:text-3xl">Meu perfil</h1>
        <p className="mt-1 text-muted-foreground">Gerencie seus dados e o acesso à sua conta.</p>
      </div>
      {sp.sucesso === "email-vinculado" ? <FormAlert tone="success">E-mail confirmado e vinculado à sua conta.</FormAlert> : null}
      {sp.sucesso === "google-vinculado" ? <FormAlert tone="success">Conta Google vinculada com sucesso.</FormAlert> : null}
      {sp.erro === "oauth" ? <FormAlert>Não foi possível vincular a conta Google. Ela pode já estar vinculada a outro usuário.</FormAlert> : null}

      <section className="rounded-lg border bg-white p-6" aria-labelledby="dados-conta">
        <h2 id="dados-conta" className="text-lg font-bold">Dados da conta</h2>
        <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
          <div><dt className="text-muted-foreground">Nome de usuário</dt><dd className="font-mono">{profile?.username}</dd></div>
          <div><dt className="text-muted-foreground">E-mail</dt><dd>{user.email ?? <span className="text-muted-foreground">Nenhum e-mail vinculado</span>}</dd></div>
          <div><dt className="text-muted-foreground">Conta criada em</dt><dd>{formatDate(profile?.created_at)}</dd></div>
          <div><dt className="text-muted-foreground">Termos aceitos</dt><dd>{profile?.terms_accepted_at ? `${formatDateTime(profile.terms_accepted_at)} (versão ${profile.terms_version})` : "—"}</dd></div>
          <div><dt className="text-muted-foreground">Formas de acesso</dt><dd className="flex gap-2">{identities.map((p) => <Badge key={p} variant="secondary">{p === "email" ? "E-mail e senha" : p === "google" ? "Google" : p}</Badge>)}</dd></div>
        </dl>
      </section>

      <section className="rounded-lg border bg-white p-6" aria-labelledby="dados-pessoais">
        <h2 id="dados-pessoais" className="mb-4 text-lg font-bold">Dados pessoais</h2>
        <ProfileForm fullName={profile?.full_name ?? user.fullName} phone={profile?.phone ?? null} nameLocked={(certCount ?? 0) > 0} />
      </section>

      <section className="rounded-lg border bg-white p-6" aria-labelledby="email-acesso">
        <h2 id="email-acesso" className="mb-1 text-lg font-bold">E-mail</h2>
        {user.usesInternalEmail ? <p className="mb-4 text-sm text-muted-foreground">Sua conta foi criada sem e-mail. Vincule um e-mail para poder recuperar a senha sozinho(a).</p> : <p className="mb-4 text-sm text-muted-foreground">E-mail atual: {user.email}</p>}
        <LinkEmailForm hasRealEmail={!user.usesInternalEmail} />
        {googleAuthEnabled ? (
          <div className="mt-6 border-t pt-6">
            <h3 className="font-semibold">Conta Google</h3>
            {hasGoogle ? <p className="mt-1 text-sm text-muted-foreground">Sua conta Google já está vinculada.</p> : <div className="mt-3"><LinkGoogleButton /></div>}
          </div>
        ) : null}
      </section>

      <section className="rounded-lg border bg-white p-6" aria-labelledby="senha">
        <h2 id="senha" className="mb-4 text-lg font-bold">Alterar senha</h2>
        <ChangePasswordForm />
      </section>

      <section className="rounded-lg border bg-white p-6" aria-labelledby="privacidade">
        <h2 id="privacidade" className="text-lg font-bold">Suporte e privacidade (LGPD)</h2>
        <p className="mb-4 mt-1 text-sm text-muted-foreground">Solicite suporte, correção ou exclusão dos seus dados pessoais. Certificados emitidos e registros de auditoria podem ser mantidos para garantir a autenticidade dos documentos.</p>
        <PrivacyRequestForm />
        {requests?.length ? (
          <ul className="mt-6 divide-y border-t text-sm">
            {requests.map((r) => (
              <li key={r.id} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
                <span>{KIND_LABELS[r.kind]} · {formatDate(r.created_at)}</span>
                <span className="flex items-center gap-2"><Badge variant="secondary">{STATUS[r.status]}</Badge>{r.resolution_note ? <span className="text-muted-foreground">{r.resolution_note}</span> : null}</span>
              </li>
            ))}
          </ul>
        ) : null}
        <div className="mt-6"><WhatsAppButton phone={settings.contact.whatsapp} message={whatsappMessages.support()} label="Suporte pelo WhatsApp" variant="outline" size="sm" /></div>
      </section>
    </div>
  );
}
