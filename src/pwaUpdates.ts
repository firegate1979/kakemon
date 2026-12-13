import { useGame } from './store/gameStore';

export function installPwaUpdates() {
  if (!('serviceWorker' in navigator)) return;

  const workers = navigator.serviceWorker;
  let controller = workers.controller;
  let pending = false;
  let reloading = false;
  let registration: ServiceWorkerRegistration | undefined;
  let checking = false;

  const reloadWhenSafe = () => {
    const { screen } = useGame.getState();
    if (!pending || reloading || document.visibilityState !== 'visible') return;
    if (screen !== 'title' && screen !== 'home') return;
    reloading = true;
    window.location.reload();
  };

  workers.addEventListener('controllerchange', () => {
    const next = workers.controller;
    if (controller && next && next !== controller) pending = true;
    controller = next;
    reloadWhenSafe();
  });
  useGame.subscribe((state, previous) => {
    if (state.screen !== previous.screen && pending) window.setTimeout(reloadWhenSafe, 0);
  });

  const checkForUpdate = () => {
    if (document.visibilityState !== 'visible') return;
    reloadWhenSafe();
    if (!registration || checking || reloading) return;
    checking = true;
    void registration.update().catch(() => {
      // An offline launch can use the current worker and retry on return.
    }).finally(() => { checking = false; });
  };
  document.addEventListener('visibilitychange', checkForUpdate);
  window.addEventListener('pageshow', checkForUpdate);
  window.addEventListener('online', checkForUpdate);

  const scope = new URL(import.meta.env.BASE_URL, document.baseURI);
  void workers.register(new URL('sw.js', scope), { updateViaCache: 'none' }).then((worker) => {
    registration = worker;
    checkForUpdate();
  }).catch(() => {
    // The game is still playable if service worker registration is unavailable.
  });
}
