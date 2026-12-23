import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import {
  Users, Search, X, PlusCircle, RefreshCw, Trash2, AlertCircle, Calendar, ClipboardList, Bookmark, ArrowLeft,
} from 'lucide-react';
import { COLORS, GRADIENTS } from '../../config/branding';
import { motion } from 'motion/react';
import { db } from '../services/lanDatabase';
import { User, Customer, Insumo, Formula, FormulaItem, BudgetItem, SavedFormula, PickupPaymentDecision } from '../types';
import { formatCurrency, parseCurrency, currencyCaretPosition, formatDateBR, parseDateBR, formatDateToBR, stripDiacritics, formatQuantity, formatQuantityInput, parseQuantity, formatUnit } from '../utils/format';
import { handleDialogArrowNavigation } from '../utils/enterNavigation';
import { useData } from '../hooks/useData';
import { useKeepListOptionVisible } from '../hooks/useKeepListOptionVisible';
import { useAuth } from '../context/AuthContext';
import { useFormDraft } from '../context/FormDraftContext';
import { CustomerManager } from './CustomerManager';
import { InsumoManager } from './InsumoManager';
import { UnitCycle, INGREDIENT_UNITS, BUDGET_UNITS } from './UnitCycle';
import { ConfirmModal } from './ConfirmModal';

export function RecipeForm({ user, template, formula, confirmed = false, readOnly = false, initialLocked = true, partialPaymentAmount: savedPartialPaymentAmount = '', onPartialPaymentAmountChange, onClearTemplate, onBack, onComplete, onPickupPaymentComplete }: { user: User; template?: Formula | null; formula?: Formula | null; confirmed?: boolean; readOnly?: boolean; initialLocked?: boolean; partialPaymentAmount?: string; onPartialPaymentAmountChange?: (value: string | null) => void; onClearTemplate?: () => void; onBack?: () => void; onComplete: (dest: 'pending' | 'confirmed') => void; onPickupPaymentComplete?: (delivered: boolean) => void }) {
  const { data: customers, reload: reloadCustomers } = useData(() => db.customers.list());
  const { data: insumos, reload: reloadInsumos } = useData(() => db.insumos.list());
  const { data: savedFormulas } = useData(() => db.savedFormulas.list());
  const { sessionToken } = useAuth();
  const [selectedCustomerId, setSelectedCustomerId] = useState<number | ''>('');
  const [items, setItems] = useState<FormulaItem[]>([]);
  const [editingIngredientId, setEditingIngredientId] = useState<number | null>(null);
  const [customerQuery, setCustomerQuery] = useState('');
  const [showAddCustomer, setShowAddCustomer] = useState(false);
  const [showTemplateBanner, setShowTemplateBanner] = useState(false);
  const [insumoQuery, setInsumoQuery] = useState('');
  const [selectedInsumoId, setSelectedInsumoId] = useState<number | ''>('');
  const [quantity, setQuantity] = useState('');
  const [unit, setUnit] = useState('mg');
  const [showAddInsumo, setShowAddInsumo] = useState(false);
  const [itemError, setItemError] = useState('');
  const [savedFormulaQuery, setSavedFormulaQuery] = useState('');
  const [appliedSavedFormula, setAppliedSavedFormula] = useState<SavedFormula | null>(null);
  const [budgetNumber, setBudgetNumber] = useState('');
  const [bQty, setBQty] = useState('');
  const [bUnit, setBUnit] = useState('doses');
  const [bValue, setBValue] = useState('');
  const [budgetItems, setBudgetItems] = useState<BudgetItem[]>([]);
  const [selectedBudgetIndex, setSelectedBudgetIndex] = useState<number | null>(null);
  const [editingBudgetIndex, setEditingBudgetIndex] = useState<number | null>(null);
  const [budgetError, setBudgetError] = useState('');
  const [attendantName, setAttendantName] = useState('');
  const [deliveryDate, setDeliveryDate] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('');
  const [partialPaymentAmount, setPartialPaymentAmount] = useState(savedPartialPaymentAmount);
  const [paymentMethod, setPaymentMethod] = useState('');
  const [saving, setSaving] = useState(false);
  const [locked, setLocked] = useState(formula ? initialLocked : false);
  const [deliveryStatus, setDeliveryStatus] = useState('');
  const [saveError, setSaveError] = useState('');
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [showDiscardModal, setShowDiscardModal] = useState(false);
  const [showPickupDeliveryPrompt, setShowPickupDeliveryPrompt] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [customerFocusIdx, setCustomerFocusIdx] = useState(-1);
  const [insumoFocusIdx, setInsumoFocusIdx] = useState(-1);
  const [savedFormulaFocusIdx, setSavedFormulaFocusIdx] = useState(-1);
  const dateInputRef = useRef<HTMLInputElement>(null);
  const backButtonRef = useRef<HTMLButtonElement>(null);
  const insumoQueryRef = useRef<HTMLInputElement>(null);
  const quantityRef = useRef<HTMLInputElement>(null);
  const bQtyRef = useRef<HTMLInputElement>(null);
  const budgetNumberRef = useRef<HTMLInputElement>(null);
  const customerQueryRef = useRef<HTMLInputElement>(null);
  const savedFormulaQueryRef = useRef<HTMLInputElement>(null);
  const customerListRef = useRef<HTMLDivElement>(null);
  const insumoListRef = useRef<HTMLDivElement>(null);
  const savedFormulaListRef = useRef<HTMLDivElement>(null);
  useKeepListOptionVisible(customerListRef, customerFocusIdx);
  useKeepListOptionVisible(insumoListRef, insumoFocusIdx);
  useKeepListOptionVisible(savedFormulaListRef, savedFormulaFocusIdx);
  const pendingCustomerName = useRef('');
  const pendingInsumoName = useRef('');
  const { getDraft, saveDraft, removeDraft } = useFormDraft();
  const DRAFT_KEY = 'recipe-new';
  const isDraftMode = !formula && !readOnly;

  useLayoutEffect(() => {
    const scrollContainer = backButtonRef.current?.closest('.overflow-auto');
    if (scrollContainer) scrollContainer.scrollTop = 0;
  }, [formula?.id]);

  const draftRef = useRef({ selectedCustomerId, items, budgetNumber, budgetItems, selectedBudgetIndex, attendantName, deliveryDate, paymentStatus, paymentMethod });
  const skipFirstCleanupRef = useRef(true);
  const completedDraftRef = useRef(false);
  useEffect(() => {
    draftRef.current = { selectedCustomerId, items, budgetNumber, budgetItems, selectedBudgetIndex, attendantName, deliveryDate, paymentStatus, paymentMethod };
  });

  useEffect(() => {
    if (!isDraftMode) return;
    const draft = getDraft<{
      selectedCustomerId: number | '';
      items: FormulaItem[];
      budgetNumber: string;
      budgetItems: BudgetItem[];
      selectedBudgetIndex: number | null;
      attendantName: string;
      deliveryDate: string;
      paymentStatus: string;
      paymentMethod: string;
    }>(DRAFT_KEY);
    if (!draft) return;
    if (draft.selectedCustomerId !== undefined) setSelectedCustomerId(draft.selectedCustomerId);
    if (draft.items?.length) setItems(draft.items);
    if (draft.budgetNumber) setBudgetNumber(draft.budgetNumber);
    if (draft.budgetItems?.length) setBudgetItems(draft.budgetItems);
    if (draft.selectedBudgetIndex != null) setSelectedBudgetIndex(draft.selectedBudgetIndex);
    if (draft.attendantName) setAttendantName(draft.attendantName);
    if (draft.deliveryDate) setDeliveryDate(draft.deliveryDate);
    if (draft.paymentStatus) setPaymentStatus(draft.paymentStatus);
    if (draft.paymentMethod) setPaymentMethod(draft.paymentMethod);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    return () => {
      if (!isDraftMode) return;
      if (skipFirstCleanupRef.current) { skipFirstCleanupRef.current = false; return; }
      if (completedDraftRef.current) return;
      saveDraft(DRAFT_KEY, draftRef.current);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDraftMode]);

  useEffect(() => {
    if (formula) {
      resetIngredientFields();
      if (confirmed) resetBudgetFields();
      setSelectedCustomerId(formula.customer_id);
      setItems(formula.items.map(i => ({ ...i })));
      setBudgetNumber(formula.budget_number ?? '');
      const budgetItems = formula.budget_items ?? [];
      const selIdx = budgetItems.findIndex(bi => bi.is_selected);
      // Fórmulas antigas podem ter uma única opção de orçamento sem a marcação.
      const budgetIndex = selIdx >= 0 ? selIdx : confirmed && budgetItems.length === 1 ? 0 : null;
      setBudgetItems(budgetItems.map(bi => ({ ...bi })));
      setSelectedBudgetIndex(budgetIndex);
      setAttendantName((formula.attendant_name ?? '').toUpperCase());
      setDeliveryDate(formula.delivery_date ? formatDateToBR(formula.delivery_date) : '');
      setPaymentStatus(formula.payment_status ?? '');
      setPartialPaymentAmount(formula.payment_status === 'parcial' && formula.partial_payment_amount != null
        ? formatCurrency(String(formula.partial_payment_amount).replace('.', ','))
        : '');
      setPaymentMethod(formula.payment_method ?? '');
      setDeliveryStatus(formula.delivery_status ?? (formula.status === 'confirmed' ? 'em_producao' : ''));
    }
  }, [formula, confirmed]);

  useEffect(() => {
    if (template) {
      resetIngredientFields();
      setSelectedCustomerId(template.customer_id);
      setItems(template.items.map(i => ({ ...i })));
      setShowTemplateBanner(true);
    }
  }, [template]);

  useEffect(() => {
    if (formula) {
      setLocked(initialLocked);
    }
  }, [formula, initialLocked]);

  const clearForm = () => {
    resetIngredientFields();
    draftRef.current = {
      selectedCustomerId: '', items: [], budgetNumber: '', budgetItems: [], selectedBudgetIndex: null,
      attendantName: '', deliveryDate: '', paymentStatus: '', paymentMethod: '',
    };
    removeDraft(DRAFT_KEY);
    if (template) onClearTemplate?.();
    setSelectedCustomerId('');
    setItems([]);
    setCustomerQuery('');
    setShowAddCustomer(false);
    setShowTemplateBanner(false);
    setSavedFormulaQuery('');
    setAppliedSavedFormula(null);
    setBudgetNumber('');
    resetBudgetFields();
    setBUnit('doses');
    setBudgetItems([]);
    setSelectedBudgetIndex(null);
    setAttendantName('');
    setDeliveryDate('');
    setPaymentStatus('');
    setPartialPaymentAmount('');
    onPartialPaymentAmountChange?.(null);
    setPaymentMethod('');
  };

  const allInsumos = (insumos as Insumo[]) ?? [];
  const selectedInsumo = allInsumos.find(m => m.id === selectedInsumoId) ?? null;
  const editingIngredient = items.find(item => item.insumo_id === editingIngredientId);
  // Preserva quantidades decimais existentes ao alterar apenas a unidade.
  const ingredientQuantity = editingIngredient && quantity === formatQuantity(editingIngredient.quantity)
    ? Number(editingIngredient.quantity) : parseQuantity(quantity);
  const canEditFields = !locked && !readOnly && !saving;
  const canEditFinalization = !saving && (canEditFields || (!!formula && formula.status !== 'cancelled'));
  const canEditCustomer = canEditFields && !confirmed;
  const canCancelFormula = !!formula && !readOnly && (formula.status === 'pending' ||
    (formula.status === 'confirmed' && ['em_producao', 'aguardando_retirada'].includes(formula.delivery_status || 'em_producao')));
  const mq = stripDiacritics(insumoQuery.trim().toLowerCase());
  const filteredInsumos = mq
    ? allInsumos
        .filter(m => stripDiacritics((m.name ?? '').toLowerCase()).includes(mq))
        .sort((a, b) => {
          const nameA = stripDiacritics((a.name ?? '').toLowerCase());
          const nameB = stripDiacritics((b.name ?? '').toLowerCase());
          const diff = (nameB.startsWith(mq) ? 1 : 0) - (nameA.startsWith(mq) ? 1 : 0);
          if (diff !== 0) return diff;
          return nameA.localeCompare(nameB);
        })
    : [];

  const resetIngredientFields = () => {
    setEditingIngredientId(null);
    setSelectedInsumoId('');
    setInsumoQuery('');
    setInsumoFocusIdx(-1);
    setQuantity('');
    setUnit('mg');
    setShowAddInsumo(false);
    setItemError('');
  };

  const startIngredientEdit = (item: FormulaItem) => {
    if (!canEditFields) return;
    resetIngredientFields();
    setEditingIngredientId(item.insumo_id);
    setQuantity(formatQuantity(item.quantity));
    setUnit(item.unit ?? 'mg');
    requestAnimationFrame(() => {
      quantityRef.current?.focus();
      quantityRef.current?.select();
    });
  };

  const cancelIngredientEdit = () => {
    resetIngredientFields();
    requestAnimationFrame(() => insumoQueryRef.current?.focus());
  };

  const updateIngredient = () => {
    if (!canEditFields || !editingIngredient) return;
    const parsedQuantity = ingredientQuantity;
    if (parsedQuantity <= 0) { setItemError('Informe uma quantidade maior que zero.'); return; }
    setItems(current => current.map(item => item.insumo_id === editingIngredientId
      ? { ...item, quantity: parsedQuantity, unit } : item));
    cancelIngredientEdit();
  };

  const removeIngredient = (id: number) => {
    if (!canEditFields) return;
    setItems(current => current.filter(item => item.insumo_id !== id));
    if (editingIngredientId === id) cancelIngredientEdit();
    setItemError('');
  };

  const addIngredient = () => {
    if (!canEditFields || editingIngredientId !== null || !selectedInsumoId) return;
    const parsedQuantity = parseQuantity(quantity);
    if (parsedQuantity <= 0) { setItemError('Informe uma quantidade maior que zero.'); return; }
    if (items.find(i => i.insumo_id === Number(selectedInsumoId))) {
      setItemError('Este insumo já foi adicionado à fórmula.');
      return;
    }
    setItems([...items, { insumo_id: Number(selectedInsumoId), insumo_name: selectedInsumo?.name ?? '', quantity: parsedQuantity, unit }]);
    setSelectedInsumoId('');
    setInsumoQuery('');
    setQuantity('');
    setItemError('');
    requestAnimationFrame(() => insumoQueryRef.current?.focus());
  };

  const allSavedFormulas = (savedFormulas as SavedFormula[]) ?? [];
  const sfq = stripDiacritics(savedFormulaQuery.trim().toLowerCase());
  const filteredSavedFormulas = sfq
    ? allSavedFormulas
        .filter(f => {
          const name = stripDiacritics((f.name ?? '').toLowerCase());
          const budgetNumber = stripDiacritics((f.budget_number ?? '').toLowerCase());
          return name.includes(sfq) || budgetNumber.includes(sfq);
        })
        .sort((a, b) => {
          const nameA = stripDiacritics((a.name ?? '').toLowerCase());
          const nameB = stripDiacritics((b.name ?? '').toLowerCase());
          const diff = (nameB.startsWith(sfq) ? 1 : 0) - (nameA.startsWith(sfq) ? 1 : 0);
          if (diff !== 0) return diff;
          return nameA.localeCompare(nameB);
        })
    : [];

  const applySavedFormula = (f: SavedFormula) => {
    resetIngredientFields();
    setItems(f.items.map(i => ({ insumo_id: i.insumo_id, insumo_name: i.insumo_name ?? '', quantity: i.quantity, unit: i.unit ?? 'mg' })));
    setAppliedSavedFormula(f);
    setSavedFormulaQuery('');
    setItemError('');
    if (f.budget_items && f.budget_items.length > 0) {
      setBudgetItems(f.budget_items.map(b => ({ ...b })));
      setSelectedBudgetIndex(null);
    }
  };

  const resetBudgetFields = () => {
    setEditingBudgetIndex(null);
    setBQty('');
    setBValue('');
    setBudgetError('');
  };

  const startBudgetEdit = (idx: number, item: BudgetItem) => {
    setEditingBudgetIndex(idx);
    setBQty(formatQuantity(item.quantity));
    setBUnit(item.unit);
    setBValue(formatCurrency(String(item.value).replace('.', ',')));
    setBudgetError('');
    requestAnimationFrame(() => {
      bQtyRef.current?.focus();
      bQtyRef.current?.select();
    });
  };

  const saveBudgetItem = () => {
    if (!canEditFields || !bQty || !bValue) return;
    const quantity = parseQuantity(bQty);
    if (quantity <= 0) { setBudgetError('Informe uma quantidade maior que zero.'); return; }
    const value = parseCurrency(bValue);
    if (confirmed && value > 99_999_999.99) { setBudgetError('Informe um valor de até R$ 99.999.999,99.'); return; }
    const item = { quantity, unit: bUnit, value };
    if (editingBudgetIndex === null) {
      setBudgetItems([...budgetItems, item]);
      if (confirmed && budgetItems.length === 0) setSelectedBudgetIndex(0);
    } else {
      setBudgetItems(budgetItems.map((current, idx) => idx === editingBudgetIndex ? item : current));
    }
    resetBudgetFields();
    requestAnimationFrame(() => bQtyRef.current?.focus());
  };

  const removeBudgetItem = (idx: number) => {
    const next = budgetItems.filter((_, i) => i !== idx);
    setBudgetItems(next);
    if (selectedBudgetIndex === idx) setSelectedBudgetIndex(null);
    else if (selectedBudgetIndex !== null && selectedBudgetIndex > idx) setSelectedBudgetIndex(selectedBudgetIndex - 1);
    if (editingBudgetIndex === idx) resetBudgetFields();
    else if (editingBudgetIndex !== null && editingBudgetIndex > idx) setEditingBudgetIndex(editingBudgetIndex - 1);
  };

  const parsedDeliveryDate = parseDateBR(deliveryDate);
  const selectedBudget = selectedBudgetIndex !== null ? budgetItems[selectedBudgetIndex] : undefined;
  const hasSelectedBudget = !!selectedBudget;
  const selectedBudgetValue = selectedBudget ? Number(selectedBudget.value) : null;
  const missingBudgetNumber = confirmed && !!formula?.budget_number && !budgetNumber;
  const missingIngredients = confirmed && !!formula?.items.length && items.length === 0;
  const missingAttendant = confirmed && !!formula?.attendant_name?.trim() && !attendantName.trim();
  const invalidDeliveryDate = !!deliveryDate && !parsedDeliveryDate;
  const parsedPartialPaymentAmount = parseCurrency(partialPaymentAmount);
  const partialPaymentAmountIsInvalid = paymentStatus === 'parcial' && (
    parsedPartialPaymentAmount <= 0 ||
    (selectedBudgetValue !== null && parsedPartialPaymentAmount > selectedBudgetValue)
  );
  const partialPaymentIsInvalid = partialPaymentAmountIsInvalid || (paymentStatus === 'parcial' && selectedBudgetValue === null);
  const originalFinalization = formula ? {
    delivery_date: formula.delivery_date ?? null,
    payment_status: formula.payment_status ?? '',
    partial_payment_amount: formula.partial_payment_amount == null ? null : Number(formula.partial_payment_amount),
    payment_method: formula.payment_method ?? null,
  } : null;
  const currentPartialPaymentAmount = paymentStatus === 'parcial' && partialPaymentAmount
    ? parsedPartialPaymentAmount : null;
  const paymentFieldsChanged = !!originalFinalization && (
    paymentStatus !== originalFinalization.payment_status ||
    (paymentStatus === 'parcial' && currentPartialPaymentAmount !== originalFinalization.partial_payment_amount)
  );
  const finalizationHasChanges = !!originalFinalization && (
    deliveryDate !== (originalFinalization.delivery_date ? formatDateToBR(originalFinalization.delivery_date) : '') ||
    paymentFieldsChanged || (paymentMethod || null) !== originalFinalization.payment_method
  );
  const finalizationOnly = !!formula && formula.status !== 'cancelled' && (locked || readOnly);
  const canOfferPickupDelivery = !!onPickupPaymentComplete && formula?.status === 'confirmed' &&
    formula.delivery_status === 'aguardando_retirada' && formula.payment_status !== 'pago';
  const canSaveFinalization = finalizationHasChanges && !invalidDeliveryDate &&
    (!paymentFieldsChanged || !partialPaymentIsInvalid);
  const canSave = editingIngredientId === null && !!selectedCustomerId && items.length > 0 &&
    !!budgetNumber && budgetItems.length > 0 && hasSelectedBudget &&
    !!attendantName &&
    !invalidDeliveryDate && !partialPaymentIsInvalid;
  const canConfirm = canSave && !!paymentStatus && selectedBudgetIndex !== null && !!parsedDeliveryDate;
  const pendingConfirmationActions = [
    !selectedCustomerId && 'selecione o cliente',
    items.length === 0 && 'adicione pelo menos um insumo',
    editingIngredientId !== null && 'conclua ou cancele a edição do insumo',
    !budgetNumber && 'informe o número do orçamento',
    budgetItems.length === 0 ? 'adicione uma opção de orçamento' : !hasSelectedBudget && 'selecione uma opção de orçamento',
    !attendantName && 'informe o nome do atendente',
    !parsedDeliveryDate && 'informe uma previsão de entrega válida',
    !paymentStatus && 'selecione o pagamento',
    partialPaymentAmountIsInvalid && 'informe uma quantia paga válida',
  ].filter((action): action is string => typeof action === 'string');
  const canSaveConfirmed = editingIngredientId === null && editingBudgetIndex === null && hasSelectedBudget &&
    !missingBudgetNumber && !missingIngredients && !missingAttendant && !invalidDeliveryDate && !partialPaymentIsInvalid;

  const originalBudgets = formula?.budget_items ?? [];
  const originalSelectedIndex = originalBudgets.findIndex(item => item.is_selected);
  const initialSelectedIndex = originalSelectedIndex >= 0 ? originalSelectedIndex : confirmed && originalBudgets.length === 1 ? 0 : null;
  const comparableItems = (list: FormulaItem[]) => list.map(item => [item.insumo_id, Number(item.quantity), item.unit ?? 'mg']);
  const comparableBudgets = (list: BudgetItem[]) => list.map(item => [Number(item.quantity), item.unit, Number(item.value)]);
  const editingBudget = editingBudgetIndex === null ? null : budgetItems[editingBudgetIndex];
  const hasPendingIngredient = editingIngredient
    ? quantity !== formatQuantity(editingIngredient.quantity) || unit !== (editingIngredient.unit ?? 'mg')
    : !!(selectedInsumoId || insumoQuery || quantity);
  const hasPendingBudget = editingBudget
    ? bQty !== formatQuantity(editingBudget.quantity) || bUnit !== editingBudget.unit || bValue !== formatCurrency(String(editingBudget.value).replace('.', ','))
    : !!(bQty || bValue);
  const hasUnsavedChanges = !!formula && (finalizationHasChanges || (canEditFields && (
    selectedCustomerId !== formula.customer_id || budgetNumber !== (formula.budget_number ?? '') ||
    attendantName !== (formula.attendant_name ?? '').toUpperCase() ||
    deliveryStatus !== (formula.delivery_status ?? (formula.status === 'confirmed' ? 'em_producao' : '')) ||
    selectedBudgetIndex !== initialSelectedIndex ||
    JSON.stringify(comparableItems(items)) !== JSON.stringify(comparableItems(formula.items)) ||
    JSON.stringify(comparableBudgets(budgetItems)) !== JSON.stringify(comparableBudgets(originalBudgets)) ||
    hasPendingIngredient || hasPendingBudget
  )));

  const returnToList = () => {
    onPartialPaymentAmountChange?.(null);
    onBack?.();
  };

  const getSaveErrorMessage = (err: any) => {
    const message = String(err?.message ?? '');
    if (message.includes('Número de orçamento já utilizado') || message.includes('Duplicate entry')) {
      return 'Número de orçamento já utilizado. Informe outro número para continuar.';
    }
    return message || 'Não foi possível salvar. Verifique a conexão com o servidor e tente novamente.';
  };

  const buildPayload = (status: string, soloSelected = false) => {
    const payloadBudgetItems = soloSelected && selectedBudgetIndex !== null
      ? budgetItems.filter((_, i) => i === selectedBudgetIndex).map(bi => ({ ...bi, is_selected: true }))
      : budgetItems.map((bi, i) => ({ ...bi, is_selected: selectedBudgetIndex === i }));
    return {
      expected_status: formula?.status,
      customer_id: confirmed && formula ? formula.customer_id : selectedCustomerId as number,
      attendant_name: attendantName,
      items: items.map(i => ({ insumo_id: i.insumo_id, quantity: i.quantity, unit: i.unit ?? 'mg' })),
      budget_number: budgetNumber || undefined,
      budget_items: payloadBudgetItems.length > 0 ? payloadBudgetItems : undefined,
      delivery_date: parsedDeliveryDate,
      payment_status: confirmed ? paymentStatus : (paymentStatus || undefined),
      partial_payment_amount: paymentStatus === 'parcial' ? parsedPartialPaymentAmount : null,
      payment_method: paymentMethod || null,
      delivery_status: confirmed ? undefined : (status === 'confirmed' ? (deliveryStatus || 'em_producao') : deliveryStatus),
      status,
    };
  };

  const handleSave = async () => {
    if (!canSave) return;
    setSaving(true);
    try {
      if (formula) await db.formulas.update(formula.id, buildPayload('pending'), sessionToken ?? undefined);
      else {
        await db.formulas.add(buildPayload('pending'), sessionToken ?? undefined);
        completedDraftRef.current = true;
        removeDraft(DRAFT_KEY);
        clearForm();
      }
      onComplete('pending');
    } catch (err: any) {
      setSaveError(getSaveErrorMessage(err));
    } finally { setSaving(false); }
  };

  const handleConfirm = async () => {
    if (!canConfirm) return;
    setSaving(true);
    try {
      if (formula) await db.formulas.update(formula.id, buildPayload('confirmed', true), sessionToken ?? undefined);
      else {
        await db.formulas.add(buildPayload('confirmed', true), sessionToken ?? undefined);
        completedDraftRef.current = true;
        removeDraft(DRAFT_KEY);
        clearForm();
      }
      onComplete('confirmed');
    } catch (err: any) {
      setSaveError(getSaveErrorMessage(err));
    } finally { setSaving(false); }
  };

  const handleSaveDetails = async (pickupPayment?: PickupPaymentDecision) => {
    if (!formula || !originalFinalization || saving) return;
    if (!pickupPayment && canOfferPickupDelivery && paymentStatus === 'pago') {
      setShowPickupDeliveryPrompt(true);
      return;
    }
    setShowPickupDeliveryPrompt(false);
    if (finalizationOnly ? !canSaveFinalization : !canEditFields || !canSaveConfirmed) {
      if (pickupPayment) {
        setSaveError(invalidDeliveryDate ? 'Informe uma previsão de entrega válida.' : 'Conclua a edição dos campos da fórmula antes de salvar.');
      }
      return;
    }
    setSaving(true);
    try {
      if (finalizationOnly) {
        if (!sessionToken) throw new Error('Sessão inválida ou expirada. Entre novamente.');
        await db.formulas.updateFinalization(formula.id, {
          expected_status: formula.status,
          expected: originalFinalization,
          pickup_payment: pickupPayment,
          values: {
            delivery_date: parsedDeliveryDate,
            payment_status: paymentStatus,
            partial_payment_amount: paymentStatus === 'parcial'
              ? currentPartialPaymentAmount : paymentFieldsChanged ? null : originalFinalization.partial_payment_amount,
            payment_method: paymentMethod || null,
          },
        }, sessionToken);
      } else {
        await db.formulas.update(formula.id, {
          ...buildPayload('confirmed'), pickup_payment: pickupPayment,
        }, sessionToken ?? undefined);
      }
      if (pickupPayment) onPickupPaymentComplete?.(pickupPayment === 'deliver');
      else onComplete(formula.status === 'pending' ? 'pending' : 'confirmed');
    } catch (err: any) {
      setSaveError(getSaveErrorMessage(err));
    } finally { setSaving(false); }
  };

  const handleCancelFormula = async () => {
    if (!formula || !canCancelFormula || saving || !cancelReason.trim()) return;
    setSaving(true);
    try {
      await db.formulas.update(formula.id, {
        ...buildPayload('cancelled'),
        cancel_reason: cancelReason.trim(),
      }, sessionToken ?? undefined);
      onComplete(formula.status === 'pending' ? 'pending' : 'confirmed');
    } catch (err: any) {
      setSaveError(getSaveErrorMessage(err));
    } finally { setSaving(false); }
  };

  const allCustomers = (customers as Customer[]) ?? [];
  const selectedCustomer = allCustomers.find(c => c.id === selectedCustomerId) ?? null;
  const customerName = selectedCustomer?.name ?? (confirmed ? formula?.customer_name : undefined);
  const customerPhone = selectedCustomer?.phone ?? selectedCustomer?.responsible_phone ?? (confirmed ? formula?.customer_phone : undefined);
  const customerSearch = customerQuery.trim();
  const q = stripDiacritics(customerSearch.toLowerCase());
  const qDigits = customerQuery.replace(/\D/g, '');
  const filteredCustomers = (q || qDigits)
    ? allCustomers
        .filter(c => {
          const name = stripDiacritics((c.name ?? '').toLowerCase());
          const matchesName = q && name.includes(q);
          const matchesPhone = qDigits && (c.phone ?? c.responsible_phone ?? '').replace(/\D/g, '').includes(qDigits);
          return matchesName || matchesPhone;
        })
        .sort((a, b) => {
          const score = (c: Customer) => {
            const name = stripDiacritics((c.name ?? '').toLowerCase());
            const phone = (c.phone ?? c.responsible_phone ?? '').replace(/\D/g, '');
            let s = 0;
            if (q && name.startsWith(q)) s += 4;
            else if (q && name.includes(q)) s += 3;
            if (qDigits && phone.startsWith(qDigits)) s += 2;
            else if (qDigits && phone.includes(qDigits)) s += 1;
            return s;
          };
          const diff = score(b) - score(a);
          if (diff !== 0) return diff;
          return (a.name ?? '').localeCompare(b.name ?? '');
        })
    : [];
  const customerResultCount = filteredCustomers.length;
  const customerOptionCount = customerResultCount + 1;

  const openCustomerRegistration = () => {
    pendingCustomerName.current = customerSearch;
    setShowAddCustomer(true);
    setCustomerQuery('');
    setCustomerFocusIdx(-1);
  };

  const focusListOption = (listRef: React.RefObject<HTMLDivElement | null>, idx: number) => {
    listRef.current?.querySelector<HTMLButtonElement>(`[data-idx="${idx}"]`)?.focus();
  };
  const moveListFocus = (listRef: React.RefObject<HTMLDivElement | null>, setIdx: React.Dispatch<React.SetStateAction<number>>, idx: number, dir: 1 | -1, length: number) => {
    const ni = dir === 1 ? (idx < length - 1 ? idx + 1 : 0) : (idx > 0 ? idx - 1 : length - 1);
    setIdx(ni);
    focusListOption(listRef, ni);
  };

  const handleCustomerOptionKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      setCustomerQuery('');
      setCustomerFocusIdx(-1);
      customerQueryRef.current?.focus();
    } else if (customerResultCount > 0 && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault();
      moveListFocus(customerListRef, setCustomerFocusIdx, index, e.key === 'ArrowDown' ? 1 : -1, customerOptionCount);
    }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="w-full space-y-6">
      {onBack && (
        <button ref={backButtonRef} type="button" disabled={saving}
          onClick={() => hasUnsavedChanges ? setShowDiscardModal(true) : returnToList()}
          className="inline-flex items-center gap-2 rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-sm font-semibold text-[#243465] transition-colors hover:bg-[#EFF2FA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#243465] disabled:cursor-not-allowed disabled:opacity-50">
          <ArrowLeft aria-hidden="true" className="h-4 w-4" /> Voltar para a lista
        </button>
      )}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-zinc-900">
            {formula ? `Fórmula #${formula.id}` : template ? 'Repetir Fórmula' : 'Nova Fórmula'}
          </h2>
          <p className="text-zinc-500 text-sm">Funcionário: <strong>{formula ? (formula.created_by_name || 'Não identificado') : user.name}</strong></p>
        </div>
        <div className="flex items-center gap-3">
          {canCancelFormula && (
            <button type="button" disabled={saving} onClick={() => setShowCancelModal(true)}
              className="flex items-center gap-1.5 text-sm font-bold px-4 py-2 rounded-xl border border-red-200 text-red-700 hover:bg-red-50 transition-all disabled:opacity-50 disabled:cursor-not-allowed">
              <X className="w-3.5 h-3.5" /> Cancelar fórmula
            </button>
          )}
          {formula && locked && !readOnly && (
            <button type="button" disabled={saving} onClick={() => {
              setLocked(false);
              if (confirmed) requestAnimationFrame(() => insumoQueryRef.current?.focus());
            }}
              className="flex items-center gap-1.5 text-sm font-bold px-4 py-2 rounded-xl text-white hover:opacity-90 transition-all shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
              style={{ background: GRADIENTS.secondary }}>
              <RefreshCw aria-hidden="true" className="w-3.5 h-3.5" /> Editar
            </button>
          )}
          {!formula && (
            <>
              {(items.length > 0 || selectedCustomerId || budgetItems.length > 0 || budgetNumber || attendantName || deliveryDate || paymentStatus || paymentMethod) && (
                <button type="button" onClick={clearForm}
                  className="flex items-center gap-1.5 text-sm font-medium px-3 py-2 rounded-xl border border-zinc-300 text-zinc-500 hover:border-red-300 hover:text-red-600 hover:bg-red-50 transition-all">
                  <Trash2 className="w-3.5 h-3.5" /> Limpar
                </button>
              )}
              <div className="w-12 h-12 bg-red-100 rounded-xl flex items-center justify-center"><PlusCircle className="w-6 h-6 text-red-700" /></div>
            </>
          )}
        </div>
      </div>

      {showTemplateBanner && template && (
        <div className="flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium"
          style={{ background: COLORS.lightBlueBg, border: `1px solid ${COLORS.lightBlueBorder}`, color: COLORS.secondary }}>
          <RefreshCw className="w-4 h-4 shrink-0" />
          Baseado na fórmula #{template.id} de <strong className="ml-1">{template.customer_name}</strong>.
          Verifique e ajuste antes de finalizar.
        </div>
      )}
      {formula && locked && (
        <div className="flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium"
          style={{ background: COLORS.lightRedBg, border: `1px solid ${COLORS.lightRedBorder}`, color: COLORS.primary }}>
          <AlertCircle className="w-4 h-4 shrink-0" />
          {formula.status === 'cancelled' ? 'Fórmula cancelada — visualização somente leitura.'
            : readOnly ? 'No histórico, os campos de Finalizar podem ser alterados.'
            : 'Os campos de Finalizar podem ser alterados. Para editar os demais campos, clique em "Editar".'}
        </div>
      )}
      {formula?.status === 'cancelled' && (
        <div className="px-4 py-3 rounded-xl text-sm" style={{ background: COLORS.lightRedBg, border: `1px solid ${COLORS.lightRedBorder}`, color: COLORS.primary }}>
          <p className="text-xs font-semibold uppercase tracking-wide mb-1">Justificativa do cancelamento</p>
          <p className="whitespace-pre-wrap">{formula.cancel_reason?.trim() || 'Justificativa não informada.'}</p>
        </div>
      )}
      {/* Linha 1 — Seleção do Cliente */}
      <div className="bg-white p-5 rounded-2xl border border-zinc-200 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold text-zinc-900 text-sm">1. Cliente</h3>
          {confirmed && <span className="text-xs text-zinc-500">Cliente fixo</span>}
        </div>

        {canEditCustomer && showAddCustomer && (
          <div className="border border-dashed border-zinc-200 rounded-xl overflow-hidden mb-4">
            <CustomerManager compact initialName={pendingCustomerName.current} onCreated={async (c: Customer) => { await reloadCustomers(); setSelectedCustomerId(c.id); setShowAddCustomer(false); setCustomerQuery(''); requestAnimationFrame(() => insumoQueryRef.current?.focus()); }} />
          </div>
        )}

        {selectedCustomer || (confirmed && formula) ? (
          <div className="flex items-center justify-between p-3 rounded-xl border border-zinc-200 bg-zinc-50">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-red-100 flex items-center justify-center shrink-0">
                <Users className="w-4 h-4 text-red-700" />
              </div>
              <div className="min-w-0">
                <p className="font-semibold text-zinc-900 text-sm truncate">{customerName}</p>
                <p className="text-xs text-zinc-500">📱 {customerPhone || 'Sem celular cadastrado'}</p>
              </div>
            </div>
            {canEditCustomer && (
              <button type="button" onClick={() => { setSelectedCustomerId(''); setCustomerQuery(''); }}
                className="p-2 text-zinc-300 hover:text-red-500 transition-colors ml-3" title="Trocar cliente">
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        ) : (
          <div className="relative">
            <Search className="absolute left-3 top-2.5 w-4 h-4 text-zinc-400" />
            <input
              className="w-full pl-9 pr-9 py-2 rounded-lg border border-zinc-300 focus:ring-2 focus:ring-red-500 outline-none text-sm uppercase disabled:opacity-60 disabled:cursor-not-allowed"
              value={customerQuery}
              disabled={!canEditCustomer}
              ref={customerQueryRef}
              onChange={e => { setCustomerQuery(e.target.value.toUpperCase()); setCustomerFocusIdx(-1); }}
              onKeyDown={e => {
                if (e.key === 'ArrowDown' && customerResultCount > 0) {
                  e.preventDefault();
                  setCustomerFocusIdx(prev => (prev < customerOptionCount - 1 ? prev + 1 : 0));
                } else if (e.key === 'ArrowUp' && customerResultCount > 0) {
                  e.preventDefault();
                  setCustomerFocusIdx(prev => (prev > 0 ? prev - 1 : customerOptionCount - 1));
                } else if (e.key === 'Enter') {
                  if (customerResultCount > 0) {
                    e.preventDefault();
                    const targetIdx = customerFocusIdx >= 0 && customerFocusIdx < customerOptionCount ? customerFocusIdx : 0;
                    setCustomerFocusIdx(targetIdx);
                    focusListOption(customerListRef, targetIdx);
                  } else if (customerSearch) {
                    e.preventDefault();
                    openCustomerRegistration();
                  }
                } else if (e.key === 'Escape') {
                  setCustomerQuery(''); setCustomerFocusIdx(-1);
                }
              }}
            />
            {customerQuery && (
              <button onClick={() => { setCustomerQuery(''); setCustomerFocusIdx(-1); }} title="Limpar busca"
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-zinc-400 hover:text-red-600 transition-colors">
                <X className="w-4 h-4" />
              </button>
            )}
            {q || qDigits ? (
              <div ref={customerListRef} className={customerResultCount > 0
                ? 'absolute left-0 right-0 mt-1 bg-white border border-zinc-200 rounded-xl shadow-lg overflow-hidden z-10 max-h-64 overflow-y-auto'
                : 'px-1 mt-1'}>
                {filteredCustomers.map((c, idx) => (
                  <button key={c.id} type="button" data-idx={idx}
                    onClick={() => { setSelectedCustomerId(c.id); setCustomerQuery(''); setCustomerFocusIdx(-1); }}
                    onKeyDown={e => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        setSelectedCustomerId(c.id); setCustomerQuery(''); setCustomerFocusIdx(-1);
                        requestAnimationFrame(() => insumoQueryRef.current?.focus());
                      } else {
                        handleCustomerOptionKeyDown(e, idx);
                      }
                    }}
                    className={`w-full text-left px-3 py-2 transition-colors flex items-center gap-2 ${idx === customerFocusIdx ? 'bg-red-100 text-red-900 font-medium' : 'hover:bg-red-50'}`}>
                    <Users className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                    <span className="text-sm truncate flex-1">{c.name}</span>
                    <span className="text-xs text-zinc-400 shrink-0">{c.phone ?? c.responsible_phone ?? ''}</span>
                  </button>
                ))}
                {customerResultCount === 0 && (
                  <p className="text-xs text-zinc-400 mb-2">Nenhum cliente encontrado.</p>
                )}
                <button
                  type="button"
                  data-idx={customerResultCount}
                  onClick={openCustomerRegistration}
                  onKeyDown={e => {
                    if (e.key !== 'Enter') return handleCustomerOptionKeyDown(e, customerResultCount);
                    e.preventDefault();
                    openCustomerRegistration();
                  }}
                  className={`w-full text-left px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 transition-colors flex items-center gap-2 ${customerResultCount > 0 ? 'border-t border-zinc-200' : 'rounded-lg'} ${customerFocusIdx === customerResultCount ? 'bg-red-50' : ''}`}
                >
                  <PlusCircle aria-hidden="true" className="w-4 h-4 shrink-0" />
                  Criar novo cliente "{customerSearch}"
                </button>
              </div>
            ) : (
              <p className="text-xs text-zinc-400 mt-1 px-1">Digite para buscar por nome ou telefone.</p>
            )}
          </div>
        )}
      </div>
      {/* Linha 2 — Insumo */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
      <div className={`bg-white p-5 rounded-2xl border border-zinc-200 shadow-sm ${locked || confirmed ? 'lg:col-span-2' : ''}`}>
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold text-zinc-900 text-sm">2.1 Insumo</h3>
        </div>

        {editingIngredient || selectedInsumo ? (
          <div className="flex items-center justify-between p-3 rounded-xl border border-zinc-200 bg-zinc-50 mb-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-blue-100 flex items-center justify-center shrink-0">
                <ClipboardList className="w-4 h-4 text-red-700" />
              </div>
              <p className="font-semibold text-zinc-900 text-sm truncate">{editingIngredient ? editingIngredient.insumo_name : selectedInsumo?.name}</p>
            </div>
            {canEditFields && !editingIngredient && (
              <button type="button" onClick={() => { setSelectedInsumoId(''); setInsumoQuery(''); }}
                className="p-2 text-zinc-300 hover:text-red-500 transition-colors ml-3" title="Trocar insumo">
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        ) : (
          <div className="relative mb-4">
            {showAddInsumo && (
              <div className="border border-dashed border-zinc-200 rounded-xl overflow-hidden mb-4">
                <div className="flex justify-end bg-zinc-50 px-2">
                  <button
                    type="button"
                    aria-label="Cancelar cadastro de insumo"
                    title="Cancelar cadastro de insumo"
                    className="flex h-11 w-11 items-center justify-center rounded-lg text-zinc-500 hover:bg-red-50 hover:text-red-700"
                    onClick={() => {
                      pendingInsumoName.current = '';
                      setShowAddInsumo(false);
                      requestAnimationFrame(() => insumoQueryRef.current?.focus());
                    }}
                  >
                    <X aria-hidden="true" className="w-5 h-5" />
                  </button>
                </div>
                <InsumoManager compact initialName={pendingInsumoName.current} onCreated={async (m: Insumo) => { await reloadInsumos(); setSelectedInsumoId(m.id); setShowAddInsumo(false); setInsumoQuery(''); requestAnimationFrame(() => quantityRef.current?.focus()); }} />
              </div>
            )}
            <div className="relative">
              {!showAddInsumo && (
                <Search aria-hidden="true" className="absolute left-3 top-2.5 w-4 h-4 text-zinc-400" />
              )}
              <input
                className={`w-full pr-9 py-2 rounded-lg border border-zinc-300 focus:ring-2 focus:ring-red-500 outline-none text-sm disabled:opacity-60 disabled:cursor-not-allowed ${showAddInsumo ? 'pl-3' : 'pl-9'}`}
                value={insumoQuery}
                aria-label="Buscar insumo"
                disabled={!canEditFields}
                ref={insumoQueryRef}
                onChange={e => { setInsumoQuery(e.target.value.toUpperCase()); setInsumoFocusIdx(-1); }}
                onKeyDown={e => {
                  if (e.key === 'ArrowDown' && filteredInsumos.length) {
                    e.preventDefault();
                    setInsumoFocusIdx(prev => (prev < filteredInsumos.length - 1 ? prev + 1 : 0));
                  } else if (e.key === 'ArrowUp' && filteredInsumos.length) {
                    e.preventDefault();
                    setInsumoFocusIdx(prev => (prev > 0 ? prev - 1 : filteredInsumos.length - 1));
                  } else if (e.key === 'Enter') {
                    if (filteredInsumos.length) {
                      e.preventDefault();
                      const targetIdx = insumoFocusIdx >= 0 && insumoFocusIdx < filteredInsumos.length ? insumoFocusIdx : 0;
                      setInsumoFocusIdx(targetIdx);
                      focusListOption(insumoListRef, targetIdx);
                    } else if (insumoQuery.trim()) {
                      e.preventDefault();
                      pendingInsumoName.current = insumoQuery.trim();
                      setShowAddInsumo(true); setInsumoQuery(''); setInsumoFocusIdx(-1);
                    }
                  } else if (e.key === 'Escape') {
                    setInsumoQuery(''); setInsumoFocusIdx(-1);
                  }
                }}
              />
              {insumoQuery && (
                <button onClick={() => { setInsumoQuery(''); setInsumoFocusIdx(-1); }} title="Limpar busca"
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-zinc-400 hover:text-red-600 transition-colors">
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            {filteredInsumos.length > 0 && (
              <div ref={insumoListRef} className="absolute left-0 right-0 mt-1 bg-white border border-zinc-200 rounded-xl shadow-lg overflow-hidden z-10 max-h-64 overflow-y-auto">
                {filteredInsumos.map((m, idx) => (
                  <button key={m.id} type="button" data-idx={idx}
                    onClick={() => { setSelectedInsumoId(m.id); setInsumoQuery(''); setInsumoFocusIdx(-1); }}
                    onKeyDown={e => {
                      if (e.key === 'ArrowDown') {
                        e.preventDefault();
                        moveListFocus(insumoListRef, setInsumoFocusIdx, idx, 1, filteredInsumos.length);
                      } else if (e.key === 'ArrowUp') {
                        e.preventDefault();
                        moveListFocus(insumoListRef, setInsumoFocusIdx, idx, -1, filteredInsumos.length);
                      } else if (e.key === 'Enter') {
                        e.preventDefault();
                        setSelectedInsumoId(m.id); setInsumoQuery(''); setInsumoFocusIdx(-1);
                        requestAnimationFrame(() => quantityRef.current?.focus());
                      } else if (e.key === 'Escape') {
                        e.preventDefault();
                        setInsumoQuery(''); setInsumoFocusIdx(-1);
                        insumoQueryRef.current?.focus();
                      }
                    }}
                    className={`w-full text-left px-3 py-2 transition-colors flex items-center gap-2 ${idx === insumoFocusIdx ? 'bg-red-100 text-red-900 font-medium' : 'hover:bg-red-50'}`}>
                    <ClipboardList className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                    <span className="text-sm truncate flex-1">{m.name}</span>
                  </button>
                ))}
              </div>
            )}
            {mq && filteredInsumos.length === 0 && (
              <div className="px-1 mt-1">
                <p className="text-xs text-zinc-400 mb-2">Nenhum insumo encontrado.</p>
                <button
                  type="button"
                  onClick={() => {
                    pendingInsumoName.current = insumoQuery.trim();
                    setShowAddInsumo(true);
                    setInsumoQuery('');
                    setInsumoFocusIdx(-1);
                  }}
                  className="w-full text-left px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 rounded-lg transition-colors flex items-center gap-2"
                >
                  <PlusCircle className="w-4 h-4 shrink-0" />
                  Criar novo insumo "{insumoQuery.trim()}"
                </button>
              </div>
            )}
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-3 sm:items-end">
          <div className="sm:w-32">
            <label htmlFor="recipe-ingredient-quantity" className="block text-xs font-semibold text-zinc-500 uppercase mb-1">Quantidade</label>
            <input
              id="recipe-ingredient-quantity"
              ref={quantityRef}
              inputMode="decimal"
              maxLength={11}
              className="w-full px-3 py-2 rounded-lg border border-zinc-300 focus:ring-2 focus:ring-red-500 outline-none text-sm text-right disabled:opacity-60 disabled:cursor-not-allowed"
              value={quantity}
              disabled={!canEditFields}
              onChange={e => { setQuantity(formatQuantityInput(e.target.value)); setItemError(''); }}
            />
          </div>
          <div className="sm:w-36">
            <label className="block text-xs font-semibold text-zinc-500 uppercase mb-1">Unidade</label>
            <UnitCycle value={unit} onChange={setUnit} options={INGREDIENT_UNITS} disabled={!canEditFields} />
          </div>
          <div className="flex-1 space-y-1">
            {itemError && <p className="text-xs text-red-600 font-medium bg-red-50 px-2 py-1 rounded">{itemError}</p>}
            {quantity !== '' && ingredientQuantity <= 0 && <p className="text-xs font-medium" style={{ color: COLORS.primary }}>Informe uma quantidade maior que zero.</p>}
            {canEditFields && (
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={(!editingIngredient && !selectedInsumoId) || ingredientQuantity <= 0} onClick={editingIngredient ? updateIngredient : addIngredient}
                  className="flex-1 text-white px-3 py-2 rounded-lg font-medium text-sm hover:opacity-90 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                  style={{ background: GRADIENTS.secondary }}>
                  {editingIngredient ? 'Atualizar ingrediente' : '+ Adicionar à fórmula'}
                </button>
                {editingIngredient && <button type="button" onClick={cancelIngredientEdit} className="px-3 py-2 rounded-lg bg-zinc-100 text-zinc-600 hover:bg-zinc-200 text-sm font-semibold transition-colors">Cancelar</button>}
              </div>
            )}
          </div>
        </div>

        {editingIngredient && <p role="status" className="mt-2 text-xs" style={{ color: COLORS.secondary }}>Atualize ou cancele a edição do ingrediente antes de salvar ou confirmar a fórmula.</p>}

        <div className="mt-4 pt-3 border-t border-zinc-100">
          <div className="flex items-center justify-between mb-3">
            <h4 className="text-xs font-semibold text-zinc-500 uppercase tracking-wide">Insumos adicionados</h4>
            <span className="text-xs font-bold px-2 py-0.5 rounded-full" style={{ background: COLORS.lightRedBg, color: COLORS.primary }}>
              {items.length} {items.length === 1 ? 'insumo' : 'insumos'}
            </span>
          </div>

          {items.length === 0 ? (
            <p className="text-sm text-zinc-400" style={{ color: missingIngredients ? COLORS.primary : undefined }}>
              {missingIngredients ? 'Adicione pelo menos um insumo.' : 'Nenhum insumo adicionado ainda.'}
            </p>
          ) : (
            <div className="space-y-2">
              {items.map((item, idx) => (
                <motion.div initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} key={item.insumo_id}
                  className="flex items-center justify-between p-3 rounded-xl border border-zinc-100"
                  style={{ background: editingIngredientId === item.insumo_id ? COLORS.lightBlueBg : idx % 2 === 0 ? COLORS.rowAlt : '#fff', borderColor: editingIngredientId === item.insumo_id ? COLORS.lightBlueBorder : undefined }}>
                  <div className="min-w-0">
                    <p className="font-semibold text-zinc-900 text-sm truncate">{item.insumo_name}</p>
                    <p className="text-xs text-zinc-400">{formatQuantity(item.quantity)} {formatUnit(item.unit ?? 'mg')}</p>
                  </div>
                  {canEditFields && (
                    <div className="flex items-center gap-2 ml-3 shrink-0">
                      <button type="button" onClick={() => editingIngredientId === item.insumo_id ? cancelIngredientEdit() : startIngredientEdit(item)}
                        aria-label={`${editingIngredientId === item.insumo_id ? 'Cancelar edição de' : 'Editar'} ${item.insumo_name}`}
                        aria-pressed={editingIngredientId === item.insumo_id}
                        className={`text-xs font-semibold px-3 py-1 rounded-lg transition-colors ${editingIngredientId === item.insumo_id ? 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200' : 'hover:bg-[#EFF2FA]'}`}
                        style={editingIngredientId === item.insumo_id ? undefined : { color: COLORS.secondary }}>
                        {editingIngredientId === item.insumo_id ? 'Cancelar' : 'Editar'}
                      </button>
                      <button type="button" onClick={() => removeIngredient(item.insumo_id)}
                        className="text-zinc-300 hover:text-[#C5243E] transition-colors p-1" title="Remover insumo" aria-label={`Remover ${item.insumo_name}`}>
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Linha 2.2 — Fórmula Salva */}
      {!locked && !confirmed && (
        <div className="bg-white p-5 rounded-2xl border border-zinc-200 shadow-sm">
          <h3 className="font-semibold text-zinc-900 text-sm mb-1">2.2 Fórmula Salva</h3>
          <p className="text-xs text-zinc-500 mb-4">Selecione uma fórmula salva para preencher automaticamente os insumos (substitui a lista atual).</p>

          {appliedSavedFormula && (
            <div className="flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium mb-4"
              style={{ background: COLORS.lightBlueBg, border: `1px solid ${COLORS.lightBlueBorder}`, color: COLORS.secondary }}>
              <RefreshCw className="w-4 h-4 shrink-0" />
              <span className="flex-1 min-w-0">
                Fórmula salva <strong>{appliedSavedFormula.name}</strong> aplicada — os insumos da lista foram substituídos.
              </span>
              <button type="button" onClick={() => setAppliedSavedFormula(null)}
                className="text-zinc-400 hover:text-red-600 transition-colors" title="Dispensar aviso">
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {allSavedFormulas.length === 0 ? (
            <p className="text-sm text-zinc-400">Nenhuma fórmula salva cadastrada. Cadastre uma na tela "Minhas Fórmulas".</p>
          ) : (
            <div className="relative">
              <Search className="absolute left-3 top-2.5 w-4 h-4 text-zinc-400" />
              <input
                className="w-full pl-9 pr-9 py-2 rounded-lg border border-zinc-300 focus:ring-2 focus:ring-red-500 outline-none text-sm"
                value={savedFormulaQuery}
                ref={savedFormulaQueryRef}
                onChange={e => { setSavedFormulaQuery(e.target.value); setSavedFormulaFocusIdx(-1); }}
                onKeyDown={e => {
                  if (e.key === 'ArrowDown' && filteredSavedFormulas.length) {
                    e.preventDefault();
                    setSavedFormulaFocusIdx(prev => (prev < filteredSavedFormulas.length - 1 ? prev + 1 : 0));
                  } else if (e.key === 'ArrowUp' && filteredSavedFormulas.length) {
                    e.preventDefault();
                    setSavedFormulaFocusIdx(prev => (prev > 0 ? prev - 1 : filteredSavedFormulas.length - 1));
                  } else if (e.key === 'Enter' && filteredSavedFormulas.length) {
                    e.preventDefault();
                    const targetIdx = savedFormulaFocusIdx >= 0 && savedFormulaFocusIdx < filteredSavedFormulas.length ? savedFormulaFocusIdx : 0;
                    setSavedFormulaFocusIdx(targetIdx);
                    focusListOption(savedFormulaListRef, targetIdx);
                  } else if (e.key === 'Escape') {
                    setSavedFormulaQuery(''); setSavedFormulaFocusIdx(-1);
                  }
                }}
              />
              {savedFormulaQuery && (
                <button onClick={() => { setSavedFormulaQuery(''); setSavedFormulaFocusIdx(-1); }} title="Limpar busca"
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-zinc-400 hover:text-red-600 transition-colors">
                  <X className="w-4 h-4" />
                </button>
              )}
              {filteredSavedFormulas.length > 0 && (
                <div ref={savedFormulaListRef} className="absolute left-0 right-0 mt-1 bg-white border border-zinc-200 rounded-xl shadow-lg overflow-hidden z-10 max-h-64 overflow-y-auto">
                  {filteredSavedFormulas.map((f, idx) => (
                    <button key={f.id} type="button" data-idx={idx}
                      onClick={() => { applySavedFormula(f); setSavedFormulaFocusIdx(-1); }}
                      onKeyDown={e => {
                        if (e.key === 'ArrowDown') {
                          e.preventDefault();
                          moveListFocus(savedFormulaListRef, setSavedFormulaFocusIdx, idx, 1, filteredSavedFormulas.length);
                        } else if (e.key === 'ArrowUp') {
                          e.preventDefault();
                          moveListFocus(savedFormulaListRef, setSavedFormulaFocusIdx, idx, -1, filteredSavedFormulas.length);
                        } else if (e.key === 'Enter') {
                          e.preventDefault();
                          applySavedFormula(f); setSavedFormulaFocusIdx(-1);
                          requestAnimationFrame(() => budgetNumberRef.current?.focus());
                        } else if (e.key === 'Escape') {
                          e.preventDefault();
                          setSavedFormulaQuery(''); setSavedFormulaFocusIdx(-1);
                          savedFormulaQueryRef.current?.focus();
                        }
                      }}
                      className={`w-full text-left px-3 py-2 transition-colors flex items-center gap-2 ${idx === savedFormulaFocusIdx ? 'bg-red-100 text-red-900 font-medium' : 'hover:bg-red-50'}`}>
                      <Bookmark className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                      <div className="flex items-center gap-2 w-full min-w-0">
                        <span className="text-sm truncate flex-1">{f.name}</span>
                        {f.budget_number && (
                          <span className="text-xs text-zinc-500 shrink-0 whitespace-nowrap">
                            {f.budget_number}
                          </span>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              )}
              {sfq && filteredSavedFormulas.length === 0 && (
                <p className="text-xs text-zinc-400 mt-1 px-1">Nenhuma fórmula salva encontrada.</p>
              )}
            </div>
          )}
        </div>
      )}
      </div>

      {/* Linha 3 — Orçamento */}
      <div className="bg-white p-5 rounded-2xl border border-zinc-200 shadow-sm">
        <h3 className="font-semibold text-zinc-900 text-sm mb-4">3. Orçamento</h3>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-[auto_minmax(0,1fr)] md:items-start">
          <div className="w-36 max-w-full">
            <label htmlFor="budget-number" className="block text-xs font-semibold text-zinc-500 uppercase mb-1">Número de orçamento</label>
            <input
              ref={budgetNumberRef}
              id="budget-number"
              inputMode="numeric"
              maxLength={6}
              className="w-full px-3 py-2 rounded-lg border border-zinc-300 focus:ring-2 focus:ring-[var(--pf-primary)] outline-none text-sm text-right disabled:opacity-60 disabled:cursor-not-allowed"
              value={budgetNumber}
              disabled={!canEditFields}
              aria-invalid={missingBudgetNumber}
              aria-describedby={missingBudgetNumber ? 'budget-number-error' : undefined}
              onChange={e => setBudgetNumber(e.target.value.replace(/\D/g, '').slice(0, 6))}
            />
            {missingBudgetNumber && <p id="budget-number-error" className="mt-1 text-xs text-[var(--pf-primary)]">Informe o número do orçamento.</p>}
          </div>

          <div>
            {(!confirmed || !locked) && (
              <>
                <div className="flex flex-wrap items-end gap-3">
                  <div className="sm:w-28">
                    <label htmlFor="budget-quantity" className="block text-xs font-semibold text-zinc-500 uppercase mb-1">Quantidade</label>
                    <input
                      ref={bQtyRef}
                      id="budget-quantity"
                      inputMode="decimal"
                      maxLength={confirmed ? 13 : 7}
                      className="w-full px-3 py-2 rounded-lg border border-zinc-300 focus:ring-2 focus:ring-red-500 outline-none text-sm text-right disabled:opacity-60 disabled:cursor-not-allowed"
                      value={bQty}
                      disabled={!canEditFields}
                      onChange={e => { setBudgetError(''); setBQty(formatQuantityInput(e.target.value, confirmed ? 7 : 3)); }}
                    />
                  </div>
                  <div className="sm:w-36">
                    <label htmlFor="budget-unit" className="block text-xs font-semibold text-zinc-500 uppercase mb-1">Unidade</label>
                    <UnitCycle id="budget-unit" value={bUnit} onChange={setBUnit} options={BUDGET_UNITS} disabled={!canEditFields} />
                  </div>
                  <div className="min-w-28 flex-1">
                    <label htmlFor="budget-value" className="block text-xs font-semibold text-zinc-500 uppercase mb-1">Valor (R$)</label>
                    <input
                      id="budget-value"
                      inputMode="decimal"
                      className="w-full px-3 py-2 rounded-lg border border-zinc-300 focus:ring-2 focus:ring-[var(--pf-primary)] outline-none text-sm text-right disabled:opacity-60 disabled:cursor-not-allowed"
                      value={bValue}
                      disabled={!canEditFields}
                      onChange={e => {
                        setBudgetError('');
                        const input = e.currentTarget;
                        const formatted = formatCurrency(input.value);
                        const caret = currencyCaretPosition(input.value, input.selectionStart ?? input.value.length);
                        setBValue(formatted);
                        requestAnimationFrame(() => input.setSelectionRange(caret, caret));
                      }}
                      onKeyDown={e => {
                        if (e.key === 'Enter' && bQty && bValue) {
                          e.preventDefault();
                          saveBudgetItem();
                        }
                      }}
                    />
                  </div>
                  {!locked && (
                    <div className="flex flex-wrap gap-2">
                      <button type="button" disabled={!canEditFields || !bQty || !bValue} onClick={saveBudgetItem}
                        className="text-white px-4 py-2 rounded-lg font-medium text-sm hover:opacity-90 transition-all disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
                        style={{ background: GRADIENTS.secondary }}>
                        {editingBudgetIndex === null ? '+ Adicionar' : 'Atualizar orçamento'}
                      </button>
                      {editingBudgetIndex !== null && (
                        <button type="button" onClick={resetBudgetFields}
                          className="px-3 py-2 rounded-lg bg-zinc-100 text-zinc-600 hover:bg-zinc-200 text-sm font-semibold transition-colors">
                          Cancelar edição
                        </button>
                      )}
                    </div>
                  )}
                </div>
                {budgetError && <p role="alert" className="mt-2 text-xs text-red-600 font-medium bg-red-50 px-2 py-1 rounded">{budgetError}</p>}
                {editingBudgetIndex !== null && <p role="status" className="mt-2 text-xs" style={{ color: COLORS.secondary }}>Atualize ou cancele a edição do orçamento antes de salvar a fórmula.</p>}
              </>
            )}

            {budgetItems.length > 0 && (
              <div role="group" aria-label="Opções de orçamento" className="mt-3 space-y-2">
                {budgetItems.map((bi, idx) => {
                  const isSelected = selectedBudgetIndex === idx;
                  return (
                    <div key={idx}
                      className={`flex flex-wrap items-center gap-3 p-3 rounded-xl border ${isSelected ? 'border-red-300' : 'border-zinc-100'}`}
                      style={{ background: isSelected ? COLORS.pinkSoft : (idx % 2 === 0 ? COLORS.rowAlt : '#fff') }}>
                      <label className={`flex flex-1 items-center gap-3 text-sm text-zinc-700 ${canEditFields ? 'cursor-pointer' : ''}`}>
                        <input type="radio" name="budgetSelection" className="w-4 h-4 accent-[var(--pf-primary)] shrink-0"
                          checked={isSelected}
                          disabled={!canEditFields}
                          onChange={() => setSelectedBudgetIndex(idx)}
                          onKeyDown={e => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              setSelectedBudgetIndex(idx);
                            }
                          }} />
                        <span>
                          <strong>{formatQuantity(bi.quantity)}</strong> {formatUnit(bi.unit)} · <span className="font-semibold text-zinc-900">R$ {Number(bi.value).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                        </span>
                      </label>
                      {canEditFields && (
                        <div className="flex items-center gap-2">
                          {confirmed && (
                            <button type="button" onClick={() => startBudgetEdit(idx, bi)}
                              disabled={editingBudgetIndex !== null}
                              aria-label={`Editar opção de orçamento ${idx + 1}`}
                              className="text-xs font-semibold px-3 py-1 rounded-lg hover:bg-[#EFF2FA] disabled:opacity-50"
                              style={{ color: COLORS.secondary }}>
                              Editar
                            </button>
                          )}
                          <button type="button" onClick={() => removeBudgetItem(idx)}
                            className="text-zinc-300 hover:text-red-500 transition-colors p-1" title="Remover item do orçamento"
                            aria-label={`Remover opção de orçamento ${idx + 1}`}>
                            <Trash2 aria-hidden="true" className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bloco 4 — Informações */}
      <div className="bg-white p-5 rounded-2xl border border-zinc-200 shadow-sm">
        <h3 className="font-semibold text-zinc-900 text-sm mb-4">4. Informações</h3>
        <div>
          <label htmlFor="attendant-name" className="block text-xs font-semibold text-zinc-500 uppercase mb-1">Nome do Atendente</label>
          <input
            id="attendant-name"
            type="text"
            maxLength={100}
            className="w-full px-3 py-2 rounded-lg border border-zinc-300 focus:ring-2 focus:ring-red-500 outline-none text-sm disabled:opacity-60 disabled:cursor-not-allowed"
            value={attendantName}
            disabled={!canEditFields}
            aria-invalid={missingAttendant}
            aria-describedby={missingAttendant ? 'attendant-name-error' : undefined}
            onChange={e => setAttendantName(e.target.value.toUpperCase())}
          />
          {missingAttendant && <p id="attendant-name-error" className="mt-1 text-xs text-[var(--pf-primary)]">Informe o nome do atendente.</p>}
        </div>
      </div>

      {/* Bloco 5 — Finalizar */}
      <div className="bg-white p-5 rounded-2xl border border-zinc-200 shadow-sm">
        <h3 className="font-semibold text-zinc-900 text-sm mb-4">5. Finalizar</h3>
        <div className={(confirmed || readOnly) ? 'grid grid-cols-1 gap-6 md:grid-cols-3' : 'grid grid-cols-1 md:grid-cols-2 gap-6'}>
          <div>
            <label htmlFor="delivery-date" className="block text-xs font-semibold text-zinc-500 uppercase mb-1">Previsão de entrega</label>
            <div className="relative">
              <input
                id="delivery-date"
                type="text"
                inputMode="numeric"
                maxLength={10}
                className="w-full pr-10 px-3 py-2 rounded-lg border border-zinc-300 focus:ring-2 focus:ring-red-500 outline-none text-sm disabled:opacity-60 disabled:cursor-not-allowed"
                value={deliveryDate}
                disabled={!canEditFinalization}
                aria-invalid={invalidDeliveryDate}
                aria-describedby={invalidDeliveryDate ? 'delivery-date-error' : undefined}
                onChange={e => setDeliveryDate(formatDateBR(e.target.value))}
              />
              {canEditFinalization && deliveryDate && (
                <button type="button" onClick={() => setDeliveryDate('')}
                  className="absolute right-9 top-1/2 -translate-y-1/2 p-1 text-zinc-400 hover:text-red-600 transition-colors" title="Limpar data">
                  <X className="w-4 h-4" />
                </button>
              )}
              <button type="button" onClick={() => dateInputRef.current?.showPicker()} disabled={!canEditFinalization}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-zinc-400 hover:text-red-700 transition-colors rounded-lg hover:bg-red-50 disabled:opacity-40 disabled:cursor-not-allowed" title="Abrir calendário">
                <Calendar className="w-4 h-4" />
              </button>
              <input
                ref={dateInputRef}
                type="date"
                className="absolute inset-0 w-full opacity-0 pointer-events-none"
                tabIndex={-1}
                aria-hidden="true"
                value={parsedDeliveryDate ?? ''}
                disabled={!canEditFinalization}
                onChange={e => {
                  const value = e.target.value ? formatDateToBR(e.target.value) : '';
                  setDeliveryDate(value);
                }}
              />
            </div>
            {invalidDeliveryDate && <p id="delivery-date-error" className="mt-1 text-xs text-[var(--pf-primary)]">Informe uma previsão de entrega válida.</p>}
            {formula && formula.status !== 'pending' && (
              <dl className="mt-3">
                <dt className="text-xs font-semibold text-zinc-500 uppercase mb-1">Data de entrega</dt>
                <dd className="text-sm text-zinc-700">
                  {formula.delivered_at
                    ? formatDateToBR(formula.delivered_at.slice(0, 10))
                    : formula.delivery_status === 'entregue' || formula.status === 'delivered'
                      ? 'Não registrada'
                      : 'Ainda não entregue'}
                </dd>
              </dl>
            )}
          </div>
          <div>
            <label htmlFor="payment-status" className="block text-xs font-semibold text-zinc-500 uppercase mb-1">Pagamento</label>
            <select id="payment-status" className="w-full px-3 py-2 rounded-lg border border-zinc-300 focus:ring-2 focus:ring-red-500 outline-none bg-white text-sm disabled:opacity-60 disabled:cursor-not-allowed"
              value={paymentStatus} disabled={!canEditFinalization} onChange={e => {
                const status = e.target.value;
                setPaymentStatus(status);
                if (status !== 'parcial') {
                  setPartialPaymentAmount('');
                  onPartialPaymentAmountChange?.(null);
                }
                if (status === 'pago' && canOfferPickupDelivery) setShowPickupDeliveryPrompt(true);
              }}>
              <option value="">{confirmed || formula?.status === 'delivered' ? 'Não informado' : 'Selecione...'}</option>
              <option value="pago">Pago</option>
              <option value="parcial">Parcial</option>
              <option value="pagar_na_retirada">Pagar na retirada</option>
            </select>
          </div>
          {paymentStatus === 'parcial' && (
            <div>
              <label className="block text-xs font-semibold text-zinc-500 uppercase mb-1">Quantia paga</label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-zinc-500">R$</span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={partialPaymentAmount}
                  disabled={!canEditFinalization}
                  onChange={e => {
                    const input = e.currentTarget;
                    const formattedValue = formatCurrency(input.value);
                    const value = selectedBudgetValue !== null && parseCurrency(formattedValue) > selectedBudgetValue
                      ? formatCurrency(selectedBudgetValue.toFixed(2).replace('.', ','))
                      : formattedValue;
                    const caret = value === formattedValue
                      ? currencyCaretPosition(input.value, input.selectionStart ?? input.value.length)
                      : value.length;
                    setPartialPaymentAmount(value);
                    onPartialPaymentAmountChange?.(value || null);
                    requestAnimationFrame(() => input.setSelectionRange(caret, caret));
                  }}
                  placeholder="0,00"
                  aria-label="Quantia paga"
                  className="w-full pl-9 pr-3 py-2 rounded-lg border border-zinc-300 focus:ring-2 focus:ring-red-500 outline-none text-sm disabled:opacity-60 disabled:cursor-not-allowed"
                />
              </div>
              {selectedBudgetValue === null ? (
                <p className="mt-1 text-xs text-red-600">Selecione uma opção de orçamento para validar o limite.</p>
              ) : !partialPaymentAmount || parsedPartialPaymentAmount <= 0 ? (
                <p className="mt-1 text-xs text-red-600">Informe uma quantia maior que zero.</p>
              ) : parsedPartialPaymentAmount > selectedBudgetValue ? (
                <p className="mt-1 text-xs text-red-600">A quantia paga não pode ser maior que o valor do orçamento selecionado (R$ {selectedBudgetValue.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}).</p>
              ) : null}
            </div>
          )}
          <div>
            <label htmlFor="payment-method" className="block text-xs font-semibold text-zinc-500 uppercase mb-1">Forma de pagamento</label>
            <select id="payment-method" className="w-full px-3 py-2 rounded-lg border border-zinc-300 focus:ring-2 focus:ring-red-500 outline-none bg-white text-sm disabled:opacity-60 disabled:cursor-not-allowed"
              value={paymentMethod} disabled={!canEditFinalization} onChange={e => setPaymentMethod(e.target.value)}>
              <option value="">Selecione (opcional)...</option>
              <option value="cartao">Cartão</option>
              <option value="dinheiro">Dinheiro</option>
              <option value="pix">Pix</option>
            </select>
          </div>
        </div>
        {finalizationOnly && (
          <div className="mt-5 flex justify-end">
            <button type="button" disabled={!canSaveFinalization || saving} onClick={() => handleSaveDetails()}
              className="px-5 py-2.5 rounded-xl text-white text-sm font-bold hover:opacity-90 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              style={{ background: GRADIENTS.secondary }}>
              {saving ? 'Salvando...' : 'Salvar alterações de Finalizar'}
            </button>
          </div>
        )}
      </div>

      {/* Bloco 6 — Ações */}
      {!locked && !readOnly && !confirmed && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <button type="button" disabled={!canSave || saving} onClick={handleSave}
              className="w-full disabled:opacity-50 disabled:cursor-not-allowed text-white py-3.5 rounded-xl font-bold text-base hover:opacity-90 transition-all shadow-lg"
              style={{ background: GRADIENTS.secondary }}>
              {saving ? 'Salvando...' : '💾 Salvar'}
            </button>
            <p className="text-center text-xs text-zinc-400 mt-2">
              {canSave ? 'Pronto para salvar' : !hasSelectedBudget
                ? 'Selecione um orçamento para salvar a fórmula'
                : 'Preencha os blocos 1 a 4 (cliente, insumos, orçamento e informações)'}
            </p>
          </div>
          <div>
            <button type="button" disabled={!canConfirm || saving} onClick={handleConfirm}
              className="w-full disabled:opacity-50 disabled:cursor-not-allowed text-white py-3.5 rounded-xl font-bold text-base hover:opacity-90 transition-all shadow-lg"
              style={{ background: GRADIENTS.primary }}>
              {saving ? 'Salvando...' : '✓ Confirmar'}
            </button>
            <p role="status" className="text-center text-xs text-zinc-400 mt-2">
              {canConfirm
                ? 'Pronto para confirmar'
                : `Para confirmar, ${new Intl.ListFormat('pt-BR').format(pendingConfirmationActions)}.`}
            </p>
          </div>
        </div>
      )}

      {formula && confirmed && !locked && !readOnly && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="md:col-span-2">
            <button type="button" disabled={!canSaveConfirmed || saving} onClick={() => handleSaveDetails()}
              className="w-full text-white py-3.5 rounded-xl font-bold text-base hover:opacity-90 transition-all shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
              style={{ background: GRADIENTS.secondary }}>
              {saving ? 'Salvando...' : '💾 Salvar alterações'}
            </button>
            {!hasSelectedBudget && (
              <p className="text-center text-xs text-zinc-400 mt-2">
                Selecione um orçamento para salvar a fórmula
              </p>
            )}
          </div>
        </div>
      )}

      {showCancelModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => { if (!saving) setShowCancelModal(false); }}
          onKeyDown={e => { if (e.key === 'Escape' && !saving) setShowCancelModal(false); }}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6" onClick={e => e.stopPropagation()} onKeyDown={handleDialogArrowNavigation} role="dialog" aria-modal="true">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-red-100 flex items-center justify-center shrink-0">
                <X className="w-5 h-5 text-red-600" />
              </div>
              <div>
                <h3 className="font-bold text-zinc-900 text-lg">Cancelar fórmula</h3>
                <p className="text-xs text-zinc-500">A fórmula sairá da fila de confirmadas.</p>
              </div>
            </div>
            <label className="block text-xs font-semibold text-zinc-500 uppercase mb-1">Justificativa (obrigatória)</label>
            <textarea
              autoFocus
              className="w-full px-3 py-2 rounded-lg border border-zinc-300 focus:ring-2 focus:ring-red-500 outline-none text-sm min-h-[90px] resize-none disabled:opacity-60 disabled:cursor-not-allowed"
              value={cancelReason} disabled={saving}
              onChange={e => setCancelReason(e.target.value)} />
            <div className="flex gap-3 mt-4">
              <button type="button" disabled={saving} onClick={() => setShowCancelModal(false)}
                className="flex-1 py-2.5 rounded-xl border border-zinc-300 text-zinc-600 font-semibold text-sm hover:bg-zinc-50 transition-all disabled:opacity-50">
                Voltar
              </button>
              <button type="button" disabled={!cancelReason.trim() || saving} onClick={handleCancelFormula}
                className="flex-1 py-2.5 rounded-xl text-white font-semibold text-sm hover:opacity-90 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                style={{ background: GRADIENTS.primary }}>
                {saving ? 'Cancelando...' : 'Confirmar cancelamento'}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal isOpen={showDiscardModal} title="Descartar alterações?"
        message="As alterações ainda não foram salvas. Deseja voltar para a lista mesmo assim?"
        confirmLabel="Descartar e voltar" cancelLabel="Continuar editando"
        onConfirm={returnToList} onClose={() => setShowDiscardModal(false)} />

      <ConfirmModal isOpen={showPickupDeliveryPrompt} title="Deseja marcar a fórmula como ENTREGUE?"
        confirmLabel="Sim" cancelLabel="Não" onConfirm={() => handleSaveDetails('deliver')}
        onCancel={() => handleSaveDetails('keep')} onClose={() => setShowPickupDeliveryPrompt(false)} />

      {saveError && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4"
          onClick={() => setSaveError('')}
          onKeyDown={e => { if (e.key === 'Escape') setSaveError(''); }}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6" onClick={e => e.stopPropagation()} onKeyDown={handleDialogArrowNavigation} role="dialog" aria-modal="true" aria-labelledby="save-error-title">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-100 flex items-center justify-center shrink-0">
                <AlertCircle className="w-5 h-5 text-red-600" />
              </div>
              <div>
                <h3 id="save-error-title" className="font-bold text-zinc-900 text-lg">Não foi possível salvar</h3>
                <p className="text-sm text-zinc-700 mt-2">{saveError}</p>
              </div>
            </div>
            <div className="mt-5 flex justify-end">
              <button type="button" onClick={() => setSaveError('')} autoFocus
                className="px-5 py-2.5 rounded-xl text-white font-semibold text-sm hover:opacity-90 transition-all"
                style={{ background: GRADIENTS.primary }}>
                Entendi
              </button>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
}
