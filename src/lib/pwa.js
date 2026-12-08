import { useEffect, useState } from 'react';

// Registra o service worker (só no site publicado; no modo de desenvolvimento atrapalharia).
export function registerServiceWorker() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}

/** Troca o manifesto conforme a área: loja (/) ou painel do dono (/admin). */
export function setAppArea(isAdmin) {
  const set = (id, attr, value) => {
    const el = document.getElementById(id);
    if (el && el[attr] !== value) el[attr] = value;
  };
  set('app-manifest', 'href', new URL(isAdmin ? '/manifest-admin.webmanifest' : '/manifest.webmanifest', location.origin).href);
  set('app-touch-icon', 'href', new URL(isAdmin ? '/icons/painel-apple-touch-icon.png' : '/icons/loja-apple-touch-icon.png', location.origin).href);
  set('app-title', 'content', isAdmin ? 'Painel Aroma Suave' : 'Aroma Suave');
}

// O Chrome/Android avisa uma vez que o app pode ser instalado; guardamos o aviso.
let deferred = null;
const listeners = new Set();
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e;
    listeners.forEach((fn) => fn());
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    listeners.forEach((fn) => fn());
  });
}

const isStandalone = () =>
  window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/**
 * Estado da instalação:
 * - mode 'prompt': dá para instalar com um clique (Chrome, Edge, Android)
 * - mode 'ios': no iPhone/iPad é pelo botão Compartilhar → Adicionar à Tela de Início
 * - mode null: já instalado ou navegador não suporta
 */
export function useInstall() {
  const [, force] = useState(0);
  useEffect(() => {
    const fn = () => force((n) => n + 1);
    listeners.add(fn);
    return () => listeners.delete(fn);
  }, []);

  if (isStandalone()) return { mode: null };
  if (deferred) {
    return {
      mode: 'prompt',
      install: async () => {
        const e = deferred;
        deferred = null;
        e.prompt();
        await e.userChoice.catch(() => {});
        listeners.forEach((fn) => fn());
      },
    };
  }
  if (isIOS()) return { mode: 'ios' };
  return { mode: null };
}
