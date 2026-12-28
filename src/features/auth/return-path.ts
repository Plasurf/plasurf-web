// Where a guest was when they chose to log in, so login can bring them back.
const KEY = "plasurf.returnTo";

const safe = (path: string | null) => (path && path.startsWith("/") && !path.startsWith("//") ? path : null);

export function rememberReturnPath(path: string) {
  try {
    window.sessionStorage.setItem(KEY, path);
  } catch {
    /* Without storage the guest lands on home after login. */
  }
}

export function takeReturnPath(): string | null {
  try {
    const path = safe(window.sessionStorage.getItem(KEY));
    window.sessionStorage.removeItem(KEY);
    return path;
  } catch {
    return null;
  }
}

/** Pages a guest may open: explore, a place's page (not its editors) and notices. */
export function isPublicPath(path: string) {
  return path === "/explore" || /^\/places\/[^/]+$/.test(path) || /^\/(notices|privacy)(\/[^/]+)?$/.test(path);
}
