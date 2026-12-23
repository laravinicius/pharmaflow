import type { BudgetItem, Formula, FormulaItem } from '../src/types';
import { formatDateToBR, formatQuantity, formatUnit } from '../src/utils/format';

export type FormulaAuditFields = Pick<Formula,
  'customer_id' | 'customer_phone' | 'attendant_name' | 'budget_number' | 'delivery_date' | 'delivered_at' |
  'payment_status' | 'partial_payment_amount' | 'payment_method' | 'status' | 'delivery_status' |
  'cancel_reason' | 'manager_verified'
>;

export interface FormulaAuditItems {
  ingredients: FormulaItem[];
  budgets: BudgetItem[];
}

const statusLabels: Record<string, string> = {
  pending: 'Pendente', confirmed: 'Confirmada', delivered: 'Entregue', cancelled: 'Cancelada',
  em_producao: 'Em produção', aguardando_retirada: 'Aguardando retirada', entregue: 'Entregue',
  pago: 'Pago', parcial: 'Parcial', pagar_na_retirada: 'Pagar na retirada',
  cartao: 'Cartão', dinheiro: 'Dinheiro', pix: 'Pix',
};

const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const money = (value: string | number | null | undefined) => value == null ? '' : currency.format(Number(value));
const label = (value: string | null | undefined) => value && Object.hasOwn(statusLabels, value) ? statusLabels[value] : value;
const date = (value: string | null | undefined) => value && formatDateToBR(value.slice(0, 10)) + value.slice(10);
const yesNo = (value: boolean | number | undefined) => value ? 'Sim' : 'Não';

function ingredientLabel(item: FormulaItem) {
  return `Insumo ${item.insumo_name} (#${item.insumo_id})`;
}

function ingredientValue(item: FormulaItem) {
  return `${formatQuantity(item.quantity)} ${formatUnit(item.unit ?? 'mg')}`;
}

function budgetValue(item: BudgetItem) {
  return `${formatQuantity(item.quantity)} ${formatUnit(item.unit)}, ${money(item.value)}, selecionada: ${yesNo(item.is_selected)}`;
}

export function describeFormulaChanges(
  before: FormulaAuditFields,
  after: FormulaAuditFields,
  previousItems?: FormulaAuditItems,
  currentItems?: FormulaAuditItems,
): string[] {
  const lines: string[] = [];
  const record = (field: string, from: string | null | undefined, to: string | null | undefined) => {
    if ((from ?? '') === (to ?? '')) return;
    const inline = (value: string) => value.replace(/\r?\n/g, ' ');
    lines.push(`${inline(field)}: ${inline(from || 'Em branco')} → ${inline(to || 'Em branco')}`);
  };

  record('Cliente', `#${before.customer_id}`, `#${after.customer_id}`);
  record('Telefone na fórmula', before.customer_phone, after.customer_phone);
  record('Atendente', before.attendant_name, after.attendant_name);
  record('Nº do orçamento', before.budget_number, after.budget_number);
  record('Previsão de entrega', date(before.delivery_date), date(after.delivery_date));
  record('Entrega efetiva', date(before.delivered_at), date(after.delivered_at));
  record('Pagamento', label(before.payment_status), label(after.payment_status));
  record('Quantia paga', money(before.partial_payment_amount), money(after.partial_payment_amount));
  record('Forma de pagamento', label(before.payment_method), label(after.payment_method));
  record('Status', label(before.status), label(after.status));
  record('Andamento', label(before.delivery_status), label(after.delivery_status));
  record('Justificativa do cancelamento', before.cancel_reason, after.cancel_reason);
  record('Verificada pelo gerente', yesNo(before.manager_verified), yesNo(after.manager_verified));

  if (!previousItems || !currentItems) return lines;

  // Usa o insumo como referência. A ocorrência mantém visíveis duplicatas em dados antigos.
  const indexIngredients = (ingredients: FormulaItem[]) => {
    const counts = new Map<number, number>();
    const indexed = new Map<string, FormulaItem>();
    for (const item of ingredients) {
      const occurrence = (counts.get(item.insumo_id) ?? 0) + 1;
      counts.set(item.insumo_id, occurrence);
      indexed.set(`${item.insumo_id}:${occurrence}`, item);
    }
    return indexed;
  };
  const oldIngredients = indexIngredients(previousItems.ingredients);
  const newIngredients = indexIngredients(currentItems.ingredients);
  for (const [key, oldItem] of oldIngredients) {
    const newItem = newIngredients.get(key);
    const name = ingredientLabel(oldItem);
    if (!newItem) {
      record(name, ingredientValue(oldItem), 'Ausente');
      continue;
    }
    record(`${name} · Quantidade`, formatQuantity(oldItem.quantity), formatQuantity(newItem.quantity));
    record(`${name} · Unidade`, formatUnit(oldItem.unit ?? 'mg'), formatUnit(newItem.unit ?? 'mg'));
    newIngredients.delete(key);
  }
  for (const item of newIngredients.values()) {
    record(ingredientLabel(item), 'Ausente', ingredientValue(item));
  }

  const oldBudgets = previousItems.budgets;
  const newBudgets = currentItems.budgets;
  for (let index = 0; index < Math.max(oldBudgets.length, newBudgets.length); index++) {
    const previous = oldBudgets[index];
    const current = newBudgets[index];
    const name = `Opção de orçamento ${index + 1}`;
    if (!previous || !current) {
      record(name, previous ? budgetValue(previous) : 'Ausente', current ? budgetValue(current) : 'Ausente');
      continue;
    }
    record(`${name} · Quantidade`, formatQuantity(previous.quantity), formatQuantity(current.quantity));
    record(`${name} · Unidade`, formatUnit(previous.unit), formatUnit(current.unit));
    record(`${name} · Valor`, money(previous.value), money(current.value));
    record(`${name} · Selecionada`, yesNo(previous.is_selected), yesNo(current.is_selected));
  }

  return lines;
}
