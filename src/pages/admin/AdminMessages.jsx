import { useEffect, useState } from 'react';
import { markRead, sendMessage, useConversations, useMessages } from '../../lib/chat';
import { dateTime } from '../../lib/format';
import ChatThread from '../../components/ChatThread';
import { Icon } from '../../components/Icon';

export default function AdminMessages() {
  const convos = useConversations();
  const [selected, setSelected] = useState(null);
  const messages = useMessages(selected);

  const current = convos?.find((c) => c.id === selected);

  useEffect(() => {
    if (current?.unreadByAdmin) markRead(current.id, 'loja').catch(() => {});
  }, [current]);

  return (
    <div>
      <header className="admin-head">
        <h1 className="h2">Mensagens</h1>
      </header>

      <div className={`inbox ${selected ? 'has-selected' : ''}`}>
        <ul className="inbox-list">
          {!convos ? (
            <li className="page-loading"><span className="spinner" /></li>
          ) : !convos.length ? (
            <li className="muted pad">Nenhuma conversa ainda.</li>
          ) : (
            convos.map((c) => (
              <li key={c.id}>
                <button className={`inbox-item ${selected === c.id ? 'active' : ''}`} onClick={() => setSelected(c.id)}>
                  {c.photoURL ? <img src={c.photoURL} alt="" className="avatar" referrerPolicy="no-referrer" /> : <span className="avatar avatar-fallback">{(c.name || '?')[0]}</span>}
                  <div className="inbox-text">
                    <div className="row-between">
                      <strong>{c.name || c.email}</strong>
                      <time>{dateTime(c.updatedAt)}</time>
                    </div>
                    <p>{c.lastFrom === 'loja' && 'Você: '}{c.lastMessage}</p>
                  </div>
                  {c.unreadByAdmin && <span className="dot" aria-label="Não lida" />}
                </button>
              </li>
            ))
          )}
        </ul>

        <div className="inbox-thread">
          {current ? (
            <>
              <div className="thread-head">
                <button className="icon-btn only-mobile" onClick={() => setSelected(null)} aria-label="Voltar"><Icon name="back" /></button>
                <div>
                  <strong>{current.name}</strong>
                  <p className="muted small">{current.email}</p>
                </div>
              </div>
              <ChatThread
                messages={messages}
                me="loja"
                onSend={(t) => sendMessage(current.id, 'loja', t)}
                placeholder="Responder…"
                emptyText="Sem mensagens."
              />
            </>
          ) : (
            <p className="muted center pad">Selecione uma conversa para responder.</p>
          )}
        </div>
      </div>
    </div>
  );
}
