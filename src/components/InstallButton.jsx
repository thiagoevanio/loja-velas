import { useState } from 'react';
import { useInstall } from '../lib/pwa';
import { Icon } from './Icon';

/** Botão "Instalar app". Some sozinho quando já está instalado. */
export default function InstallButton({ label = 'Instalar app', className = 'btn btn-ghost btn-sm' }) {
  const { mode, install } = useInstall();
  const [tip, setTip] = useState(false);
  if (!mode) return null;

  return (
    <div className="install">
      <button type="button" className={className} onClick={mode === 'prompt' ? install : () => setTip((t) => !t)}>
        <Icon name="download" size={18} /> {label}
      </button>
      {mode === 'ios' && tip && (
        <p className="install-tip">
          No iPhone: toque em <strong>Compartilhar</strong> (quadrado com seta para cima) e depois em{' '}
          <strong>Adicionar à Tela de Início</strong>.
        </p>
      )}
    </div>
  );
}
