import type { Account, AccountingPeriodMetrics, Category, CurrencyConfig, Transaction } from '@/types/finance';
import { formatCurrency } from '@/utils/format';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export interface MonthlyPdfReportInput {
  periodLabel: string;
  currency: CurrencyConfig;
  metrics: AccountingPeriodMetrics;
  transactions: Transaction[];
  categories: Category[];
  accounts: Account[];
}

/**
 * Generates a clean, luxury-styled printable HTML monthly financial report
 * compatible with expo-print (`Print.printToFileAsync` / `Print.printAsync`).
 */
export function buildMonthlyPdfHtml({
  periodLabel,
  currency,
  metrics,
  transactions,
  categories,
  accounts,
}: MonthlyPdfReportInput): string {
  const catMap = new Map(categories.map((c) => [c.id, c]));
  const accMap = new Map(accounts.map((a) => [a.id, a.name]));

  const savingsRate =
    metrics.income > 0 ? Math.round((metrics.netCashFlow / metrics.income) * 1000) / 10 : 0;

  const topCategories = categories
    .filter((c) => c.type === 'expense' && !c.parentId)
    .map((cat) => ({
      name: cat.name,
      spent: Math.max(0, metrics.spentByCategory[cat.id] ?? 0),
    }))
    .filter((item) => item.spent > 0)
    .sort((a, b) => b.spent - a.spent)
    .slice(0, 8);

  const catRowsHtml = topCategories
    .map((item) => {
      const share = metrics.netExpense > 0 ? Math.round((item.spent / metrics.netExpense) * 100) : 0;
      return `
        <tr>
          <td>${escapeHtml(item.name)}</td>
          <td class="num">${share}%</td>
          <td class="num strong">${escapeHtml(formatCurrency(item.spent, currency))}</td>
        </tr>`;
    })
    .join('');

  const txRowsHtml = transactions
    .map((tx) => {
      const cat = tx.categoryId ? catMap.get(tx.categoryId) : undefined;
      const parentId = tx.parentCategoryId ?? cat?.parentId;
      const parent = parentId ? catMap.get(parentId) : undefined;
      const catText = parent ? `${parent.name} › ${cat?.name ?? ''}` : cat?.name ?? '—';
      const accText = tx.toAccountId
        ? `${accMap.get(tx.accountId) ?? ''} → ${accMap.get(tx.toAccountId) ?? ''}`
        : accMap.get(tx.accountId) ?? '';
      const amtClass =
        tx.type === 'income' || tx.type === 'refund'
          ? 'pos'
          : tx.type === 'investment'
            ? 'gold'
            : tx.type === 'transfer'
              ? 'muted'
              : 'neg';
      const signedAmt =
        tx.type === 'expense' ? -tx.amount : tx.type === 'income' || tx.type === 'refund' ? tx.amount : tx.amount;

      return `
        <tr>
          <td>${escapeHtml(tx.date)}</td>
          <td>${escapeHtml(tx.title)}</td>
          <td>${escapeHtml(tx.type.toUpperCase())}</td>
          <td>${escapeHtml(catText)}</td>
          <td>${escapeHtml(accText)}</td>
          <td class="num ${amtClass}">${escapeHtml(
            formatCurrency(signedAmt, currency, { signed: tx.type !== 'transfer' && tx.type !== 'investment' })
          )}</td>
        </tr>`;
    })
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Aureus Money Statement — ${escapeHtml(periodLabel)}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      background: #FAF9F6;
      color: #1E201E;
      margin: 0;
      padding: 28px;
      font-size: 12px;
      line-height: 1.45;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      border-bottom: 2px solid #0F5C4D;
      padding-bottom: 14px;
      margin-bottom: 20px;
    }
    .brand {
      font-size: 22px;
      font-weight: 700;
      color: #0F5C4D;
      letter-spacing: -0.4px;
    }
    .subtitle { color: #6E736E; font-size: 12px; margin-top: 2px; }
    .period { text-align: right; }
    .period-title { font-size: 14px; font-weight: 700; color: #1E201E; }
    .summary-grid {
      display: flex;
      gap: 10px;
      margin-bottom: 20px;
    }
    .card {
      flex: 1;
      background: #FFFFFF;
      border: 1px solid #EFECE6;
      border-radius: 12px;
      padding: 12px 14px;
    }
    .card-label {
      font-size: 10px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: #6E736E;
      font-weight: 600;
    }
    .card-val {
      font-size: 18px;
      font-weight: 700;
      margin-top: 4px;
      font-variant-numeric: tabular-nums;
    }
    .pos { color: #0F5C4D; }
    .neg { color: #C85A4A; }
    .gold { color: #9B7A3B; }
    .muted { color: #6E736E; }
    .section-title {
      font-size: 13px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: #0F5C4D;
      margin: 18px 0 8px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      background: #FFFFFF;
      border: 1px solid #EFECE6;
      border-radius: 10px;
      overflow: hidden;
    }
    th {
      background: #F3F0EA;
      color: #6E736E;
      text-align: left;
      font-size: 10px;
      text-transform: uppercase;
      letter-spacing: 0.4px;
      padding: 8px 10px;
      border-bottom: 1px solid #EFECE6;
    }
    td {
      padding: 8px 10px;
      border-bottom: 1px solid #F3F0EA;
      font-size: 11px;
    }
    tr:last-child td { border-bottom: none; }
    .num { text-align: right; font-variant-numeric: tabular-nums; }
    .strong { font-weight: 700; }
    .footer {
      margin-top: 24px;
      padding-top: 10px;
      border-top: 1px solid #EFECE6;
      font-size: 10px;
      color: #6E736E;
      display: flex;
      justify-content: space-between;
    }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">Aureus Money</div>
      <div class="subtitle">Personal Finance Statement · Strict Accounting Summary</div>
    </div>
    <div class="period">
      <div class="period-title">${escapeHtml(periodLabel)}</div>
      <div class="subtitle">${transactions.length} transactions</div>
    </div>
  </div>

  <div class="summary-grid">
    <div class="card">
      <div class="card-label">Income</div>
      <div class="card-val pos">${escapeHtml(formatCurrency(metrics.income, currency))}</div>
    </div>
    <div class="card">
      <div class="card-label">Net Expenses</div>
      <div class="card-val neg">${escapeHtml(formatCurrency(metrics.netExpense, currency))}</div>
    </div>
    <div class="card">
      <div class="card-label">Total Savings</div>
      <div class="card-val">${escapeHtml(formatCurrency(metrics.netCashFlow, currency))}</div>
    </div>
    <div class="card">
      <div class="card-label">Savings Rate</div>
      <div class="card-val gold">${savingsRate}%</div>
    </div>
  </div>

  <div class="section-title">Category Breakdown</div>
  <table>
    <thead>
      <tr><th>Category</th><th class="num">Share %</th><th class="num">Net Spend</th></tr>
    </thead>
    <tbody>
      ${catRowsHtml || '<tr><td colspan="3" class="muted">No expenses in this period.</td></tr>'}
    </tbody>
  </table>

  <div class="section-title">Transaction Ledger</div>
  <table>
    <thead>
      <tr>
        <th>Date</th>
        <th>Title</th>
        <th>Type</th>
        <th>Category</th>
        <th>Account</th>
        <th class="num">Amount</th>
      </tr>
    </thead>
    <tbody>
      ${txRowsHtml || '<tr><td colspan="6" class="muted">No transactions in this period.</td></tr>'}
    </tbody>
  </table>

  <div class="footer">
    <span>Self-transfers (Net 0), Investments, and Refunds follow strict accounting rules.</span>
    <span>Generated ${escapeHtml(new Date().toLocaleDateString('en-IN'))}</span>
  </div>
</body>
</html>`;
}
