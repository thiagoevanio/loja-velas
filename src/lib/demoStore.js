import { useSyncExternalStore } from 'react';
import { DEMO_CONVERSATIONS, DEMO_MESSAGES, DEMO_ORDERS } from './demo';

// Estado em memória usado SOMENTE no modo demonstração (sem Firebase).
// Serve para o dono explorar o painel; nada é salvo e tudo volta ao
// original ao recarregar a página.
let state = {
  orders: DEMO_ORDERS,
  conversations: DEMO_CONVERSATIONS,
  messages: DEMO_MESSAGES,
};

const listeners = new Set();
const subscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
const getState = () => state;

export const useDemoState = () => useSyncExternalStore(subscribe, getState);

export function updateDemo(change) {
  state = change(state);
  listeners.forEach((fn) => fn());
}
