import { useEffect, useState } from "react";
import "../styles/users.css";
import Spinner from "../components/Spinner";
import 
{
  getUsersApi,
  archiveUserApi,
  restoreUserApi,
  updateUserApi
} 
from "../api/users";

const PAGE_SIZE = 10;

const MEDICAL_CONDITIONS = [
  "kidney problems", "testing", "learning disability", "tuberculosis",
  "bleeding disorder", "brain injury", "tumors", "neurological disorder",
  "ear infection", "skin disorder", "glandular problems", "heart trouble",
  "diabetes", "mental disorder", "asthma", "rheumatic fever",
  "liver problems", "hyperactivity", "seizures", "mental retardation",
];

const DENTAL_HABITS = [
  "night time bottle feeding", "thumb sucking", "tongue thrusting",
  "teeth grinding", "nail biting", "mouth breathing",
];

const EMPTY_GUARDIAN = {
  guardian_name: "", guardian_occupation: "", guardian_contact: "",
  father_name: "", father_occupation: "", father_contact: "",
  mother_name: "", mother_occupation: "", mother_contact: "",
  physician_name: "", physician_specialty: "", physician_office_number: "", physician_office_address: "",
};

const EMPTY_MEDICAL = {
  last_dental_visit: "", reason_for_visit: "", diet: "", dental_habits: [],
  good_health: "", under_medical_treatment: "", medical_treatment_condition: "",
  serious_illness: "", serious_illness_details: "", hospitalized: "", hospitalized_details: "",
  taking_medication: "", medication_details: "", use_tobacco: "", use_alcohol_drugs: "",
  allergy_types: [], allergy_others: "", bleeding_time: "",
  is_pregnant: "", is_nursing: "", taking_birth_control: "",
  conditions: [], previous_hospitalizations: "", prescribed_medications: "",
  allergies: "", family_medical_problems: "", other_concerns: "", medical_alert: "",
};

function calculateAge(birthdate)
{
  if (!birthdate) return "";
  const today = new Date();
  const birth = new Date(birthdate);
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
  return age;
}

function yesNo(answer, detail)
{
  const label = answer === "yes" ? "Yes" : answer === "no" ? "No" : "";
  if (!label) return "";
  return detail && answer === "yes" ? `${label} — ${detail}` : label;
}

function InfoField({ label, value, wide })
{
  return <div className="modal-field" style={wide ? { flex: 2 } : undefined}><label>{label}</label><div className="modal-field-static">{value || "—"}</div></div>;
}

function TagGroup({ items })
{
  return <div className="modal-tag-group">{items.length > 0 ? items.map((t) => <span className="modal-tag" key={t}>{t}</span>) : <span className="modal-field-static">None reported</span>}</div>;
}

function getInitials(name)
{
  const parts = name.split(",").map((s) => s.trim());
  const last = parts[0]?.[0] ?? "";
  const first = parts[1]?.[0] ?? "";
  return (first + last).toUpperCase();
}

const AVATAR_COLORS = ["av-pink", "av-blue", "av-teal", "av-amber", "av-purple"];

function getRoleBadgeClass(role)
{
  const map = 
  {
    Patient: "role-patient",
    Staff: "role-staff",
    Dentist: "role-dentist",
    Admin: "role-admin",
  };
  return map[role] ?? "role-default";
}

function Userlist()
{
  const [users, setUsers] = useState([]);
  const [totalUsers, setTotalUsers] = useState(0);
  const [page, setPage] = useState(1);
  const [showArchived, setShowArchived] = useState(false);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [savingEdit, setSavingEdit] = useState(false);

  const [filters, setFilters] = useState({ name: "", year: "", type: "" });
  const [appliedFilters, setAppliedFilters] = useState({ name: "", year: "", type: "" });

  const [editingUser, setEditingUser] = useState(null);
  const [confirmAction, setConfirmAction] = useState(null);
  const [confirmPassword, setConfirmPassword] = useState("");
  const [confirmError, setConfirmError] = useState("");
  const [confirmLoading, setConfirmLoading] = useState(false);
  const [editForm, setEditForm] = useState({
    first_name: "", middle_name: "", last_name: "",
    address: "", contact_number: "", birthdate: "",
    sex: "", email: "", blood_type: "", civil_status: "",
    occupation: "", username: "", suffix: "", nationality: "", hmo: "", referred_by: "",
    emergency_name: "", emergency_number: "", emergency_relationship: "",
    blood_pressure: "", weight: "", height: "",
    position: "", employee_id: "", date_hired: "", employment_status: "",
    prc_license_number: "", specialization: "",
  });
  const [guardian, setGuardian] = useState({ ...EMPTY_GUARDIAN });
  const [medical, setMedical] = useState({ ...EMPTY_MEDICAL });

  useEffect(() =>
  {
    fetchUsers();
  }, [appliedFilters, showArchived]);

  async function fetchUsers()
  {
    setLoadingUsers(true);
    try
    {
      const result = await getUsersApi({
        all: true,
        archived: showArchived,
        name: appliedFilters.name,
        role: appliedFilters.type,
        year: appliedFilters.year,
      });

      const formattedUsers = result.users.map((u) => ({
        id: u.id,
        first_name: u.first_name,
        middle_name: u.middle_name,
        last_name: u.last_name,
        name: `${u.last_name}, ${u.first_name}${u.middle_name ? " " + u.middle_name : ""}`,
        address: u.address,
        mobile: u.contact_number,
        role: u.role,
        birthdate: u.birthdate,
        sex: u.sex,
        email: u.email,
        blood_type: u.blood_type,
        civil_status: u.civil_status,
        occupation: u.occupation,
        suffix: u.suffix,
        nationality: u.nationality,
        hmo: u.hmo,
        referred_by: u.referred_by,
        emergency_name: u.emergency_name,
        emergency_number: u.emergency_number,
        emergency_relationship: u.emergency_relationship,
        blood_pressure: u.blood_pressure,
        weight: u.weight,
        height: u.height,
        username: u.username,
        created: new Date(u.created_at).toLocaleDateString("en-US", {
          month: "short", day: "numeric", year: "numeric",
        }),
        lastOnline: "Online",
      }));

      setUsers(formattedUsers);
      setTotalUsers(formattedUsers.length);
    }
    catch (error)
    {
      console.error("Fetch users error:", error);
      alert(error.message);
    }
    finally
    {
      setLoadingUsers(false);
    }
  }

  function requestArchive(id)
  {
    setConfirmAction({ type: "archive", id });
    setConfirmPassword("");
    setConfirmError("");
  }

  function requestRestore(id)
  {
    setConfirmAction({ type: "restore", id });
    setConfirmPassword("");
    setConfirmError("");
  }

  async function submitConfirmAction()
  {
    if (!confirmPassword)
    {
      setConfirmError("Password is required.");
      return;
    }

    setConfirmLoading(true);
    setConfirmError("");

    try
    {
      if (confirmAction.type === "archive")
      {
        await archiveUserApi(confirmAction.id);
      }
      else
      {
        await restoreUserApi(confirmAction.id);
      }

      setConfirmAction(null);
      setConfirmPassword("");
      setEditingUser(null);
      fetchUsers();
    }
    catch (error)
    {
      console.error(error);
      setConfirmError(error.message || "Something went wrong. Please try again.");
    }
    finally
    {
      setConfirmLoading(false);
    }
  }

  function cancelConfirmAction()
  {
    if (confirmLoading) return;
    setConfirmAction(null);
    setConfirmPassword("");
    setConfirmError("");
  }

  function editUser(user)
  {
    setEditingUser(user);
    setEditForm({
      first_name: user.first_name || "",
      middle_name: user.middle_name || "",
      last_name: user.last_name || "",
      address: user.address || "",
      contact_number: user.mobile || "",
      birthdate: user.birthdate || "",
      sex: user.sex || "",
      email: user.email || "",
      blood_type: user.blood_type || "",
      civil_status: user.civil_status || "",
      occupation: user.occupation || "",
      suffix: user.suffix || "",
      nationality: user.nationality || "",
      hmo: user.hmo || "",
      referred_by: user.referred_by || "",
      emergency_name: user.emergency_name || "",
      emergency_number: user.emergency_number || "",
      emergency_relationship: user.emergency_relationship || "",
      blood_pressure: user.blood_pressure || "",
      weight: user.weight || "",
      height: user.height || "",
      username: user.username || "",
      position: user.position || "",
      employee_id: user.employee_id || "",
      date_hired: user.date_hired || "",
      employment_status: user.employment_status || "",
      prc_license_number: user.prc_license_number || "",
      specialization: user.specialization || "",
    });
    setGuardian({ ...EMPTY_GUARDIAN });
    setMedical({ ...EMPTY_MEDICAL });
  }

  async function saveEditUser()
  {
    setSavingEdit(true);
    try
    {
      await updateUserApi(editingUser.id, 
      {
        first_name: editForm.first_name,
        middle_name: editForm.middle_name,
        last_name: editForm.last_name,
        address: editForm.address,
        contact_number: editForm.contact_number,
      });
      setEditingUser(null);
      fetchUsers();
    }
    catch (error)
    {
      console.error(error);
      alert(error.message);
    }
    finally
    {
      setSavingEdit(false);
    }
  }

  function toggleCheckbox(field, value)
  {
    setMedical((prev) =>
    {
      const arr = prev[field];
      return {
        ...prev,
        [field]: arr.includes(value) ? arr.filter((v) => v !== value) : [...arr, value],
      };
    });
  }

  function handleGo()
  {
    setPage(1);
    setAppliedFilters({ ...filters });
  }

  function handleClear()
  {
    const empty = { name: "", year: "", type: "" };
    setFilters(empty);
    setAppliedFilters(empty);
    setPage(1);
  }

  const totalPages = Math.max(1, Math.ceil(totalUsers / PAGE_SIZE));
  const pagedUsers = users.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const pageStart = (page - 1) * PAGE_SIZE + 1;
  const pageEnd = Math.min(page * PAGE_SIZE, totalUsers);
  const windowStart = Math.max(1, Math.min(page - 2, totalPages - 4));
  const pageNumbers = Array.from({ length: Math.min(totalPages, 5) }, (_, i) => windowStart + i);
  const isPatient = editingUser?.role?.toLowerCase() === "patient";
  const isAdmin = editingUser?.role?.toLowerCase() === "admin";
  const isStaff = editingUser?.role?.toLowerCase() === "staff";
  const isDentist = editingUser?.role?.toLowerCase() === "dentist";

  return (
    <div className="users-content">
      <div className="users-page-header">
        <h2>{showArchived ? "Archived Users" : "Users"}</h2>
        <span className="users-total-badge">{totalUsers} total users</span>
        <button className="btn-go" style={{ marginLeft: "auto" }} onClick={() => {setShowArchived(!showArchived);  setPage(1);}}>
          {showArchived ? "Show Active Users" : "Show Archived Users"}
        </button>
      </div>

      <div className="users-page-container">
        <div className="users-filter-container">
          <div className="filter-group">
            <label className="filter-field-label">Name</label>
            <input type="text"placeholder="Search by name…"value={filters.name} onChange={(e) => setFilters({ ...filters, name: e.target.value })} onKeyDown={(e) => e.key === "Enter" && handleGo()}/>
          </div>
          
          <div className="filter-group">
            <label className="filter-field-label">Year</label>
            <input type="text" placeholder="2024" className="filter-input-narrow" value={filters.year} onChange={(e) => setFilters({ ...filters, year: e.target.value })} onKeyDown={(e) => e.key === "Enter" && handleGo()}/>
          </div>
          
          <div className="filter-group">
            <label className="filter-field-label">Type</label>
            <select value={filters.type} onChange={(e) => setFilters({ ...filters, type: e.target.value })}>
              <option value="">All</option>
              <option value="Admin">Admin</option>
              <option value="Patient">Patient</option>
              <option value="Staff">Staff</option>
              <option value="Dentist">Dentist</option>
            </select>
          </div>

          <div className="filter-actions">
            <button className="btn-go" onClick={handleGo} disabled={loadingUsers}>
              {loadingUsers ? <Spinner size="sm" /> : "Apply"}
            </button>
            <button className="btn-clear" onClick={handleClear} disabled={loadingUsers}>Clear</button>
          </div>
        </div>

        <div className="users-table">
          <div className="users-table-header">
            <span></span>
            <span></span>
            <span>Name</span>
            <span>ID</span>
            <span>Mobile</span>
            <span>Role</span>
            <span>Created</span>
            <span>Status</span>
          </div>

          {loadingUsers ? (
            <div className="users-empty">
              <Spinner size="lg" />
            </div>
          ) : users.length === 0 ? (
            <div className="users-empty">No users found.</div>
          ) : (
            pagedUsers.map((u, i) => (
              <div key={u.id} className="users-table-row">
                <span className="row-actions">
                  <button className="edit-btn" title="Edit user" onClick={() => editUser(u)}>✏️</button>
                  {showArchived ? (
                    <button className="edit-btn" title="Restore user" onClick={() => requestRestore(u.id)}>↩️</button>
                  ) : (
                    <button className="edit-btn" title="Archive user" onClick={() => requestArchive(u.id)}>📁</button>
                  )}
                </span>
                <span>
                  <div className={`user-avatar ${AVATAR_COLORS[i % AVATAR_COLORS.length]}`}>{getInitials(u.name)}</div>
                </span>
                <span className="link">{u.name}</span>
                <span className="id-text">{u.id}</span>
                <span className={!u.mobile ? "text-muted" : ""}>{u.mobile || "—"}</span>
                <span>
                  {u.role && <span className={`role-badge ${getRoleBadgeClass(u.role)}`}>{u.role}</span>}
                </span>
                <span className="text-muted">{u.created}</span>
                <span>
                  <span className="status-online">
                    <span className="status-dot" />
                    Online
                  </span>
                </span>
              </div>
            ))
          )}
        </div>

        <div className="users-footer">
          <span className="page-info">
            {totalUsers > 0 ? `Showing ${pageStart}–${pageEnd} of ${totalUsers} users` : "No users"}
          </span>
          <div className="pagination">
            <button className={`pagination-btn ${page === 1 ? "pagination-disabled" : ""}`} onClick={() => page > 1 && setPage(page - 1)} disabled={page === 1 || loadingUsers}>‹</button>
            {pageNumbers.map((n) => (
              <button key={n} className={`pagination-btn ${n === page ? "pagination-active" : ""}`} onClick={() => setPage(n)} disabled={loadingUsers}>{n}</button>
            ))}
            <button className={`pagination-btn ${page >= totalPages ? "pagination-disabled" : ""}`} onClick={() => page < totalPages && setPage(page + 1)} disabled={page >= totalPages || loadingUsers}>›</button>
          </div>
        </div>

      </div>

      {editingUser && (
        <div className="edit-modal-overlay" onClick={(e) => e.target === e.currentTarget && setEditingUser(null)}>
          <div className="edit-modal">
            <div className="modal-left">
              <div className={`modal-left-avatar ${AVATAR_COLORS[users.findIndex(u => u.id === editingUser.id) % AVATAR_COLORS.length]}`}>
                {getInitials(`${editingUser.last_name}, ${editingUser.first_name}`)}
              </div>

              <div className="modal-left-name">{editingUser.last_name}, {editingUser.first_name} {editingUser.middle_name}</div>
              <div className="modal-left-meta">
                <span className={`role-badge ${getRoleBadgeClass(editingUser.role)}`}>{editingUser.role}</span>
                <div className="modal-left-id">{editingUser.id}</div>
                <div className="modal-left-row">Created: {editingUser.created}</div>
                <div className="modal-left-row">Last Login: {editingUser.lastOnline || "—"}</div>
                <span className="status-online" style={{ fontSize: "11px", padding: "2px 8px" }}>
                  <span className="status-dot" /> Online
                </span>
              </div>
            </div>

            <div className="modal-right">
              <div className="modal-right-header">
                <h3>Edit {isAdmin ? "Admin" : isPatient ? "Patient" : isStaff ? "Staff" : isDentist ? "Dentist" : "User"}</h3>
                <button className="modal-close-btn" onClick={() => setEditingUser(null)}>✕</button>
              </div>

              {isAdmin ? (
                <>
                  <div className="modal-section-title">Personal Information</div>
                  <div className="modal-row">
                    <div className="modal-field">
                      <label>Full Name</label>
                      <div className="modal-field-static">{`${editForm.last_name}, ${editForm.first_name}${editForm.middle_name ? " " + editForm.middle_name : ""}` || "—"}</div>
                    </div>
                  </div>
                  <div className="modal-row">
                    <div className="modal-field">
                      <label>Username</label>
                      <div className="modal-field-static">{editForm.username || "—"}</div>
                    </div>
                    <div className="modal-field">
                      <label>Email</label>
                      <div className="modal-field-static">{editForm.email || "—"}</div>
                    </div>
                    <div className="modal-field">
                      <label>Phone Number</label>
                      <div className="modal-field-static">{editForm.contact_number || "—"}</div>
                    </div>
                  </div>
                  <div className="modal-row">
                    <div className="modal-field">
                      <label>Password</label>
                      <div className="modal-field-inline">
                        <div className="modal-field-static">••••••••••</div>
                        <button className="btn-clear" onClick={() => alert("Change password flow not implemented yet.")}>Change</button>
                      </div>
                    </div>
                  </div>
                </>
              ) : isPatient ? (
                <div className="modal-card">
                  <div className="modal-section-title"><i className="bi bi-person-vcard"></i>Personal Information</div>
                  <div className="modal-row">
                    <InfoField label="Full Name" value={`${editForm.last_name}, ${editForm.first_name}${editForm.middle_name ? " " + editForm.middle_name : ""}${editForm.suffix ? " " + editForm.suffix : ""}`} />
                  </div>

                  <div className="modal-row">
                    <InfoField label="Username" value={editForm.username} />

                    <div className="modal-field">
                      <label>Password</label>
                      <div className="modal-field-inline">
                        <div className="modal-field-static">••••••••••</div>
                        <button className="btn-clear" onClick={() => alert("Change password flow not implemented yet.")}>Change</button>
                      </div>
                    </div>
                  </div>

                  <div className="modal-row">
                    <InfoField label="Birthdate" value={editForm.birthdate} />
                    <InfoField label="Age" value={calculateAge(editForm.birthdate)} />
                    <InfoField label="Sex" value={editForm.sex} />
                    <InfoField label="Civil Status" value={editForm.civil_status} />
                    <InfoField label="Nationality" value={editForm.nationality} />
                  </div>

                  <div className="modal-row">
                    <InfoField wide label="Address" value={editForm.address} />
                    <InfoField label="Mobile No." value={editForm.contact_number} />
                    <InfoField label="Email" value={editForm.email} />
                  </div>

                  <div className="modal-row">
                    <InfoField label="Occupation" value={editForm.occupation} />
                    <InfoField label="HMO" value={editForm.hmo} />
                    <InfoField label="Referred By" value={editForm.referred_by} />
                  </div>

                  <details className="modal-details" open>
                    <summary className="modal-section-title"><i className="bi bi-telephone-plus"></i>Emergency Contact</summary>
                    {calculateAge(editForm.birthdate) !== "" && calculateAge(editForm.birthdate) < 18
                      ? <div className="modal-field-static">Minor patient: the guardian is the emergency contact (see Guardian Information).</div>
                      : (
                        <div className="modal-row">
                          <InfoField label="Contact Name" value={editForm.emergency_name} />
                          <InfoField label="Contact Number" value={editForm.emergency_number} />
                          <InfoField label="Relationship" value={editForm.emergency_relationship} />
                        </div>
                      )}
                  </details>

                  <details className="modal-details">
                    <summary className="modal-section-title"><i className="bi bi-heart-pulse"></i>Vitals</summary>
                    <div className="modal-row">
                      <InfoField label="Blood Type" value={editForm.blood_type} />
                      <InfoField label="Blood Pressure" value={editForm.blood_pressure} />
                      <InfoField label="Weight (kg)" value={editForm.weight} />
                      <InfoField label="Height (cm)" value={editForm.height} />
                    </div>
                  </details>

                  <details className="modal-details">
                    <summary className="modal-section-title"><i className="bi bi-people"></i>Guardian Information</summary>
                    {[{ label: "Guardian", prefix: "guardian" }, { label: "Father", prefix: "father" }, { label: "Mother", prefix: "mother" }].map(({ label, prefix }) => (
                      <div className="modal-row modal-row-compact" key={prefix}>
                        <InfoField label={`${label}'s Name`} value={guardian[`${prefix}_name`]} />
                        <InfoField label="Occupation" value={guardian[`${prefix}_occupation`]} />
                        <InfoField label="Contact No." value={guardian[`${prefix}_contact`]} />
                      </div>
                    ))}
                    <div className="modal-row modal-row-compact">
                      <InfoField label="Physician's Name" value={guardian.physician_name} />
                      <InfoField label="Specialty" value={guardian.physician_specialty} />
                      <InfoField label="Office Number" value={guardian.physician_office_number} />
                      <InfoField label="Office Address" value={guardian.physician_office_address} />
                    </div>
                  </details>

                  <details className="modal-details">
                    <summary className="modal-section-title"><i className="bi bi-clipboard2-pulse"></i>Dental History</summary>
                    <div className="modal-row">
                      <InfoField label="Last Dental Visit" value={medical.last_dental_visit} />
                      <InfoField label="Reason for Visit" value={medical.reason_for_visit} />
                      <InfoField label="Patient's Diet" value={medical.diet} />
                    </div>
                    <div className="modal-subtitle">Dental Habits{medical.dental_habits.length > 0 && <span className="modal-summary-count"> ({medical.dental_habits.length} reported)</span>}</div>
                    <TagGroup items={medical.dental_habits} />
                  </details>

                  <details className="modal-details">
                    <summary className="modal-section-title"><i className="bi bi-question-circle"></i>Health Questions</summary>
                    <div className="modal-row modal-row-compact">
                      <InfoField label="1. In good health?" value={yesNo(medical.good_health)} />
                      <InfoField label="2. Under medical treatment?" value={yesNo(medical.under_medical_treatment, medical.medical_treatment_condition)} />
                      <InfoField label="3. Serious illness or surgery?" value={yesNo(medical.serious_illness, medical.serious_illness_details)} />
                      <InfoField label="4. Ever hospitalized?" value={yesNo(medical.hospitalized, medical.hospitalized_details)} />
                      <InfoField label="5. Taking medication?" value={yesNo(medical.taking_medication, medical.medication_details)} />
                      <InfoField label="6. Uses tobacco?" value={yesNo(medical.use_tobacco)} />
                      <InfoField label="7. Alcohol or dangerous drugs?" value={yesNo(medical.use_alcohol_drugs)} />
                      <InfoField label="9. Bleeding Time" value={medical.bleeding_time} />
                    </div>
                    <div className="modal-subtitle">8. Allergies{medical.allergy_others ? ` · Others: ${medical.allergy_others}` : ""}</div>
                    <TagGroup items={medical.allergy_types} />
                    {editForm.sex?.toLowerCase() === "female" && (
                      <>
                        <div className="modal-subtitle">For Women Only</div>
                        <div className="modal-row modal-row-compact">
                          <InfoField label="Pregnant?" value={yesNo(medical.is_pregnant)} />
                          <InfoField label="Nursing?" value={yesNo(medical.is_nursing)} />
                          <InfoField label="Taking birth control?" value={yesNo(medical.taking_birth_control)} />
                        </div>
                      </>
                    )}
                  </details>

                  <details className="modal-details">
                    <summary className="modal-section-title"><i className="bi bi-bandaid"></i>Medical Conditions{medical.conditions.length > 0 && <span className="modal-summary-count">{medical.conditions.length} reported</span>}</summary>
                    <TagGroup items={medical.conditions} />
                  </details>

                  <details className="modal-details">
                    <summary className="modal-section-title"><i className="bi bi-file-earmark-medical"></i>Other Medical Information</summary>
                    <div className="modal-row modal-row-compact">
                      {[{ label: "Previous Hospitalizations", field: "previous_hospitalizations" }, { label: "Prescribed Medications", field: "prescribed_medications" }, { label: "Allergies to Medications", field: "allergies" }, { label: "Family Medical Problems", field: "family_medical_problems" }, { label: "Other Medical Concerns", field: "other_concerns" }, { label: "Medical Alert", field: "medical_alert" }].map(({ label, field }) => (
                        <InfoField key={field} label={label} value={medical[field]} />
                      ))}
                    </div>
                  </details>
                </div>
              ) : isStaff ? (
                <>
                  <div className="modal-section-title">Personal Information</div>
                  <div className="modal-row">
                    <div className="modal-field">
                      <label>Full Name</label>
                      <div className="modal-field-static">{`${editForm.last_name}, ${editForm.first_name}${editForm.middle_name ? " " + editForm.middle_name : ""}` || "—"}</div>
                    </div>
                  </div>

                  <div className="modal-row">
                    <div className="modal-field">
                      <label>Username</label>
                      <div className="modal-field-static">{editForm.username || "—"}</div>
                    </div>

                    <div className="modal-field">
                      <label>Password</label>
                      <div className="modal-field-inline">
                        <div className="modal-field-static">••••••••••</div>
                        <button className="btn-clear" onClick={() => alert("Change password flow not implemented yet.")}>Change</button>
                      </div>
                    </div>
                  </div>

                  <div className="modal-row">
                    <div className="modal-field">
                      <label>Email</label>
                      <div className="modal-field-static">{editForm.email || "—"}</div>
                    </div>

                    <div className="modal-field">
                      <label>Contact Number</label>
                      <div className="modal-field-static">{editForm.contact_number || "—"}</div>
                    </div>
                  </div>

                  <div className="modal-row">
                    <div className="modal-field">
                      <label>Birthdate</label>
                      <div className="modal-field-static">{editForm.birthdate || "—"}</div>
                    </div>

                    <div className="modal-field">
                      <label>Sex</label>
                      <div className="modal-field-static">{editForm.sex || "—"}</div>
                    </div>
                  </div>

                  <div className="modal-row">
                    <div className="modal-field" style={{ flex: 2 }}>
                      <label>Address</label>
                      <div className="modal-field-static">{editForm.address || "—"}</div>
                    </div>
                  </div>

                  <div className="modal-section-title">Employment Information</div>
                  <div className="modal-row">
                    <div className="modal-field">
                      <label>Position</label>
                      <div className="modal-field-static">{editForm.position || "—"}</div>
                    </div>

                    <div className="modal-field">
                      <label>Date Hired</label>
                      <div className="modal-field-static">{editForm.date_hired || "—"}</div>
                    </div>

                    <div className="modal-field">
                      <label>Employment Status</label>
                      <div className="modal-field-static">{editForm.employment_status || "—"}</div>
                    </div>
                  </div>
                </>
              ) : isDentist ? (
                <>
                  <div className="modal-section-title">Personal Information</div>
                  <div className="modal-row">
                    <div className="modal-field">
                      <label>Full Name</label>
                      <div className="modal-field-static">{`${editForm.last_name}, ${editForm.first_name}${editForm.middle_name ? " " + editForm.middle_name : ""}` || "—"}</div>
                    </div>
                  </div>

                  <div className="modal-row">
                    <div className="modal-field">
                      <label>Username</label>
                      <div className="modal-field-static">{editForm.username || "—"}</div>
                    </div>

                    <div className="modal-field">
                      <label>Password</label>
                      <div className="modal-field-inline">
                        <div className="modal-field-static">••••••••••</div>
                        <button className="btn-clear" onClick={() => alert("Change password flow not implemented yet.")}>Change</button>
                      </div>
                    </div>
                  </div>

                  <div className="modal-row">
                    <div className="modal-field">
                      <label>Email</label>
                      <div className="modal-field-static">{editForm.email || "—"}</div>
                    </div>

                    <div className="modal-field">
                      <label>Phone Number</label>
                      <div className="modal-field-static">{editForm.contact_number || "—"}</div>
                    </div>
                  </div>

                  <div className="modal-row">
                    <div className="modal-field">
                      <label>Birthdate</label>
                      <div className="modal-field-static">{editForm.birthdate || "—"}</div>
                    </div>

                    <div className="modal-field">
                      <label>Sex</label>
                      <div className="modal-field-static">{editForm.sex || "—"}</div>
                    </div>
                  </div>

                  <div className="modal-row">
                    <div className="modal-field" style={{ flex: 2 }}>
                      <label>Address</label>
                      <div className="modal-field-static">{editForm.address || "—"}</div>
                    </div>
                  </div>

                  <div className="modal-section-title">Employment Information</div>
                  <div className="modal-row">
                    <div className="modal-field">
                      <label>Position</label>
                      <div className="modal-field-static">{editForm.position || "—"}</div>
                    </div>

                    <div className="modal-field">
                      <label>Employee ID</label>
                      <div className="modal-field-static">{editForm.employee_id || "—"}</div>
                    </div>

                    <div className="modal-field">
                      <label>Date Hired</label>
                      <div className="modal-field-static">{editForm.date_hired || "—"}</div>
                    </div>

                    <div className="modal-field">
                      <label>Employment Status</label>
                      <div className="modal-field-static">{editForm.employment_status || "—"}</div>
                    </div>
                  </div>

                  <div className="modal-section-title">Professional Information</div>
                  <div className="modal-row">
                    <div className="modal-field">
                      <label>PRC License Number</label>
                      <div className="modal-field-static">{editForm.prc_license_number || "—"}</div>
                    </div>

                    <div className="modal-field">
                      <label>Specialization</label>
                      <div className="modal-field-static">{editForm.specialization || "—"}</div>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="modal-section-title">Personal Information</div>
                  <div className="modal-row">
                    <div className="modal-field">
                      <label>Full Name</label>
                      <div className="modal-field-static">{`${editForm.last_name}, ${editForm.first_name} ${editForm.middle_name}` || "—"}</div>
                    </div>
                  </div>

                  <div className="modal-row">
                    <div className="modal-field">
                      <label>Username</label>
                      <div className="modal-field-static">{editForm.username || "—"}</div>
                    </div>

                    <div className="modal-field">
                      <label>Password</label>
                      <div className="modal-field-inline">
                        <div className="modal-field-static">••••••••••</div>
                        <button className="btn-clear" onClick={() => alert("Change password flow not implemented yet.")}>Change</button>
                      </div>
                    </div>
                  </div>

                  <div className="modal-row">
                    <div className="modal-field" style={{ flex: 2 }}>
                      <label>Address</label>
                      <div className="modal-field-static">{editForm.address || "—"}</div>
                    </div>

                    <div className="modal-field">
                      <label>Contact No.</label>
                      <div className="modal-field-static">{editForm.contact_number || "—"}</div>
                    </div>

                    <div className="modal-field">
                      <label>Email</label>
                      <div className="modal-field-static">{editForm.email || "—"}</div>
                    </div>
                  </div>
                </>
              )}

              <div className="edit-modal-actions">
                {showArchived ? (
                  <button className="btn-clear" onClick={() => requestRestore(editingUser.id)} disabled={savingEdit}>Restore User</button>
                ) : (
                  <button className="btn-clear" onClick={() => requestArchive(editingUser.id)} disabled={savingEdit}>Archive User</button>
                )}
                <div className="edit-modal-actions-right">
                  <button className="btn-modal-cancel" onClick={() => setEditingUser(null)} disabled={savingEdit}>Cancel</button>
                  <button className="btn-modal-save" onClick={saveEditUser} disabled={savingEdit}>
                    {savingEdit ? <Spinner size="sm" /> : "Save Changes"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {confirmAction && (
        <div className="edit-modal-overlay" onClick={(e) => e.target === e.currentTarget && cancelConfirmAction()}>
          <div className="confirm-modal">
            <h3>{confirmAction.type === "archive" ? "Archive User" : "Restore User"}</h3>
            <p>For security, please enter your current password to {confirmAction.type === "archive" ? "archive" : "restore"} this account.</p>
            <input type="password" className="confirm-modal-input" placeholder="Enter your password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} onKeyDown={(e) => e.key === "Enter" && submitConfirmAction()} autoFocus disabled={confirmLoading}/>
            {confirmError && <div className="confirm-modal-error">{confirmError}</div>}
            <div className="confirm-modal-actions">
              <button className="btn-modal-cancel" onClick={cancelConfirmAction} disabled={confirmLoading}>Cancel</button>
              <button className={confirmAction.type === "archive" ? "btn-modal-cancel" : "btn-modal-save"} onClick={submitConfirmAction} disabled={confirmLoading}>
                {confirmLoading ? <Spinner size="sm" /> : confirmAction.type === "archive" ? "Archive" : "Restore"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Userlist;