/**
 * "wendy" becomes "Wendy". Another system, like "service-account-web-shop", becomes "Web shop". Keycloak puts the
 * first part in front.
 */
export function personName(username: string) {
  const name = username.replace(/^service-account-/, '').replaceAll('-', ' ');
  return name.charAt(0).toUpperCase() + name.slice(1);
}
