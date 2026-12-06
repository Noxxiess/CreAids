import { useEffect, useState } from "react";
import "bootstrap-icons/font/bootstrap-icons.css";
import "../styles/payment.css";
import Spinner from "../components/Spinner";
import
{
  getPaymentsApi,
  getAppointmentServicesApi,
  markPaymentPaidApi,
  cancelPaymentApi,
  undoPaymentPaidApi,
  reinstatePaymentApi,
  addServiceToPaymentApi,
  markServiceNotPerformedApi,
  markServicePerformedApi
}
from "../api/appointments";
import { jsPDF } from "jspdf";
import axios from "axios";

const AVATAR_PALETTES = [
  { bg: "#fce4ec", color: "#c62828" },
  { bg: "#e8eaf6", color: "#283593" },
  { bg: "#e8f5e9", color: "#2e7d32" },
  { bg: "#fff8e1", color: "#f57f17" },
  { bg: "#e3f2fd", color: "#1565c0" },
  { bg: "#f3e5f5", color: "#6a1b9a" },
];

const PAGE_SIZE = 6;

// Still needs to be paid: awaiting verification, downpayment only, or nothing paid yet.
const PENDING_STATUSES = ["pending", "downpayment_paid", "pending_verification"];

// Closed records never count toward Outstanding or Pending.
const CLOSED_STATUSES = ["cancelled", "no_show"];

function formatStatus(status = "")
{
  switch (status.toLowerCase())
  {
    case "downpayment_paid": return "Downpayment";
    case "pending_verification": return "For Verification";
    case "no_show": return "No Show";
    case "cancelled": return "Cancelled";
    case "paid": return "Paid";
    case "pending": return "Pending";
    default: return status;
  }
}

function getInitials(name)
{
  return (name || "").trim().split(" ").slice(0, 2).map(word => word[0]).join("").toUpperCase();
}

function getAvatarPalette(name)
{
  const index = ((name || "").charCodeAt(0) || 0) % AVATAR_PALETTES.length;
  return AVATAR_PALETTES[index];
}

// Same rule the table uses: rejected bookings are stored as cancelled + rejection_reason.
function isRejectedPayment(p)
{
  return p?.status === "rejected" || (p?.status === "cancelled" && !!p?.rejection_reason);
}

function isClosedPayment(p)
{
  const paymentStatus = (p?.payment_status || "").toLowerCase();
  const appointmentStatus = (p?.status || "").toLowerCase();
  return CLOSED_STATUSES.includes(paymentStatus) || CLOSED_STATUSES.includes(appointmentStatus) || isRejectedPayment(p);
}

function Payment()
{
  const [payments, setPayments] = useState([]);
  const [loadingPayments, setLoadingPayments] = useState(true);
  const [loadingServices, setLoadingServices] = useState(false);
  const [highlightedId, setHighlightedId] = useState(localStorage.getItem("highlightPaymentId"));
  const [showReceipt, setShowReceipt] = useState(false);
  const [clinicFilter, setClinicFilter] = useState("All");
  const [filterStatus, setFilterStatus] = useState("");
  const [filterMethod, setFilterMethod] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [editingPayment, setEditingPayment] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [services, setServices] = useState([]);
  const [allServices, setAllServices] = useState([]);
  const [showAddService, setShowAddService] = useState(false);
  const [addingServiceId, setAddingServiceId] = useState(null);

  useEffect(() =>
  {
    setCurrentPage(1);
  }, [clinicFilter, filterStatus, filterMethod, searchTerm]);

  useEffect(() =>
  {
    loadPayments();
    loadAllServices();
  }, []);

  async function loadPayments()
  {
    try
    {
      setLoadingPayments(true);
      const response = await getPaymentsApi();
      const list = response.payments || [];
      setPayments(list);
      return list;
    }
    catch (error)
    {
      console.error(error);
      return [];
    }
    finally
    {
      setLoadingPayments(false);
    }
  }

  async function loadAllServices()
  {
    try
    {
      const response = await axios.get(`${import.meta.env.VITE_API_URL}/services`);
      setAllServices(response.data.services || []);
    }
    catch (error) { console.error(error); }
  }

  async function handleEdit(p)
  {
    setEditingPayment(p);
    setEditForm({ ...p });

    try
    {
      setLoadingServices(true);
      const response = await getAppointmentServicesApi(p.id);
      setServices(response.services || []);
    }
    catch (error)
    {
      console.error(error);
      setServices([]);
    }
    finally
    {
      setLoadingServices(false);
    }
  }

  function handleCancel()
  {
    setEditingPayment(null);
    setEditForm({});
    setServices([]);
    setShowAddService(false);
  }

  async function handleMarkPaid()
  {
    try
    {
      await markPaymentPaidApi(editingPayment.id);
      await loadPayments();
      handleCancel();
    }
    catch (error) { console.error(error); }
  }

  async function handleCancelPayment()
  {
    try
    {
      await cancelPaymentApi(editingPayment.id);
      await loadPayments();
      handleCancel();
    }
    catch (error) { console.error(error); }
  }

  async function handleNotPerformed(service)
  {
    try
    {
      await markServiceNotPerformedApi(service.id);
      const updatedPayments = await loadPayments();
      const updatedPayment = updatedPayments.find(p => p.id === editingPayment.id);
      if (updatedPayment) await handleEdit(updatedPayment);
    }
    catch (error) { console.error(error); }
  }

  async function handlePerformed(service)
  {
    try
    {
      await markServicePerformedApi(service.id);
      await handleEdit(editingPayment);
    }
    catch (error) { console.error(error); }
  }

  async function handleUndoPaid()
  {
    try
    {
      await undoPaymentPaidApi(editingPayment.id);
      const updatedPayments = await loadPayments();
      const updatedPayment = updatedPayments.find(p => p.id === editingPayment.id);

      if (updatedPayment)
      {
        setEditingPayment(updatedPayment);
        setEditForm(updatedPayment);
      }
    }
    catch (error) { console.error(error); }
  }

  async function handleReinstate()
  {
    try
    {
      await reinstatePaymentApi(editingPayment.id);
      await loadPayments();
      handleCancel();
    }
    catch (error) { console.error(error); }
  }

  async function handleAddService(service)
  {
    try
    {
      setAddingServiceId(service.id);
      await addServiceToPaymentApi(editingPayment.id, service.id);
      const updatedPayments = await loadPayments();
      const updatedPayment = updatedPayments.find(p => p.id === editingPayment.id);
      await handleEdit(updatedPayment || editingPayment);
      setShowAddService(false);
    }
    catch (error) { console.error("Error adding service:", error); }
    finally { setAddingServiceId(null); }
  }

  function handleGenerateInvoice()
  {
    const doc = new jsPDF();
    doc.setFontSize(20); doc.text("JUANA SMILE DENTAL CLINIC", 20, 20);
    doc.setFontSize(14); doc.text("INVOICE", 20, 30); doc.line(20, 35, 190, 35);
    let y = 50;
    doc.text(`Invoice #: ${editForm.invoice_number || `INV-${editForm.id?.slice(0, 8).toUpperCase()}`}`, 20, y); y += 10;
    doc.text(`Patient: ${editForm.guest_name}`, 20, y); y += 10;
    doc.text(`Clinic: ${editForm.branch_id}`, 20, y); y += 10;
    doc.text(`Date: ${editForm.appointment_date}`, 20, y); y += 15;
    doc.text("Services", 20, y); y += 10;
    services.forEach(s => { doc.text(`${s.service_name}`, 20, y); doc.text(`PHP ${Number(s.price).toLocaleString()}`, 140, y); y += 8; });
    y += 10;
    doc.text(`Total Amount: PHP ${Number(editForm.total_amount || 0).toLocaleString()}`, 20, y); y += 10;
    doc.text(`Amount Paid: PHP ${Number(editForm.amount_paid || 0).toLocaleString()}`, 20, y); y += 10;
    doc.text(`Remaining Balance: PHP ${Number(editForm.remaining_balance || 0).toLocaleString()}`, 20, y);
    doc.save(`Invoice-${editForm.guest_name?.replaceAll(" ", "-")}.pdf`);
  }

  function handleGenerateOfficialReceipt()
  {
    const doc = new jsPDF();
    doc.setFontSize(20); doc.text("JUANA SMILE DENTAL CLINIC", 20, 20);
    doc.setFontSize(14); doc.text("OFFICIAL RECEIPT", 20, 30); doc.line(20, 35, 190, 35);
    let y = 50;
    doc.text(`Receipt No: OR-${editForm.id?.slice(0, 8).toUpperCase()}`, 20, y); y += 10;
    doc.text(`Patient: ${editForm.guest_name}`, 20, y); y += 10;
    doc.text(`Branch: ${editForm.branch_id}`, 20, y); y += 10;
    doc.text(`Payment Method: ${editForm.payment_method}`, 20, y); y += 10;
    doc.text(`Date Paid: ${new Date().toLocaleDateString()}`, 20, y); y += 15;
    doc.setFontSize(16); doc.text(`Amount Received: PHP ${Number(editForm.total_amount || 0).toLocaleString()}`, 20, y); y += 20;
    doc.setFontSize(12); doc.text("Payment received in full for dental services rendered.", 20, y); y += 30;
    doc.text("________________________", 20, y); y += 10; doc.text("Authorized Signature", 20, y);
    doc.save(`Official-Receipt-${editForm.guest_name?.replaceAll(" ", "-")}.pdf`);
  }

  // Today in Manila (YYYY-MM-DD), not UTC.
  const todayManila = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Manila" });

  const filteredPayments = payments.filter(payment =>
  {
    if (clinicFilter !== "All" && (payment.branch_id || "").trim().toLowerCase() !== clinicFilter.trim().toLowerCase()) return false;

    const search = searchTerm.toLowerCase();
    const matchesSearch =
      payment.guest_name?.toLowerCase().includes(search) ||
      payment.payment_method?.toLowerCase().includes(search) ||
      payment.payment_status?.toLowerCase().includes(search) ||
      payment.status?.toLowerCase().includes(search);

    if (!matchesSearch) return false;

    const paymentStatus = (payment.payment_status || "").toLowerCase();
    let matchesStatus = true;

    if (filterStatus === "today") matchesStatus = payment.appointment_date === todayManila;
    else if (filterStatus === "pending") matchesStatus = PENDING_STATUSES.includes(paymentStatus) && !isClosedPayment(payment);
    else if (filterStatus === "rejected") matchesStatus = isRejectedPayment(payment);
    else if (filterStatus === "cancelled") matchesStatus = paymentStatus === "cancelled" && !isRejectedPayment(payment);
    else if (filterStatus) matchesStatus = paymentStatus === filterStatus && !isRejectedPayment(payment);

    const matchesMethod = !filterMethod || (payment.payment_method || "").trim().toLowerCase() === filterMethod.trim().toLowerCase();

    return matchesStatus && matchesMethod;
  });

  const totalPages = Math.max(1, Math.ceil(filteredPayments.length / PAGE_SIZE));
  const paginatedPayments = filteredPayments.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const pageNumbers = Array.from({ length: totalPages }, (_, i) => i + 1)
    .filter(n => n === 1 || n === totalPages || Math.abs(n - currentPage) <= 1)
    .reduce((acc, n, idx, arr) =>
    {
      if (idx > 0 && n - arr[idx - 1] > 1) acc.push("...");
      acc.push(n);
      return acc;
    }, []);

  const openPayments = filteredPayments.filter(p => !isClosedPayment(p));
  const totalCollected = filteredPayments.reduce((sum, p) => sum + Number(p.amount_paid || 0), 0);
  const totalOutstanding = openPayments.reduce((sum, p) => sum + Number(p.remaining_balance || 0), 0);
  const pendingCount = openPayments.filter(p => PENDING_STATUSES.includes((p.payment_status || "").toLowerCase())).length;
  const paidCount = filteredPayments.filter(p => p.payment_status?.toLowerCase() === "paid").length;
  const cancelledCount = filteredPayments.filter(p => p.payment_status?.toLowerCase() === "cancelled" && !isRejectedPayment(p)).length;

  const isCancelled = editForm.payment_status === "cancelled";
  const isPaid = editForm.payment_status === "paid";
  const isRejected = isRejectedPayment(editForm);
  const isEditable = !isCancelled && !isPaid && !isRejected;

  const receiptUrl = `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/receipts/${editForm.receipt_url}`;

  return (
    <div className="users-content">
      <div className="users-page-header">
        <h2>Payment</h2>
      </div>

      <div className="users-page-container">

        <div className="payment-toolbar">
          <div className="payment-search-wrap">
            <svg className="payment-search-icon" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input type="text" className="payment-search-input" placeholder="Search patient, payment method, or status..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
          </div>

          <select className="payment-clinic-filter" value={clinicFilter} onChange={(e) => setClinicFilter(e.target.value)}>
            <option value="All">All Clinics</option>
            <option value="Hagonoy">Hagonoy</option>
            <option value="Paombong">Paombong</option>
          </select>

          <select className="payment-filter-select" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
            <option value="">All Statuses</option>
            <option value="today">Today</option>
            <option value="paid">Paid</option>
            <option value="pending">Pending</option>
            <option value="downpayment_paid">Downpayment</option>
            <option value="pending_verification">For Verification</option>
            <option value="no_show">No Show</option>
            <option value="cancelled">Cancelled</option>
            <option value="rejected">Rejected</option>
          </select>

          <select className="payment-filter-select" value={filterMethod} onChange={(e) => setFilterMethod(e.target.value)}>
            <option value="">All Methods</option>
            <option value="gcash">GCash</option>
            <option value="cash">Cash</option>
            <option value="visa">Visa</option>
            <option value="mastercard">Mastercard</option>
            <option value="jcb">JCB</option>
            <option value="card">Card</option>
          </select>
        </div>

        <div className="payment-metrics">
          <div className="payment-metric-card">
            <div className="pmc-label">Total Collected</div>
            <div className="pmc-value">₱{totalCollected.toLocaleString()}</div>
            <div className="pmc-sub">{paidCount} paid records</div>
          </div>

          <div className="payment-metric-card">
            <div className="pmc-label">Outstanding</div>
            <div className="pmc-value">₱{totalOutstanding.toLocaleString()}</div>
            <div className="pmc-sub">Remaining balances</div>
          </div>

          <div className="payment-metric-card">
            <div className="pmc-label">Pending</div>
            <div className="pmc-value">{pendingCount}</div>
            <div className="pmc-sub">Awaiting full payment</div>
          </div>

          <div className="payment-metric-card">
            <div className="pmc-label">Total Records</div>
            <div className="pmc-value">{filteredPayments.length}</div>
            <div className="pmc-sub">Payment entries · {cancelledCount} cancelled</div>
          </div>
        </div>

        <div className="payment-table">
          <div className="payment-table-header">
            <span>Name</span>
            <span>Clinic</span>
            <span>Invoice</span>
            <span>Amount</span>
            <span>Balance</span>
            <span>Mode of Payment</span>
            <span>Status</span>
            <span></span>
          </div>

          {loadingPayments ? (
            <div className="users-empty"><Spinner size="lg" /></div>
          ) : paginatedPayments.length === 0 ? (
            <div className="users-empty">No payments found.</div>
          ) : (
            paginatedPayments.map((p) =>
            {
              const palette = getAvatarPalette(p.guest_name);
              const rejected = isRejectedPayment(p);

              return (
                <div key={p.id} className={`payment-table-row ${highlightedId === p.id ? "payment-row-highlight" : ""}`}>
                  <span className="payment-name-cell">
                    <span className="payment-avatar" style={{ background: palette.bg, color: palette.color }}>{getInitials(p.guest_name)}</span>
                    <span className="payment-name-text">{p.guest_name}</span>
                  </span>
                  <span>{p.branch_id || "—"}</span>
                  <span className="payment-invoice-text">{p.invoice_number || "-"}</span>
                  <span className="payment-amount-text">₱{Number(p.total_amount).toLocaleString()}</span>
                  <span className="payment-balance-text">₱{Number(p.remaining_balance).toLocaleString()}</span>
                  <span>{p.payment_method}</span>
                  <span className={`payment-status ${rejected ? "payment-status-cancelled" : `payment-status-${p.payment_status?.toLowerCase()}`}`}>
                    {rejected ? "Rejected" : formatStatus(p.payment_status)}
                  </span>
                  <span className="payment-row-actions">
                    <button className="payment-edit-btn" aria-label="Edit payment" onClick={(e) => { e.stopPropagation(); localStorage.removeItem("highlightPaymentId"); setHighlightedId(null); handleEdit(p); }}>
                      <i className="bi bi-pencil-square" aria-hidden="true"></i>
                    </button>
                  </span>
                </div>
              );
            })
          )}
        </div>

        <div className="payment-pagination">
          <span className="payment-pagination-info">
            {filteredPayments.length > 0 ? `Showing ${(currentPage - 1) * PAGE_SIZE + 1}–${Math.min(currentPage * PAGE_SIZE, filteredPayments.length)} of ${filteredPayments.length}` : "No payments"}
          </span>

          <div className="payment-pagination-controls">
            <button className="payment-page-btn" disabled={currentPage === 1 || loadingPayments} onClick={() => setCurrentPage(currentPage - 1)}>‹</button>

            {pageNumbers.map((item, idx) =>
              item === "..." ? (
                <span key={`ellipsis-${idx}`} className="payment-page-ellipsis">…</span>
              ) : (
                <button key={item} className={`payment-page-btn ${currentPage === item ? "pagination-active" : ""}`} disabled={loadingPayments} onClick={() => setCurrentPage(item)}>{item}</button>
              )
            )}

            <button className="payment-page-btn" disabled={currentPage >= totalPages || loadingPayments} onClick={() => setCurrentPage(currentPage + 1)}>›</button>
          </div>
        </div>
      </div>

      {editingPayment && (
        <div className="payment-modal-overlay" onClick={handleCancel}>
          <div className="payment-modal" onClick={(e) => e.stopPropagation()}>

            <div className="payment-modal-header">
              <h3>Payment Details</h3>
            </div>

            <div className="payment-modal-body">
              <div className="payment-details-card">

                <section className="payment-details-section">
                  <div className="payment-details-heading">
                    <div className="payment-details-heading-title">
                      <i className="bi bi-person-circle" aria-hidden="true"></i>
                      <h4>Patient Information</h4>
                    </div>
                  </div>

                  <div className="payment-details-content">
                    <div className="payment-details-patient">
                      <div className="payment-details-avatar">{getInitials(editForm.guest_name)}</div>
                      <div>
                        <h5>{editForm.guest_name || "—"}</h5>
                        <span>Patient</span>
                      </div>
                    </div>

                    <div className="payment-details-info-grid">
                      <div>
                        <label>Clinic Branch</label>
                        <p>{editForm.branch_id || "—"}</p>
                      </div>
                      <div>
                        <label>Appointment Date</label>
                        <p>{editForm.appointment_date || "—"}</p>
                      </div>
                      <div>
                        <label>Invoice Number</label>
                        <p>{editForm.invoice_number || "—"}</p>
                      </div>
                    </div>
                  </div>
                </section>

                <section className="payment-details-section">
                  <div className="payment-details-heading">
                    <div className="payment-details-heading-title">
                      <i className="bi bi-clipboard2-pulse" aria-hidden="true"></i>
                      <h4>Services Availed</h4>
                    </div>

                    {isEditable && (
                      <button type="button" className="pd-add-service-trigger" onClick={() => setShowAddService(true)}>
                        <i className="bi bi-plus-circle"></i>
                        Add Service
                      </button>
                    )}
                  </div>

                  <div className="payment-details-content">
                    <div className="payment-details-service-table">
                      <div className="payment-details-service-header">
                        <span>Service Name</span>
                        <span>Price</span>
                        <span>Action</span>
                      </div>

                      {loadingServices ? (
                        <div className="payment-details-empty"><Spinner /></div>
                      ) : services.length > 0 ? (
                        services.map((service) => (
                          <div className="payment-details-service-row" key={service.id}>
                            <span className="payment-details-service-name">
                              {service.service_name}
                              {service.service_status === "not_performed" && <span className="payment-details-not-performed-label">Not Performed</span>}
                            </span>

                            <strong>₱{Number(service.price).toLocaleString()}</strong>

                            <div className="payment-details-service-action">
                              {isEditable ? (
                                service.service_status === "not_performed" ? (
                                  <button type="button" className="payment-btn-performed" onClick={() => handlePerformed(service)}>Undo</button>
                                ) : (
                                  <button type="button" className="payment-btn-not-performed" onClick={() => handleNotPerformed(service)}>Not Performed</button>
                                )
                              ) : (
                                <span className="payment-details-no-action">—</span>
                              )}
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="payment-details-empty">No services found.</div>
                      )}
                    </div>
                  </div>
                </section>

                <section className="payment-details-section">
                  <div className="payment-details-heading">
                    <div className="payment-details-heading-title">
                      <i className="bi bi-credit-card" aria-hidden="true"></i>
                      <h4>Payment Summary</h4>
                    </div>
                  </div>

                  <div className="payment-details-content">
                    <div className="payment-details-summary-grid">
                      <div className="payment-details-summary-field">
                        <label>Total Amount</label>
                        <p>₱{Number(editForm.total_amount || 0).toLocaleString()}</p>
                      </div>

                      <div className="payment-details-summary-field">
                        <label>Amount Paid</label>
                        <p>₱{Number(editForm.amount_paid || 0).toLocaleString()}</p>
                      </div>

                      <div className="payment-details-summary-field">
                        <label>Remaining Balance</label>
                        <p className="payment-details-balance">₱{Number(editForm.remaining_balance || 0).toLocaleString()}</p>
                      </div>

                      <div className="payment-details-summary-field">
                        <label>Payment Status</label>
                        <p className={`payment-status-display ${editForm.payment_status?.toLowerCase()}`}>{formatStatus(editForm.payment_status)}</p>
                      </div>

                      <div className="payment-details-summary-field payment-details-span-2">
                        <label>Mode of Payment</label>
                        {isRejected ? (
                          <p className="payment-details-readonly-method">{editForm.payment_method || "—"}</p>
                        ) : (
                          <select className="payment-modal-input" value={editForm.payment_method || ""} onChange={(e) => setEditForm({ ...editForm, payment_method: e.target.value })}>
                            <option value="Cash">Cash</option>
                            <option value="GCash">GCash</option>
                            <option value="Card">Card</option>
                          </select>
                        )}
                      </div>
                    </div>
                  </div>
                </section>

              </div>
            </div>

            <div className="payment-modal-footer">

              {isCancelled ? (
                <button type="button" className="payment-details-action payment-details-action-green" onClick={handleReinstate}>
                  <i className="bi bi-arrow-counterclockwise" aria-hidden="true"></i>
                  Reinstate Appointment
                </button>
              ) : (
                isEditable && (
                  <button type="button" className="payment-details-action payment-details-action-red" onClick={handleCancelPayment}>
                    <i className="bi bi-x-circle" aria-hidden="true"></i>
                    Cancel / No Show
                  </button>
                )
              )}

              {!isCancelled && !isRejected && (
                isPaid ? (
                  <button type="button" className="payment-details-action payment-details-action-amber" onClick={handleUndoPaid}>
                    <i className="bi bi-arrow-counterclockwise" aria-hidden="true"></i>
                    Undo Fully Paid
                  </button>
                ) : (
                  <button type="button" className="payment-details-action payment-details-action-green" onClick={handleMarkPaid}>
                    <i className="bi bi-check-circle" aria-hidden="true"></i>
                    Mark Fully Paid
                  </button>
                )
              )}

              <button type="button" className="payment-details-action payment-details-action-purple" onClick={handleGenerateInvoice}>
                <i className="bi bi-file-earmark-arrow-down" aria-hidden="true"></i>
                Download Invoice PDF
              </button>

              {isPaid && (
                <button type="button" className="payment-details-action payment-details-action-purple" onClick={handleGenerateOfficialReceipt}>
                  <i className="bi bi-receipt" aria-hidden="true"></i>
                  Download Official Receipt
                </button>
              )}

              <button type="button" className="payment-details-action payment-details-action-pink" onClick={() => setShowReceipt(true)}>
                <i className="bi bi-receipt-cutoff" aria-hidden="true"></i>
                View Downpayment Receipt
              </button>

              <button type="button" className="payment-details-action payment-details-action-close" onClick={handleCancel}>
                <i className="bi bi-x-lg" aria-hidden="true"></i>
                Close
              </button>

            </div>

            {showAddService && (
              <div className="pd-service-overlay" onClick={() => setShowAddService(false)}>
                <div className="pd-service-picker" onClick={(e) => e.stopPropagation()}>
                  <div className="pd-service-picker-header">
                    <div>
                      <h4>Select a Service</h4>
                      <p>Choose a service to add to this payment.</p>
                    </div>

                    <button type="button" className="pd-service-picker-close" onClick={() => setShowAddService(false)}>
                      <i className="bi bi-x-lg"></i>
                    </button>
                  </div>

                  <div className="pd-service-picker-list">
                    {allServices.length > 0 ? (
                      allServices.map((service) => (
                        <div className="pd-service-picker-item" key={service.id}>
                          <div className="pd-service-picker-info">
                            <span className="pd-service-picker-name">{service.name}</span>
                            <span className="pd-service-picker-price">₱{Number(service.price || 0).toLocaleString()}</span>
                          </div>

                          <button type="button" className="pd-service-picker-add" disabled={addingServiceId !== null} onClick={() => handleAddService(service)}>
                            <i className="bi bi-plus-lg"></i>
                            {addingServiceId === service.id ? "Adding..." : "Add"}
                          </button>
                        </div>
                      ))
                    ) : (
                      <p className="pd-service-picker-empty">No available services found.</p>
                    )}
                  </div>
                </div>
              </div>
            )}

          </div>
        </div>
      )}

      {showReceipt && (
        <div className="payment-modal-overlay" onClick={() => setShowReceipt(false)}>
          <div className="payment-modal payment-receipt-modal" onClick={(e) => e.stopPropagation()}>
            <div className="payment-modal-header">
              <h3>Receipt Preview</h3>
            </div>

            <div className="payment-receipt-body">
              <img src={receiptUrl} alt="Receipt" className="payment-receipt-img" onClick={() => window.open(receiptUrl, "_blank")} />
            </div>

            <div className="payment-modal-footer">
              <a href={receiptUrl} download target="_blank" rel="noopener noreferrer" className="payment-btn-save">Download Receipt</a>
              <button className="payment-btn-cancel-edit" onClick={() => setShowReceipt(false)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Payment;