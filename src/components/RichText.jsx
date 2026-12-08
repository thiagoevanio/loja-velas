// Mostra texto simples com um pouco de formatação, sem usar HTML (seguro):
// "## Título", "- item de lista", "**negrito**" e linha em branco entre parágrafos.

function inline(text, key) {
  const parts = String(text).split(/(\*\*[^*]+\*\*)/g);
  return parts.map((p, i) => (p.startsWith('**') && p.endsWith('**') ? <strong key={`${key}-${i}`}>{p.slice(2, -2)}</strong> : p));
}

export default function RichText({ text, className = '' }) {
  const blocks = [];
  let list = null;
  String(text || '')
    .replace(/\r/g, '')
    .split('\n')
    .forEach((raw, i) => {
      const line = raw.trim();
      if (/^[-•]\s+/.test(line)) {
        if (!list) {
          list = [];
          blocks.push({ type: 'ul', items: list, key: `ul${i}` });
        }
        list.push(line.replace(/^[-•]\s+/, ''));
        return;
      }
      list = null;
      if (!line) return;
      if (line.startsWith('## ')) blocks.push({ type: 'h2', text: line.slice(3), key: `h${i}` });
      else blocks.push({ type: 'p', text: line, key: `p${i}` });
    });

  return (
    <div className={`rich-text ${className}`}>
      {blocks.map((b) =>
        b.type === 'ul' ? (
          <ul key={b.key}>{b.items.map((it, j) => <li key={j}>{inline(it, `${b.key}-${j}`)}</li>)}</ul>
        ) : b.type === 'h2' ? (
          <h2 key={b.key}>{inline(b.text, b.key)}</h2>
        ) : (
          <p key={b.key}>{inline(b.text, b.key)}</p>
        ),
      )}
    </div>
  );
}
