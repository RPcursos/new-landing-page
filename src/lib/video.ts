/**
 * Converte URLs de vídeo de provedores autorizados em URLs de incorporação.
 * Somente YouTube (modo de privacidade aprimorada), Vimeo e Google Drive.
 * Observação: vídeos "não listados" podem ser compartilhados fora da plataforma.
 */
export function toEmbedUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  const host = url.hostname.replace(/^www\./, "").replace(/^m\./, "");
  const idOk = (id: string | null | undefined) => (id && /^[A-Za-z0-9_-]{6,20}$/.test(id) ? id : null);

  if (host === "youtube.com" || host === "youtube-nocookie.com") {
    const id = idOk(url.searchParams.get("v")) ?? idOk(url.pathname.match(/^\/(?:embed|shorts|live)\/([^/?]+)/)?.[1]);
    return id ? `https://www.youtube-nocookie.com/embed/${id}?rel=0` : null;
  }
  if (host === "youtu.be") {
    const id = idOk(url.pathname.slice(1));
    return id ? `https://www.youtube-nocookie.com/embed/${id}?rel=0` : null;
  }
  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const id = url.pathname.match(/(\d{6,12})/)?.[1];
    const hash = url.pathname.match(/\/\d{6,12}\/([a-f0-9]{6,20})/)?.[1] ?? url.searchParams.get("h");
    return id ? `https://player.vimeo.com/video/${id}${hash && /^[a-f0-9]+$/.test(hash) ? `?h=${hash}` : ""}` : null;
  }
  if (host === "drive.google.com") {
    const id = url.pathname.match(/\/file\/d\/([A-Za-z0-9_-]{10,})/)?.[1];
    return id ? `https://drive.google.com/file/d/${id}/preview` : null;
  }
  return null;
}

export const ALLOWED_VIDEO_HOSTS = ["youtube.com", "youtu.be", "vimeo.com", "drive.google.com"];
