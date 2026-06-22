/**
 * Calculates the net balances and optimal settlement transactions for a given event,
 * tracking both pending and settled states for each transaction.
 * 
 * @param {Array} participants - List of participant user objects { id, nombre, alias, telefono }
 * @param {Array} expenses - List of expenses { id, monto, pagador_id, descripcion, participantes_ids }
 * @param {Array} manualPayments - List of manual payments { id, deudor_id, acreedor_id, monto }
 * @returns {Object} { balances, transactions, totalExpenses, share, isEventSaldado }
 */
export function calculateEventDebts(participants, expenses, manualPayments = []) {
  if (!participants || participants.length === 0) {
    return { balances: {}, transactions: [], totalExpenses: 0, share: 0, isEventSaldado: true };
  }

  const N = participants.length;
  const totalExpenses = expenses.reduce((sum, exp) => sum + (exp.monto || 0), 0);

  // Initialize shares and paid per participant
  const sharesPerUser = {};
  const spentPerUser = {};
  participants.forEach(p => {
    sharesPerUser[p.id] = 0;
    spentPerUser[p.id] = 0;
  });

  expenses.forEach(exp => {
    if (spentPerUser[exp.pagador_id] !== undefined) {
      spentPerUser[exp.pagador_id] += exp.monto || 0;
    }

    let consumers = exp.participantes_ids && exp.participantes_ids.length > 0
      ? exp.participantes_ids
      : participants.map(p => p.id);

    consumers = consumers.filter(id => sharesPerUser[id] !== undefined);

    if (consumers.length > 0) {
      const expenseShare = exp.monto / consumers.length;
      consumers.forEach(cid => {
        sharesPerUser[cid] += expenseShare;
      });
    }
  });

  // Calculate base balances (before manual payments)
  const baseBalances = {};
  participants.forEach(p => {
    const rawShare = sharesPerUser[p.id];
    baseBalances[p.id] = spentPerUser[p.id] - Math.round(rawShare);
  });

  // Calculate base transactions (debts required to balance the event)
  let creditors = [];
  let debtors = [];

  participants.forEach(p => {
    const bal = baseBalances[p.id];
    if (bal > 0) {
      creditors.push({ id: p.id, nombre: p.nombre, alias: p.alias, telefono: p.telefono, amount: bal });
    } else if (bal < 0) {
      debtors.push({ id: p.id, nombre: p.nombre, alias: p.alias, telefono: p.telefono, amount: -bal });
    }
  });

  creditors.sort((a, b) => b.amount - a.amount);
  debtors.sort((a, b) => b.amount - a.amount);

  const baseTransactions = [];
  let i = 0;
  let j = 0;

  // Clone amounts for the greedy algorithm
  const tempCreditors = creditors.map(c => ({ ...c }));
  const tempDebtors = debtors.map(d => ({ ...d }));

  while (i < tempCreditors.length && j < tempDebtors.length) {
    const creditor = tempCreditors[i];
    const debtor = tempDebtors[j];

    const payAmount = Math.min(creditor.amount, debtor.amount);

    if (payAmount > 0) {
      baseTransactions.push({
        deudor_id: debtor.id,
        deudor_nombre: debtor.nombre,
        deudor_alias: debtor.alias,
        deudor_telefono: debtor.telefono,
        acreedor_id: creditor.id,
        acreedor_nombre: creditor.nombre,
        acreedor_alias: creditor.alias,
        acreedor_telefono: creditor.telefono,
        monto: payAmount,
        monto_saldado: 0,
        estado: 'pendiente' // 'pendiente' or 'saldado'
      });

      creditor.amount -= payAmount;
      debtor.amount -= payAmount;
    }

    if (creditor.amount === 0) i++;
    if (debtor.amount === 0) j++;
  }

  // Match manual payments to base transactions:
  // For each manual payment, we consume it against the corresponding base transaction
  const tempManualPayments = manualPayments.map(mp => ({ ...mp, remaining: mp.monto }));

  baseTransactions.forEach(tx => {
    // Find manual payments between this deudor and acreedor
    tempManualPayments.forEach(mp => {
      if (mp.deudor_id === tx.deudor_id && mp.acreedor_id === tx.acreedor_id && mp.remaining > 0) {
        const matchAmount = Math.min(tx.monto - tx.monto_saldado, mp.remaining);
        tx.monto_saldado += matchAmount;
        mp.remaining -= matchAmount;
      }
    });

    if (tx.monto_saldado >= tx.monto) {
      tx.estado = 'saldado';
    } else if (tx.monto_saldado > 0) {
      tx.estado = 'parcial';
    } else {
      tx.estado = 'pendiente';
    }
  });

  // Calculate actual net balances (after manual payments)
  const netBalances = {};
  participants.forEach(p => {
    netBalances[p.id] = baseBalances[p.id];
  });

  manualPayments.forEach(pm => {
    if (netBalances[pm.deudor_id] !== undefined) {
      netBalances[pm.deudor_id] += pm.monto;
    }
    if (netBalances[pm.acreedor_id] !== undefined) {
      netBalances[pm.acreedor_id] -= pm.monto;
    }
  });

  const balancesMap = {};
  participants.forEach(p => {
    balancesMap[p.id] = {
      nombre: p.nombre,
      alias: p.alias,
      telefono: p.telefono,
      paid: spentPerUser[p.id],
      share: Math.round(sharesPerUser[p.id]),
      netBalance: netBalances[p.id]
    };
  });

  // The event is fully settled if there are no pending or partial transactions
  const isEventSaldado = baseTransactions.length === 0 || baseTransactions.every(tx => tx.estado === 'saldado');

  return {
    balances: balancesMap,
    transactions: baseTransactions,
    totalExpenses,
    share: Math.round(totalExpenses / N),
    isEventSaldado
  };
}
