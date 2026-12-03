/**
 * Cria (ou promove) o primeiro administrador de forma segura e idempotente.
 *
 * Uso:
 *   ADMIN_EMAIL=pessoa@exemplo.com ADMIN_NAME="Nome Completo" pnpm bootstrap:admin
 *
 * A senha é lida de ADMIN_PASSWORD ou digitada no terminal (sem eco).
 * Nunca é impressa nem registrada. Requer NEXT_PUBLIC_SUPABASE_URL e
 * SUPABASE_SECRET_KEY (ou SUPABASE_SERVICE_ROLE_KEY) no ambiente/.env.local.
 *
 * - Se o e-mail já existir: apenas garante o papel admin (não altera a senha).
 * - Se não existir: cria o usuário com e-mail confirmado e o papel admin.
 * Não existe administrador padrão nem cadastro público de administradores.
 */
import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";
import readline from "node:readline";

config({ path: ".env.local", quiet: true });
config({ quiet: true });

function fail(message: string): never {
  console.error(`✖ ${message}`);
  process.exit(1);
}

function readHidden(prompt: string): Promise<string> {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    const out = rl as unknown as { _writeToOutput: (s: string) => void; output: NodeJS.WriteStream };
    let muted = false;
    out._writeToOutput = (s: string) => {
      if (!muted) process.stdout.write(s);
    };
    rl.question(prompt, (answer) => {
      rl.close();
      process.stdout.write("\n");
      resolve(answer);
    });
    muted = true;
  });
}

function strongEnough(pw: string) {
  return pw.length >= 12 && /[a-z]/.test(pw) && /[A-Z]/.test(pw) && /\d/.test(pw);
}

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !secret) fail("Defina NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SECRET_KEY.");
  const email = (process.env.ADMIN_EMAIL ?? "").trim().toLowerCase();
  const name = (process.env.ADMIN_NAME ?? "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.endsWith(".invalid")) fail("Defina ADMIN_EMAIL com um e-mail válido.");

  const supabase = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });

  // Procura o usuário pelo e-mail (paginação da Admin API)
  let userId: string | null = null;
  for (let page = 1; page <= 50 && !userId; page++) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 200 });
    if (error) fail("Não foi possível consultar os usuários. Verifique a chave secreta.");
    userId = data.users.find((u) => u.email?.toLowerCase() === email)?.id ?? null;
    if (data.users.length < 200) break;
  }

  if (userId) {
    console.log("• Usuário já existe: garantindo papel de administrador (a senha não é alterada).");
  } else {
    if (name.length < 3) fail("Defina ADMIN_NAME com o nome completo.");
    const password = process.env.ADMIN_PASSWORD ?? (await readHidden("Senha do administrador (mín. 12 caracteres, maiúsculas, minúsculas e números): "));
    if (!strongEnough(password)) fail("Senha fraca. Use ao menos 12 caracteres com maiúsculas, minúsculas e números.");
    const { data, error } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: name },
    });
    if (error || !data.user) fail("Não foi possível criar o usuário.");
    userId = data.user.id;
    console.log("• Usuário criado.");
  }

  const { error: roleError } = await supabase.from("user_roles").upsert({ user_id: userId, role: "admin" }, { onConflict: "user_id,role", ignoreDuplicates: true });
  if (roleError) fail("Não foi possível atribuir o papel de administrador.");

  // Administrador criado pelo operador: aceite dos termos não é exigido para acessar o painel,
  // e a troca obrigatória de senha não se aplica.
  await supabase.from("account_security").update({ must_change_password: false }).eq("user_id", userId);
  await supabase.from("audit_logs").insert({ actor_id: null, action: "admin.bootstrapped", entity_type: "user", entity_id: userId, metadata: {} });
  console.log("✔ Administrador pronto. Recomenda-se habilitar a verificação em duas etapas (MFA) após o primeiro login.");
}

main().catch(() => fail("Erro inesperado."));
