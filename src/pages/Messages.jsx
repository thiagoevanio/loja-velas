import { useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { markRead, sendMessage, useMessages } from '../lib/chat';
import ChatThread from '../components/ChatThread';

export default function Messages() {
  const { user, profile } = useAuth();
  const messages = useMessages(user.uid);

  useEffect(() => {
    if (messages?.some((m) => m.from === 'loja')) markRead(user.uid, 'cliente').catch(() => {});
  }, [messages, user.uid]);

  const send = (text) =>
    sendMessage(user.uid, 'cliente', text, {
      name: profile?.name || user.displayName || '',
      email: user.email,
      photoURL: user.photoURL || '',
    });

  return (
    <div className="container page narrow-page">
      <header className="page-head">
        <p className="eyebrow">Atendimento</p>
        <h1 className="h1">Fale com o atelier</h1>
        <p className="lead">Dúvidas, encomendas, presentes corporativos? Escreva aqui — respondemos pessoalmente, geralmente no mesmo dia.</p>
      </header>
      <ChatThread
        messages={messages}
        me="cliente"
        onSend={send}
        emptyText="Nenhuma mensagem ainda. Escreva a primeira."
      />
    </div>
  );
}
