export type UserRole = 'employee' | 'pharmacist' | 'manager' | 'admin';
export interface User { id: number; name: string; username: string; role: UserRole }

export interface AuditLogFilters {
  userId?: number;
  action?: string;
  entity?: string;
  formulaId?: number;
  from?: string;
  to?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  employee: 'Funcionário',
  pharmacist: 'Farmacêutico',
  manager: 'Gerente',
  admin: 'Administrador',
};

export const canManageUsers = (role: UserRole) => role !== 'employee';
export interface Customer { id: number; name: string; phone: string | null; responsible_id?: number | null; responsible_name?: string | null; responsible_phone?: string | null; created_at?: string }
export interface Insumo { id: number; name: string; created_at?: string }
export interface FormulaItem { insumo_id: number; insumo_name: string; quantity: number; unit?: string }
export interface BudgetItem { quantity: number; unit: string; value: number; is_selected?: boolean }
export type PaymentStatus = 'pago' | 'parcial' | 'pagar_na_retirada';
export type PickupPaymentDecision = 'keep' | 'deliver';
export interface FormulaPaymentUpdate {
  payment_status: PaymentStatus;
  partial_payment_amount: number | null;
}
export interface FormulaFinalizationValues {
  delivery_date: string | null;
  payment_status: string;
  partial_payment_amount: number | null;
  payment_method: string | null;
}
export interface FormulaFinalizationUpdate {
  expected_status: Formula['status'];
  expected: FormulaFinalizationValues;
  values: FormulaFinalizationValues;
  pickup_payment?: PickupPaymentDecision;
}
export interface Formula {
  created_by_name: string | null;
  id: number; customer_id: number; customer_name: string; customer_phone: string; responsible_name?: string | null;
  attendant_name: string; status: 'pending' | 'confirmed' | 'cancelled' | 'delivered';
  created_at: string; items: FormulaItem[]; budget_number?: string; budget_items?: BudgetItem[];
  delivery_date?: string | null;
  delivered_at?: string | null;
  payment_status?: string; partial_payment_amount?: number | string | null; payment_method?: string | null;
  delivery_status?: string; manager_verified?: boolean | number; cancel_reason?: string | null;
}
export interface SavedFormulaItem { insumo_id: number; insumo_name?: string; quantity: number; unit?: string }
export interface SavedFormula { id: number; name: string; created_by_name: string | null; budget_number?: string; created_at?: string; items: SavedFormulaItem[]; budget_items?: BudgetItem[] }

export const canViewSavedFormulas = (role?: string) => role === 'pharmacist' || role === 'manager' || role === 'admin';

export interface InsumoUsage {
  formulas: Pick<Formula, 'id' | 'customer_name' | 'budget_number' | 'status' | 'delivery_status'>[];
  savedFormulas: Pick<SavedFormula, 'id' | 'name' | 'budget_number'>[];
  hasRestrictedSavedFormulas: boolean;
}

export type InsumoUsageResult = { success: true; usage: InsumoUsage } | { success: false; error: string };
