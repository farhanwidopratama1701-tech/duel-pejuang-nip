let activeRoute: string | null = null;

/** Keeps a tab audio stream on one audience at a time (public or a specific room). */
export function claimAudioShareRoute(route: string): boolean {
  if (activeRoute && activeRoute !== route) return false;
  activeRoute = route;
  return true;
}

export function releaseAudioShareRoute(route: string): void {
  if (activeRoute === route) activeRoute = null;
}
