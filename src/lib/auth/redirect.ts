/** Garante que o parâmetro next seja um caminho interno (evita open redirect). */
export function safeNext(next: string | null | undefined, fallback = "/aluno"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  return next;
}

export function homeFor(user: { isAdmin: boolean }): string {
  return user.isAdmin ? "/admin" : "/aluno";
}
