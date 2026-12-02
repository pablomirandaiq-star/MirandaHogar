export const AUTH_EMAIL_DOMAIN = "mirandahogar.app";

export function usernameToEmail(username: string): string {
  return `${username.trim().toLowerCase()}@${AUTH_EMAIL_DOMAIN}`;
}
