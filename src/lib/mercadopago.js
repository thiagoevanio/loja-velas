// Carrega o MercadoPago.js (SDK oficial) só quando a página de pagamento precisa.
// Os campos do cartão são "campos seguros": o número digitado vai direto para o
// Mercado Pago, sem passar pelo site.
const SDK_URL = 'https://sdk.mercadopago.com/js/v2';
let instance = null;
let loading = null;

export const MP_PUBLIC_KEY = import.meta.env.VITE_MP_PUBLIC_KEY || '';

export function loadMercadoPago() {
  if (instance) return Promise.resolve(instance);
  if (loading) return loading;
  loading = new Promise((resolve, reject) => {
    const ready = () => {
      try {
        instance = new window.MercadoPago(MP_PUBLIC_KEY, { locale: 'pt-BR' });
        resolve(instance);
      } catch (e) {
        reject(e);
      }
    };
    if (window.MercadoPago) return ready();
    const s = document.createElement('script');
    s.src = SDK_URL;
    s.async = true;
    s.onload = ready;
    s.onerror = () => {
      loading = null;
      reject(new Error('Não foi possível carregar o Mercado Pago. Verifique sua conexão.'));
    };
    document.head.appendChild(s);
  });
  return loading;
}
