import React, { useState } from 'react';
import { X, Loader2, AlertCircle } from 'lucide-react';
import { GRADIENTS } from '../../config/branding';
import { handleDialogArrowNavigation } from '../utils/enterNavigation';

interface AdminAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (adminCreds?: { username: string; password: string }, sessionToken?: string) => Promise<void>;
  title?: string;
  message?: string;
  details?: React.ReactNode;
  showConfirmation?: boolean;
}

export function AdminAuthModal({ isOpen, onClose, onConfirm, title = 'Confirmação de exclusão', message = 'Esta ação requer credenciais de um perfil Farmacêutico, Gerente ou Administrador.', details, showConfirmation = true }: AdminAuthModalProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const close = () => {
    setUsername('');
    setPassword('');
    setError('');
    onClose();
  };

  const handleCancel = () => {
    if (!loading) close();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading || !showConfirmation) return;
    if (!username.trim() || !password.trim()) {
      setError('Informe usuário e senha.');
      return;
    }
    setLoading(true);
    setError('');
    setPassword('');
    try {
      await onConfirm({ username: username.trim(), password: password.trim() });
      close();
    } catch (err: any) {
      setError(err?.message ?? 'Erro ao confirmar a exclusão.');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={handleCancel}
      onKeyDown={e => { if (e.key === 'Escape') handleCancel(); }}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto p-6" onClick={e => e.stopPropagation()} onKeyDown={handleDialogArrowNavigation} role="dialog" aria-modal="true" aria-label={title}>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center shrink-0">
              <AlertCircle className="w-5 h-5 text-amber-600" />
            </div>
            <div>
              <h3 className="font-bold text-zinc-900 text-lg">{title}</h3>
              <p className="text-xs text-zinc-500">{message}</p>
            </div>
          </div>
          <button onClick={handleCancel} disabled={loading} aria-label="Fechar" className="p-1 text-zinc-400 hover:text-zinc-600 transition-colors disabled:opacity-50">
            <X className="w-5 h-5" />
          </button>
        </div>

        {details}
        {!showConfirmation ? (
          <button type="button" autoFocus onClick={handleCancel} disabled={loading} className="w-full py-2.5 rounded-xl border border-zinc-300 font-semibold text-sm text-zinc-700 hover:bg-zinc-50 transition-colors disabled:opacity-50">
            Fechar janela
          </button>
        ) : <>
        <p className="text-xs text-zinc-500 mb-4">Informe usuário e senha de um perfil Farmacêutico, Gerente ou Administrador para confirmar a exclusão.</p>

        <form onSubmit={handleSubmit} autoComplete="off" className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-zinc-500 uppercase mb-1">Usuário</label>
            <input
              type="text"
              autoFocus
              value={username}
              onChange={e => { setError(''); setUsername(e.target.value); }}
              className="w-full px-3 py-2 rounded-lg border border-zinc-300 focus:ring-2 focus:ring-red-500 outline-none text-sm"
              disabled={loading}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-zinc-500 uppercase mb-1">Senha</label>
            <input
              type="password"
              autoComplete="off"
              value={password}
              onChange={e => { setError(''); setPassword(e.target.value); }}
              onKeyDown={e => {
                if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return;
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }}
              className="w-full px-3 py-2 rounded-lg border border-zinc-300 focus:ring-2 focus:ring-red-500 outline-none text-sm"
              disabled={loading}
            />
          </div>

          {error && (
            <p role="alert" className="flex items-center gap-1.5 text-xs text-red-600 font-medium bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" /> {error}
            </p>
          )}

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={handleCancel}
              disabled={loading}
              className="flex-1 py-2.5 rounded-xl border border-zinc-300 font-semibold text-sm text-zinc-700 hover:bg-zinc-50 transition-colors disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 py-2.5 rounded-xl text-white font-semibold text-sm hover:opacity-90 transition-all disabled:opacity-50"
              style={{ background: GRADIENTS.primary }}
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : 'Confirmar exclusão'}
            </button>
          </div>
        </form>
        </>}
      </div>
    </div>
  );
}
