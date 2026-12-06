import { useEffect, useState } from "react";
import { Icon } from "@iconify/react";
import "../../styles/expenses.css";
import Spinner from "../../components/Spinner";
import
{
  getExpensesApi,
  createExpenseApi,
  updateExpenseApi
}
from "../../api/expenses";

const PAGE_SIZE = 10;

function getBlankForm()
{
  return {
    expense_name: "",
    expense_type: "expense",
    frequency: "one_time",
    category: "Supplies",
    amount: "",
    branch_id: "Hagonoy",
    expense_date: new Date().toLocaleDateString("en-CA"),
    notes: ""
  };
}

function formatType(type = "")
{
  return type.toLowerCase() === "bill" ? "Bill" : "Expense";
}

function formatFrequency(frequency = "")
{
  return frequency.toLowerCase() === "monthly" ? "Monthly" : "One Time";
}

function Expenses()
{
  const [expenses, setExpenses] = useState([]);
  const [loadingExpenses, setLoadingExpenses] = useState(true);
  const [clinicFilter, setClinicFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [form, setForm] = useState(getBlankForm());
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() =>
  {
    setCurrentPage(1);
  }, [clinicFilter, search, dateFrom, dateTo]);

  useEffect(() =>
  {
    loadExpenses();
  }, []);

  async function loadExpenses()
  {
    try
    {
      setLoadingExpenses(true);
      const response = await getExpensesApi();
      setExpenses(response.expenses || []);
    }
    catch (error)
    {
      console.error(error);
    }
    finally
    {
      setLoadingExpenses(false);
    }
  }

  async function handleSave()
  {
    try
    {
      if (editingExpense)
      {
        await updateExpenseApi(editingExpense.id, form);
      }
      else
      {
        await createExpenseApi(form);
      }
      closeModal();
      loadExpenses();
    }
    catch (error)
    {
      console.error(error);
    }
  }

  function openAdd()
  {
    setEditingExpense(null);
    setForm(getBlankForm());
    setShowModal(true);
  }

  function openEdit(expense)
  {
    setEditingExpense(expense);
    setForm({ ...expense });
    setShowModal(true);
  }

  function closeModal()
  {
    setShowModal(false);
    setEditingExpense(null);
    setForm(getBlankForm());
  }

  const filteredExpenses = expenses.filter((expense) =>
  {
    const matchesClinic = clinicFilter === "All" || expense.branch_id === clinicFilter;
    const matchesFrom = !dateFrom || expense.expense_date >= dateFrom;
    const matchesTo = !dateTo || expense.expense_date <= dateTo;
    const matchesSearch = (expense.expense_name || "").toLowerCase().includes(search.toLowerCase());
    return matchesClinic && matchesFrom && matchesTo && matchesSearch;
  });

  const expenseItems = filteredExpenses.filter((e) => e.expense_type === "expense");
  const billItems = filteredExpenses.filter((e) => e.expense_type === "bill");
  const totalExpenses = expenseItems.reduce((sum, e) => sum + Number(e.amount || 0), 0);
  const totalBills = billItems.reduce((sum, e) => sum + Number(e.amount || 0), 0);
  const operatingCost = totalExpenses + totalBills;

  const totalPages = Math.max(1, Math.ceil(filteredExpenses.length / PAGE_SIZE));
  const paginatedExpenses = filteredExpenses.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  useEffect(() =>
  {
    if (currentPage > totalPages) setCurrentPage(totalPages);
  }, [currentPage, totalPages]);

  const pageNumbers = Array.from({ length: totalPages }, (_, i) => i + 1)
    .filter((n) => n === 1 || n === totalPages || Math.abs(n - currentPage) <= 1)
    .reduce((acc, n, idx, arr) =>
    {
      if (idx > 0 && n - arr[idx - 1] > 1) acc.push("...");
      acc.push(n);
      return acc;
    }, []);

  return (
    <div className="exp-content">
      <div className="exp-page-header">
        <h2>Expenses & Bills</h2>
      </div>

      <div className="exp-page-container">

        <div className="exp-toolbar">
          <div className="exp-search-wrap">
            <Icon icon="bi:search" className="exp-search-icon" width="16" height="16" aria-hidden="true" />
            <input type="text" className="exp-search-input" placeholder="Search expense or bill..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>

          <select className="exp-select" aria-label="Clinic" value={clinicFilter} onChange={(e) => setClinicFilter(e.target.value)}>
            <option value="All">All Clinics</option>
            <option value="Hagonoy">Hagonoy</option>
            <option value="Paombong">Paombong</option>
          </select>

          <label className="exp-date-pill">
            <span>From</span>
            <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
          </label>

          <label className="exp-date-pill">
            <span>To</span>
            <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
          </label>

          <button type="button" className="exp-btn-add" onClick={openAdd}>
            <Icon icon="bi:plus-lg" aria-hidden="true" />
            Add Expense
          </button>
        </div>

        <div className="exp-metrics">
          <div className="exp-metric-card">
            <div className="exp-mc-label">Total Expenses</div>
            <div className="exp-mc-value">₱{totalExpenses.toLocaleString()}</div>
            <div className="exp-mc-sub">{expenseItems.length} expense records</div>
          </div>

          <div className="exp-metric-card">
            <div className="exp-mc-label">Total Bills</div>
            <div className="exp-mc-value">₱{totalBills.toLocaleString()}</div>
            <div className="exp-mc-sub">{billItems.length} bill records</div>
          </div>

          <div className="exp-metric-card">
            <div className="exp-mc-label">Operating Cost</div>
            <div className="exp-mc-value">₱{operatingCost.toLocaleString()}</div>
            <div className="exp-mc-sub">Expenses + bills</div>
          </div>
        </div>

        <div className="exp-table">
          <div className="exp-table-header">
            <span>Name</span>
            <span>Type</span>
            <span>Frequency</span>
            <span>Category</span>
            <span>Branch</span>
            <span>Date</span>
            <span>Amount</span>
            <span></span>
          </div>

          {loadingExpenses ? (
            <div className="exp-empty"><Spinner size="lg" /></div>
          ) : paginatedExpenses.length === 0 ? (
            <div className="exp-empty">No expenses found.</div>
          ) : (
            paginatedExpenses.map((expense) => (
              <div key={expense.id} className="exp-table-row">
                <span className="exp-name-text">{expense.expense_name}</span>
                <span className={`exp-pill exp-pill-${(expense.expense_type || "expense").toLowerCase()}`}>{formatType(expense.expense_type)}</span>
                <span>{formatFrequency(expense.frequency)}</span>
                <span>{expense.category || "—"}</span>
                <span>{expense.branch_id || "—"}</span>
                <span>{expense.expense_date}</span>
                <span className="exp-amount-text">₱{Number(expense.amount || 0).toLocaleString()}</span>
                <span className="exp-row-actions">
                  <button type="button" className="exp-icon-btn exp-icon-edit" title="Edit" aria-label="Edit expense" onClick={() => openEdit(expense)}>
                    <Icon icon="bi:pencil-square" aria-hidden="true" />
                  </button>
                </span>
              </div>
            ))
          )}
        </div>

        <div className="exp-pagination">
          <span className="exp-pagination-info">
            {filteredExpenses.length > 0 ? `Showing ${(currentPage - 1) * PAGE_SIZE + 1}–${Math.min(currentPage * PAGE_SIZE, filteredExpenses.length)} of ${filteredExpenses.length}` : "No expenses"}
          </span>

          <div className="exp-pagination-controls">
            <button type="button" className="exp-page-btn" disabled={currentPage === 1 || loadingExpenses} onClick={() => setCurrentPage(currentPage - 1)}>‹</button>

            {pageNumbers.map((item, idx) =>
              item === "..." ? (
                <span key={`ellipsis-${idx}`} className="exp-page-ellipsis">…</span>
              ) : (
                <button key={item} type="button" className={`exp-page-btn ${currentPage === item ? "exp-page-active" : ""}`} disabled={loadingExpenses} onClick={() => setCurrentPage(item)}>{item}</button>
              )
            )}

            <button type="button" className="exp-page-btn" disabled={currentPage >= totalPages || loadingExpenses} onClick={() => setCurrentPage(currentPage + 1)}>›</button>
          </div>
        </div>
      </div>

      {showModal && (
        <div className="exp-modal-overlay" onClick={closeModal}>
          <div className="exp-modal" onClick={(e) => e.stopPropagation()}>

            <div className="exp-modal-header">
              <h3>{editingExpense ? "Edit Expense / Bill" : "Add Expense / Bill"}</h3>
            </div>

            <div className="exp-modal-body">
              <div className="exp-details-card">

                <section className="exp-details-section">
                  <div className="exp-details-heading">
                    <div className="exp-details-heading-title">
                      <span className="exp-details-icon"><Icon icon="bi:receipt" aria-hidden="true" /></span>
                      <h4>Expense Information</h4>
                    </div>
                  </div>

                  <div className="exp-details-content">
                    <div className="exp-form-grid">
                      <div className="exp-field exp-field-span-2">
                        <label htmlFor="exp-name">Expense / Bill Name</label>
                        <input id="exp-name" className="exp-modal-input" placeholder="e.g. Electric Bill June" value={form.expense_name} onChange={(e) => setForm({ ...form, expense_name: e.target.value })} />
                      </div>

                      <div className="exp-field">
                        <label htmlFor="exp-type">Type</label>
                        <select id="exp-type" className="exp-modal-input" value={form.expense_type} onChange={(e) => setForm({ ...form, expense_type: e.target.value })}>
                          <option value="expense">Expense</option>
                          <option value="bill">Bill</option>
                        </select>
                      </div>

                      <div className="exp-field">
                        <label htmlFor="exp-frequency">Frequency</label>
                        <select id="exp-frequency" className="exp-modal-input" value={form.frequency} onChange={(e) => setForm({ ...form, frequency: e.target.value })}>
                          <option value="one_time">One Time</option>
                          <option value="monthly">Monthly</option>
                        </select>
                      </div>

                      <div className="exp-field">
                        <label htmlFor="exp-category">Category</label>
                        <select id="exp-category" className="exp-modal-input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                          <option>Supplies</option>
                          <option>Utilities</option>
                          <option>Equipment</option>
                          <option>Maintenance</option>
                          <option>Payroll</option>
                          <option>Marketing</option>
                          <option>Others</option>
                        </select>
                      </div>

                      <div className="exp-field">
                        <label htmlFor="exp-branch">Branch</label>
                        <select id="exp-branch" className="exp-modal-input" value={form.branch_id} onChange={(e) => setForm({ ...form, branch_id: e.target.value })}>
                          <option value="Hagonoy">Hagonoy</option>
                          <option value="Paombong">Paombong</option>
                        </select>
                      </div>
                    </div>
                  </div>
                </section>

                <section className="exp-details-section">
                  <div className="exp-details-heading">
                    <div className="exp-details-heading-title">
                      <span className="exp-details-icon"><Icon icon="bi:cash-coin" aria-hidden="true" /></span>
                      <h4>Amount & Date</h4>
                    </div>
                  </div>

                  <div className="exp-details-content">
                    <div className="exp-form-grid">
                      <div className="exp-field">
                        <label htmlFor="exp-amount">Amount</label>
                        <input id="exp-amount" type="number" className="exp-modal-input" placeholder="0.00" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
                      </div>

                      <div className="exp-field">
                        <label htmlFor="exp-date">Date Recorded</label>
                        <input id="exp-date" type="date" className="exp-modal-input" value={form.expense_date} onChange={(e) => setForm({ ...form, expense_date: e.target.value })} />
                      </div>
                    </div>
                  </div>
                </section>

                <section className="exp-details-section">
                  <div className="exp-details-heading">
                    <div className="exp-details-heading-title">
                      <span className="exp-details-icon"><Icon icon="bi:card-text" aria-hidden="true" /></span>
                      <h4>Notes</h4>
                    </div>
                  </div>

                  <div className="exp-details-content">
                    <div className="exp-field">
                      <label htmlFor="exp-notes">Optional notes</label>
                      <textarea id="exp-notes" className="exp-modal-input exp-modal-textarea" placeholder="Optional notes..." value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
                    </div>
                  </div>
                </section>

              </div>
            </div>

            <div className="exp-modal-footer">
              <button type="button" className="exp-action exp-action-close" onClick={closeModal}>
                <Icon icon="bi:x-lg" aria-hidden="true" />
                Cancel
              </button>

              <button type="button" className="exp-action exp-action-save" onClick={handleSave}>
                <Icon icon="bi:check-circle" aria-hidden="true" />
                {editingExpense ? "Update Expense" : "Save Expense"}
              </button>
            </div>

          </div>
        </div>
      )}
    </div>
  );
}

export default Expenses;