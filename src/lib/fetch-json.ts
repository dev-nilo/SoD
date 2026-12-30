/**
 * GETs JSON and throws on any non-2xx answer, with the API's own pt-BR
 * message when it sent one. Without the status check, an error body like
 * { error } would be handed to the screen as if it were the data.
 */
export async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url).catch(() => {
    throw new Error("Verifique a conexão.");
  });
  const body = await res.json().catch(() => null);
  if (!res.ok || body === null) {
    throw new Error(typeof body?.error === "string" ? body.error : "O servidor não respondeu como esperado.");
  }
  return body as T;
}
