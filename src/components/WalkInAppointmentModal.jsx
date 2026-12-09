import { useEffect, useState } from "react";
import { createAppointmentApi, getAppointmentsApi } from "../api/appointments";
import { getDentistsApi, getDentistScheduleApi, getUsersApi } from "../api/users";
import { getServicesApi } from "../api/services";
import "bootstrap-icons/font/bootstrap-icons.css";
import "../styles/WalkInAppointmentModal.css";

const BLOCKING_STATUSES = ["scheduled", "pending_verification", "pending_payment"];

const EMPTY_FORM =
{
  guest_name: "",
  guest_contact: "",
  guest_email: "",
  dentist_id: "",
  branch_id: "Hagonoy",
  appointment_date: "",
  appointment_time: "",
  payment_method: "Cash",
  reason_for_visit: "",
  notes: ""
};

function convertMinutesToTime(minutes)
{
  let hours = Math.floor(minutes / 60);

  const mins = minutes % 60;

  const period = hours >= 12 ? "PM" : "AM";

  if (hours > 12)
  {
    hours -= 12;
  }

  if (hours === 0)
  {
    hours = 12;
  }

  return `${hours}:${String(mins).padStart(2, "0")} ${period}`;
}

function convertToMinutes(timeString)
{
  if (!timeString)
  {
    return 0;
  }

  const [time, period] = timeString.split(" ");

  let [hours, minutes] = time.split(":").map(Number);

  if (period === "PM" && hours !== 12)
  {
    hours += 12;
  }

  if (period === "AM" && hours === 12)
  {
    hours = 0;
  }

  return hours * 60 + minutes;
}

function convert12To24(time)
{
  if (!time)
  {
    return "";
  }

  const total = convertToMinutes(time);

  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}:00`;
}

function convert24ToMinutes(time)
{
  if (!time)
  {
    return 0;
  }

  const [hours, minutes] = time.split(":").map(Number);

  return hours * 60 + minutes;
}

function calculateEndTime(startTime, durationMinutes)
{
  if (!startTime)
  {
    return "";
  }

  return convertMinutesToTime(convertToMinutes(startTime) + durationMinutes);
}

function generateTimeSlots()
{
  const slots = [];

  for (let minutes = 10 * 60; minutes < 17 * 60; minutes += 30)
  {
    slots.push(convertMinutesToTime(minutes));
  }

  return slots;
}

function todayString()
{
  const now = new Date();

  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function getWeekdayName(dateString)
{
  const [year, month, day] = dateString.split("-").map(Number);

  return new Date(year, month - 1, day).toLocaleDateString("en-US", { weekday: "long" });
}

function formatDisplayDate(dateString)
{
  if (!dateString)
  {
    return "-";
  }

  const [year, month, day] = dateString.split("-").map(Number);

  return new Date(year, month - 1, day).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" });
}

function getPatientName(patient)
{
  return [patient?.first_name, patient?.last_name].filter(Boolean).join(" ") || "Unnamed patient";
}

const times = generateTimeSlots();

function WalkInAppointmentModal({ open, onClose, onAddNewPatient })
{
  const [dentists, setDentists] = useState([]);
  const [services, setServices] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [dentistSchedule, setDentistSchedule] = useState(null);
  const [selectedServices, setSelectedServices] = useState([]);
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const [patientQuery, setPatientQuery] = useState("");
  const [patientResults, setPatientResults] = useState([]);
  const [searchingPatients, setSearchingPatients] = useState(false);
  const [showPatientResults, setShowPatientResults] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState(null);

  useEffect(() =>
  {
    if (!open)
    {
      return;
    }

    loadData();

  }, [open]);

  useEffect(() =>
  {
    if (!open)
    {
      return;
    }

    function handleKey(e)
    {
      if (e.key === "Escape")
      {
        handleClose();
      }
    }

    document.addEventListener("keydown", handleKey);

    return () =>
    {
      document.removeEventListener("keydown", handleKey);
    };

  }, [open]);

  useEffect(() =>
  {
    let cancelled = false;

    async function loadSchedule()
    {
      if (!form.dentist_id)
      {
        setDentistSchedule(null);

        return;
      }

      try
      {
        const schedule = await getDentistScheduleApi(form.dentist_id);

        if (!cancelled)
        {
          setDentistSchedule(schedule);
        }
      }
      catch (err)
      {
        console.error(err);

        if (!cancelled)
        {
          setDentistSchedule(null);
        }
      }
    }

    loadSchedule();

    return () =>
    {
      cancelled = true;
    };

  }, [form.dentist_id]);

  useEffect(() =>
  {
    const query = patientQuery.trim();

    if (selectedPatient || query.length < 2)
    {
      setPatientResults([]);

      setSearchingPatients(false);

      return;
    }

    let cancelled = false;

    setSearchingPatients(true);

    const timer = setTimeout(async () =>
    {
      try
      {
        const response = await getUsersApi({ role: "patient", name: query, archived: false, page: 1 });

        if (!cancelled)
        {
          setPatientResults((response.users || []).slice(0, 8));
        }
      }
      catch (err)
      {
        console.error(err);

        if (!cancelled)
        {
          setPatientResults([]);
        }
      }
      finally
      {
        if (!cancelled)
        {
          setSearchingPatients(false);
        }
      }
    }, 300);

    return () =>
    {
      cancelled = true;

      clearTimeout(timer);
    };

  }, [patientQuery, selectedPatient]);

  async function loadData()
  {
    try
    {
      const [dentistsResponse, servicesResponse, appointmentsResponse] = await Promise.all([
        getDentistsApi(),
        getServicesApi(),
        getAppointmentsApi()
      ]);

      setDentists(dentistsResponse.dentists || []);

      setServices(servicesResponse.services || []);

      setAppointments(appointmentsResponse.appointments || []);
    }
    catch (err)
    {
      console.error(err);

      setError("Failed to load dentists and services. Please try again.");
    }
  }

  function updateForm(changes)
  {
    setForm((prev) => ({ ...prev, ...changes }));

    setError("");
  }

  function resetAll()
  {
    setForm({ ...EMPTY_FORM });

    setSelectedServices([]);

    setSelectedPatient(null);

    setPatientQuery("");

    setPatientResults([]);

    setShowPatientResults(false);

    setError("");
  }

  function handleClose()
  {
    resetAll();

    onClose();
  }

  function handleAddNewPatient()
  {
    handleClose();

    onAddNewPatient?.();
  }

  function selectPatient(patient)
  {
    setSelectedPatient(patient);

    setPatientQuery(getPatientName(patient));

    setShowPatientResults(false);

    updateForm({ guest_name: getPatientName(patient), guest_contact: patient.contact_number || "", guest_email: patient.email || "" });
  }

  function clearPatient()
  {
    setSelectedPatient(null);

    setPatientQuery("");

    updateForm({ guest_name: "", guest_contact: "", guest_email: "" });
  }

  function toggleService(service)
  {
    setSelectedServices((prev) => prev.some((s) => s.id === service.id) ? prev.filter((s) => s.id !== service.id) : [...prev, service]);

    updateForm({ appointment_time: "" });
  }

  const totalAmount = selectedServices.reduce((sum, service) => sum + Number(service.price || 0), 0);

  const totalDuration = selectedServices.reduce((sum, service) => sum + Number(service.duration_minutes || 0), 0);

  const appointmentEndTime = calculateEndTime(form.appointment_time, totalDuration);

  const canPickTime = Boolean(form.appointment_date && form.dentist_id && selectedServices.length > 0);

  function isSlotUnavailable(time)
  {
    if (!canPickTime)
    {
      return false;
    }

    const candidateStart = convertToMinutes(time);

    const candidateEnd = candidateStart + totalDuration;

    const today = todayString();

    const now = new Date();

    if (form.appointment_date < today)
    {
      return true;
    }

    if (form.appointment_date === today && candidateStart <= now.getHours() * 60 + now.getMinutes())
    {
      return true;
    }

    const weekday = getWeekdayName(form.appointment_date);

    const workingDay = dentistSchedule?.hours?.find((h) => h.day_name === weekday);

    if (!workingDay || workingDay.is_off)
    {
      return true;
    }

    if (candidateStart < convert24ToMinutes(workingDay.start_time) || candidateEnd > convert24ToMinutes(workingDay.end_time))
    {
      return true;
    }

    const lunch = dentistSchedule?.lunch;

    if (lunch)
    {
      const lunchStart = convert24ToMinutes(lunch.lunch_start);

      const lunchEnd = convert24ToMinutes(lunch.lunch_end);

      const appliesTo = lunch.applies_to;

      const isWeekend = weekday === "Saturday" || weekday === "Sunday";

      const customDays = appliesTo?.startsWith?.("custom:") ? appliesTo.slice("custom:".length).split(",").map((day) => day.trim()) : [];

      const shouldCheckLunch =
        appliesTo === "All Days" ||
        appliesTo === "all_days" ||
        ((appliesTo === "Weekdays Only" || appliesTo === "weekdays") && !isWeekend) ||
        customDays.includes(weekday);

      if (shouldCheckLunch && candidateStart < lunchEnd && candidateEnd > lunchStart)
      {
        return true;
      }
    }

    const onLeave = dentistSchedule?.leaves?.some((leave) => form.appointment_date >= leave.leave_from && form.appointment_date <= leave.leave_to);

    if (onLeave)
    {
      return true;
    }

    return appointments.some((appointment) =>
    {
      if (appointment.appointment_date !== form.appointment_date)
      {
        return false;
      }

      if (appointment.branch_id?.toLowerCase() !== form.branch_id?.toLowerCase())
      {
        return false;
      }

      if (appointment.dentist_id !== form.dentist_id)
      {
        return false;
      }

      if (!BLOCKING_STATUSES.includes(appointment.status))
      {
        return false;
      }

      const existingStart = convert24ToMinutes(appointment.appointment_time);

      const existingEnd = convert24ToMinutes(appointment.appointment_end_time);

      return candidateStart < existingEnd && candidateEnd > existingStart;
    });
  }

  const unavailableTimes = times.filter(isSlotUnavailable);

  const availableCount = times.length - unavailableTimes.length;

  function validate()
  {
    if (selectedServices.length === 0)
    {
      return "Please select at least one service.";
    }

    if (!form.guest_name.trim())
    {
      return "Please select a patient or enter the patient's full name.";
    }

    if (!form.guest_contact.trim())
    {
      return "Contact number is required.";
    }

    if (!form.dentist_id)
    {
      return "Please select a dentist.";
    }

    if (!form.appointment_date)
    {
      return "Please select a date.";
    }

    if (!form.appointment_time)
    {
      return "Please select a time.";
    }

    if (unavailableTimes.includes(form.appointment_time))
    {
      return "That time is no longer available. Please pick another one.";
    }

    return "";
  }

  async function handleSubmit()
  {
    const validationError = validate();

    if (validationError)
    {
      setError(validationError);

      return;
    }

    setSaving(true);

    try
    {
      const payload =
      {
        patient_id: selectedPatient?.id || null,
        guest_name: form.guest_name.trim(),
        guest_contact: form.guest_contact.trim(),
        guest_email: form.guest_email.trim(),
        dentist_id: form.dentist_id,
        branch_id: form.branch_id,
        appointment_date: form.appointment_date,
        appointment_time: convert12To24(form.appointment_time),
        appointment_end_time: convert12To24(appointmentEndTime),
        selected_services: selectedServices,
        payment_method: form.payment_method,
        reason_for_visit: form.reason_for_visit,
        notes: form.notes,
        total_amount: totalAmount,
        downpayment_amount: 0,
        receipt_url: null,
        cancellation_deadline: null,
        payment_status: "pending",
        status: "scheduled"
      };

      await createAppointmentApi(payload);

      window.dispatchEvent(new Event("appointment-created"));

      alert("Appointment created successfully.");

      handleClose();
    }
    catch (err)
    {
      console.error(err);

      setError(err.response?.data?.message || err.message || "Failed to create appointment.");
    }
    finally
    {
      setSaving(false);
    }
  }

  if (!open)
  {
    return null;
  }

  const filteredDentists = dentists.filter((dentist) => dentist.branch_key === form.branch_id);

  const selectedDentist = filteredDentists.find((d) => d.id === form.dentist_id);

  const patientLocked = Boolean(selectedPatient);

  const showNoResults = showPatientResults && !searchingPatients && patientQuery.trim().length >= 2 && patientResults.length === 0 && !selectedPatient;

  return (
    <div className="walkin-overlay" onClick={(e) => { if (e.target === e.currentTarget) handleClose(); }}>
      <div className="walkin-modal" role="dialog" aria-modal="true" aria-labelledby="walkin-title">
        <div className="walkin-header">
          <h2 id="walkin-title">Make Appointment</h2>
          <button type="button" className="walkin-close-btn" onClick={handleClose} aria-label="Close modal"><i className="bi bi-x-lg"></i></button>
        </div>

        <div className="walkin-body">
          <div className="walkin-card">
          <section className="walkin-section">
            <div className="walkin-section-heading pink">
              <i className="bi bi-person-circle"></i>
              <h3>Patient</h3>
            </div>

            <div className="walkin-section-content">
              <div className="walkin-patient-search">
                <div className={`walkin-search-box ${patientLocked ? "locked" : ""}`}>
                  <i className="bi bi-search"></i>
                  <input placeholder="Search existing patient by name..." value={patientQuery} readOnly={patientLocked} onChange={(e) => { setPatientQuery(e.target.value); setShowPatientResults(true); }} onFocus={() => setShowPatientResults(true)} onBlur={() => setTimeout(() => setShowPatientResults(false), 150)} />
                  {searchingPatients && <span className="walkin-search-spinner"></span>}
                  {patientLocked && <button type="button" className="walkin-unlink-btn" onClick={clearPatient}><i className="bi bi-x-circle"></i>Change</button>}
                </div>

                {showPatientResults && patientResults.length > 0 && !patientLocked && (
                  <div className="walkin-search-results">
                    {patientResults.map((patient) => (
                      <button type="button" key={patient.id} className="walkin-search-result" onMouseDown={(e) => e.preventDefault()} onClick={() => selectPatient(patient)}>
                        <span className="walkin-result-avatar">{getPatientName(patient).charAt(0).toUpperCase()}</span>
                        <span className="walkin-result-info">
                          <strong>{getPatientName(patient)}</strong>
                          <small>{[patient.contact_number, patient.email].filter(Boolean).join(" · ") || "No contact details"}</small>
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {showNoResults && (
                  <div className="walkin-search-results">
                    <div className="walkin-search-empty">No patients found. Fill in the details below for a walk-in guest.</div>
                  </div>
                )}
              </div>

              <div className="walkin-patient-meta">
                {patientLocked
                  ? <span className="walkin-patient-badge linked"><i className="bi bi-link-45deg"></i>Linked to patient record</span>
                  : <span className="walkin-patient-badge"><i className="bi bi-person-walking"></i>Walk-in guest (not linked to a record)</span>}

                {onAddNewPatient && !patientLocked && <button type="button" className="walkin-link-btn" onClick={handleAddNewPatient}><i className="bi bi-person-plus"></i>Add new patient</button>}
              </div>

              <div className="walkin-grid walkin-grid-3">
                <div className="walkin-field">
                  <label>Full Name <span className="req">*</span></label>
                  <input placeholder="Full name" value={form.guest_name} readOnly={patientLocked} onChange={(e) => updateForm({ guest_name: e.target.value })} />
                </div>
                <div className="walkin-field">
                  <label>Contact Number <span className="req">*</span></label>
                  <input type="tel" placeholder="09XX XXX XXXX" value={form.guest_contact} readOnly={patientLocked} onChange={(e) => updateForm({ guest_contact: e.target.value })} />
                </div>
                <div className="walkin-field">
                  <label>Email</label>
                  <input type="email" placeholder="name@email.com" value={form.guest_email} readOnly={patientLocked} onChange={(e) => updateForm({ guest_email: e.target.value })} />
                </div>
              </div>
            </div>
          </section>

          <section className="walkin-section">
            <div className="walkin-section-heading pink">
              <i className="bi bi-clipboard2-pulse"></i>
              <h3>Services</h3>
            </div>

            <div className="walkin-section-content">
              <div className="walkin-services">
                {services.length === 0 && <span className="walkin-muted">No services available.</span>}
                {services.map((service) => (
                  <label key={service.id} className="service-chip"><input type="checkbox" checked={selectedServices.some((s) => s.id === service.id)} onChange={() => toggleService(service)} />{service.name}</label>
                ))}
              </div>
            </div>
          </section>

          <section className="walkin-section">
            <div className="walkin-section-heading pink">
              <i className="bi bi-calendar2-week"></i>
              <h3>Schedule</h3>
            </div>

            <div className="walkin-section-content">
              <div className="walkin-grid">
                <div className="walkin-field">
                  <label>Branch</label>
                  <select value={form.branch_id} onChange={(e) => updateForm({ branch_id: e.target.value, dentist_id: "", appointment_time: "" })}>
                    <option value="Hagonoy">Hagonoy</option>
                    <option value="Paombong">Paombong</option>
                  </select>
                </div>
                <div className="walkin-field">
                  <label>Dentist <span className="req">*</span></label>
                  <select value={form.dentist_id} onChange={(e) => updateForm({ dentist_id: e.target.value, appointment_time: "" })}>
                    <option value="">Select dentist</option>
                    {filteredDentists.map((dentist) => <option key={dentist.id} value={dentist.id}>{`${dentist.first_name || ""} ${dentist.last_name || ""}`.trim()}</option>)}
                  </select>
                </div>
                <div className="walkin-field">
                  <label>Date <span className="req">*</span></label>
                  <input type="date" min={todayString()} value={form.appointment_date} onChange={(e) => updateForm({ appointment_date: e.target.value, appointment_time: "" })} />
                </div>
                <div className="walkin-field">
                  <label>Time <span className="req">*</span></label>
                  <select value={form.appointment_time} disabled={!canPickTime} onChange={(e) => updateForm({ appointment_time: e.target.value })}>
                    <option value="">{canPickTime ? `Select time (${availableCount} available)` : "Pick services, dentist and date first"}</option>
                    {times.map((time) =>
                    {
                      const taken = unavailableTimes.includes(time);

                      return <option key={time} value={time} disabled={taken}>{time}{taken ? " (Unavailable)" : ""}</option>;
                    })}
                  </select>
                </div>
                <div className="walkin-field">
                  <label>Payment Method</label>
                  <select value={form.payment_method} onChange={(e) => updateForm({ payment_method: e.target.value })}>
                    <option>Cash</option>
                    <option>Visa</option>
                    <option>Mastercard</option>
                    <option>JCB</option>
                  </select>
                </div>
              </div>
            </div>
          </section>

          <section className="walkin-section">
            <div className="walkin-section-heading purple">
              <i className="bi bi-journal-text"></i>
              <h3>Additional Details</h3>
            </div>

            <div className="walkin-section-content">
              <div className="walkin-grid">
                <div className="walkin-field">
                  <label>Reason for Visit</label>
                  <textarea placeholder="e.g. Toothache on lower left" value={form.reason_for_visit} onChange={(e) => updateForm({ reason_for_visit: e.target.value })} />
                </div>
                <div className="walkin-field">
                  <label>Notes</label>
                  <textarea placeholder="Internal notes" value={form.notes} onChange={(e) => updateForm({ notes: e.target.value })} />
                </div>
              </div>
            </div>
          </section>

          <div className="walkin-summary">
            <h3><i className="bi bi-receipt"></i>Appointment Summary</h3>

            <div className="summary-row"><span>Patient</span><strong>{form.guest_name || "-"}</strong></div>
            <div className="summary-row"><span>Branch</span><strong>{form.branch_id || "-"}</strong></div>
            <div className="summary-row"><span>Dentist</span><strong>{selectedDentist ? `${selectedDentist.first_name} ${selectedDentist.last_name}` : "-"}</strong></div>
            <div className="summary-row"><span>Services</span><strong>{selectedServices.length > 0 ? selectedServices.map((s) => s.name).join(", ") : "-"}</strong></div>
            <div className="summary-row"><span>Date</span><strong>{formatDisplayDate(form.appointment_date)}</strong></div>
            <div className="summary-row"><span>Time</span><strong>{form.appointment_time ? `${form.appointment_time} – ${appointmentEndTime}` : "-"}</strong></div>
            <div className="summary-row"><span>Total Duration</span><strong>{totalDuration} mins</strong></div>
            <div className="summary-row"><span>Payment</span><strong>{form.payment_method}</strong></div>
            <div className="summary-row total"><span>Total Amount</span><strong>₱{totalAmount.toLocaleString()}</strong></div>
          </div>
          </div>
        </div>

        {error && <div className="walkin-error"><i className="bi bi-exclamation-triangle"></i>{error}</div>}

        <div className="walkin-actions">
          <button type="button" className="cancel-btn" onClick={handleClose}><i className="bi bi-x-circle"></i>Cancel</button>
          <button type="button" className="create-btn" onClick={handleSubmit} disabled={saving}><i className="bi bi-calendar2-check"></i>{saving ? "Creating..." : "Create Appointment"}</button>
        </div>
      </div>
    </div>
  );
}

export default WalkInAppointmentModal;