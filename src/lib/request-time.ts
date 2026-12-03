import { connection } from "next/server";

/**
 * Marca el resto del Server Component como request-time y devuelve "ahora".
 * Obligatorio antes de `new Date()` / `Date.now()` con Cache Components.
 */
export async function requestTime(): Promise<Date> {
  await connection();
  // eslint-disable-next-line react-hooks/purity -- after connection(), wall clock is request-bound
  return new Date();
}
