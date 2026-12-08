import { useEffect, useRef, useState } from 'react';
import { dateTime } from '../lib/format';
import { Icon } from './Icon';

/** Janela de conversa reutilizada pelo cliente e pelo painel do admin. */
export default function ChatThread({ messages, me, onSend, placeholder = 'Escreva sua mensagem…', emptyText }) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [messages?.length]);

  const submit = async (e) => {
    e.preventDefault();
    if (!text.trim() || sending) return;
    setSending(true);
    try {
      await onSend(text);
      setText('');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="chat">
      <div className="chat-body">
        {!messages ? (
          <div className="page-loading"><span className="spinner" /></div>
        ) : !messages.length ? (
          <p className="chat-empty">{emptyText}</p>
        ) : (
          messages.map((m) => (
            <div key={m.id} className={`bubble ${m.from === me ? 'mine' : 'theirs'}`}>
              <p>{m.text}</p>
              <time>{dateTime(m.createdAt)}</time>
            </div>
          ))
        )}
        <div ref={endRef} />
      </div>
      <form className="chat-form" onSubmit={submit}>
        <textarea
          rows={1}
          value={text}
          placeholder={placeholder}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) submit(e);
          }}
        />
        <button className="btn btn-dark btn-icon" disabled={!text.trim() || sending} aria-label="Enviar">
          <Icon name="send" size={18} />
        </button>
      </form>
    </div>
  );
}
