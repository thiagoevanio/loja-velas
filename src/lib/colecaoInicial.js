import { addDoc, collection, Timestamp } from 'firebase/firestore';
import { db } from '../firebase';
import { DEMO_PRODUCTS } from './demo';

// Coleção inicial: as 6 velas de exemplo, com as imagens de public/velas/.
// Nomes, preços, estoque e textos podem ser editados depois no painel.
const IMAGENS = {
  'demo-ambar': 'ambar',
  'demo-figo': 'figo',
  'demo-laranjeira': 'laranjeira',
  'demo-tabaco': 'tabaco',
  'demo-lavanda': 'lavanda',
  'demo-cha': 'cha',
};

export const COLECAO_INICIAL = DEMO_PRODUCTS.map((p) => {
  const img = IMAGENS[p.id];
  const { id, ...rest } = p;
  return {
    ...rest,
    // path vazio = imagem do próprio site (não fica no Storage, não é apagada junto)
    images: [
      { url: `/velas/${img}-1.png`, path: '' },
      { url: `/velas/${img}-2.png`, path: '' },
    ],
    video: null,
    stock: 10,
    active: true,
  };
});

/** Cadastra as velas que ainda não existem (compara pelo nome). Retorna quantas foram criadas. */
export async function cadastrarColecaoInicial(existentes) {
  const nomes = new Set(existentes.map((p) => p.name.trim().toLowerCase()));
  const faltando = COLECAO_INICIAL.filter((p) => !nomes.has(p.name.toLowerCase()));
  const agora = Date.now();
  // A primeira da lista fica como a mais recente (aparece primeiro na loja).
  for (let i = faltando.length - 1; i >= 0; i--) {
    const stamp = Timestamp.fromMillis(agora - i * 1000);
    await addDoc(collection(db, 'products'), { ...faltando[i], createdAt: stamp, updatedAt: stamp });
  }
  return faltando.length;
}
