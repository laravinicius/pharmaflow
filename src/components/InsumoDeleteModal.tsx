import { useEffect, useRef, useState } from 'react';
import { useData } from '../hooks/useData';
import { db } from '../services/lanDatabase';
import type { Formula, Insumo, InsumoUsageResult } from '../types';
import { AdminAuthModal } from './AdminAuthModal';

interface InsumoDeleteModalProps {
  insumo: Insumo;
  sessionToken: string;
  onClose: () => void;
  onConfirm: (credentials?: { username: string; password: string }) => Promise<void>;
  onOpenFormula?: (formula: Formula) => void;
  onOpenSavedFormula?: (id: number) => void;
}

const statusLabels: Record<Formula['status'], string> = {
  pending: 'Pendente',
  confirmed: 'Em produção',
  delivered: 'Entregue',
  cancelled: 'Cancelada',
};

const linkClass = 'font-semibold text-[#243465] underline underline-offset-2 hover:text-[#C5243E] disabled:opacity-50';

export function InsumoDeleteModal({ insumo, sessionToken, onClose, onConfirm, onOpenFormula, onOpenSavedFormula }: InsumoDeleteModalProps) {
  const { data, loading, reload } = useData(() => db.insumos.usage(insumo.id, sessionToken).catch((): InsumoUsageResult => ({
    success: false, error: 'Não foi possível consultar as fórmulas vinculadas.',
  })), [insumo.id, sessionToken]);
  const [openingId, setOpeningId] = useState<number | null>(null);
  const [openError, setOpenError] = useState('');
  const opening = useRef<AbortController | null>(null);
  useEffect(() => () => opening.current?.abort(), []);

  const usage = data?.success ? data.usage : null;
  const hasUsage = !!(usage?.formulas.length || usage?.savedFormulas.length || usage?.hasRestrictedSavedFormulas);

  const openFormula = async (id: number) => {
    if (opening.current || !onOpenFormula) return;
    const request = new AbortController();
    opening.current = request;
    setOpeningId(id);
    setOpenError('');
    try {
      const [formula] = await db.formulas.list(id);
      if (request.signal.aborted) return;
      if (!formula?.items.some(item => item.insumo_id === insumo.id)) {
        setOpenError('Esta fórmula não está mais vinculada ao insumo.');
        void reload(true);
        return;
      }
      onOpenFormula(formula);
    } catch {
      if (!request.signal.aborted) setOpenError('Não foi possível abrir a fórmula. Tente novamente.');
    } finally {
      opening.current = null;
      if (!request.signal.aborted) setOpeningId(null);
    }
  };

  return (
    <AdminAuthModal
      isOpen
      onClose={() => { opening.current?.abort(); onClose(); }}
      onConfirm={async credentials => {
        try {
          await onConfirm(credentials);
        } catch (error) {
          void reload(true);
          throw error;
        }
      }}
      title="Excluir insumo"
      message={insumo.name}
      showConfirmation={!loading && !hasUsage}
      details={(
        <div className="mb-4 text-xs text-zinc-600">
          {loading && <p role="status">Consultando fórmulas vinculadas…</p>}
          {!loading && data?.success === false && (
            <p role="alert">{data.error} <button type="button" className={linkClass} onClick={() => void reload()}>Tentar novamente</button></p>
          )}
          {!loading && usage && !hasUsage && <p>Não há fórmulas nem modelos salvos usando este insumo. A exclusão é permanente.</p>}
          {usage && hasUsage && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
              <p className="mb-2">Este insumo está em uso e não pode ser excluído.</p>
              <details>
                <summary className={`${linkClass} cursor-pointer`}>Ver fórmulas e modelos vinculados</summary>
                <div className="mt-2 max-h-56 space-y-3 overflow-y-auto">
                  {usage.formulas.length > 0 && (
                    <div>
                      <h4 className="font-semibold text-zinc-800">Fórmulas</h4>
                      <ul className="mt-1 space-y-2">
                        {usage.formulas.map(formula => {
                          const label = formula.budget_number ? `Orçamento ${formula.budget_number}` : `Fórmula nº ${formula.id}`;
                          const status = formula.status === 'confirmed' && formula.delivery_status === 'aguardando_retirada'
                            ? 'Aguardando retirada' : statusLabels[formula.status];
                          return (
                            <li key={formula.id}>
                              {onOpenFormula ? (
                                <button type="button" className={linkClass} disabled={openingId !== null} onClick={() => void openFormula(formula.id)}>
                                  {openingId === formula.id ? 'Abrindo…' : `${label} · ${formula.customer_name}`}
                                </button>
                              ) : <span>{label} · {formula.customer_name}</span>}
                              <p>{status}</p>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}
                  {usage.savedFormulas.length > 0 && (
                    <div>
                      <h4 className="font-semibold text-zinc-800">Modelos salvos</h4>
                      <ul className="mt-1 space-y-1">
                        {usage.savedFormulas.map(model => (
                          <li key={model.id}>
                            {onOpenSavedFormula ? (
                              <button type="button" className={linkClass} disabled={openingId !== null} onClick={() => onOpenSavedFormula(model.id)}>{model.name}</button>
                            ) : model.name}
                            {model.budget_number && <span> · Orçamento {model.budget_number}</span>}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {usage.hasRestrictedSavedFormulas && <p>Há vínculos com modelos salvos. A consulta desses modelos exige um perfil Farmacêutico, Gerente ou Administrador.</p>}
                </div>
              </details>
              {openError && <p role="alert" className="mt-2 text-[#C5243E]">{openError}</p>}
            </div>
          )}
        </div>
      )}
    />
  );
}
