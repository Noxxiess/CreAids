import { useState, useEffect, useRef } from "react";
import "bootstrap-icons/font/bootstrap-icons.css";
import "../styles/newpatient.css";
import { supabase } from "../lib/supabase";

const PERSONAL_REQUIRED = [
  { name: "lastname", label: "Last Name" },
  { name: "firstname", label: "First Name" },
  { name: "birthdate", label: "Birthdate" },
  { name: "sex", label: "Sex" },
  { name: "civilStatus", label: "Civil Status" },
  { name: "nationality", label: "Nationality" },
  { name: "homeAddress", label: "Home Address" },
  { name: "mobile", label: "Mobile No." },
  { name: "email", label: "Email" },
  { name: "occupation", label: "Occupation" },
];

const GUARDIAN_REQUIRED = [
  { name: "guardianName", label: "Guardian's Name" },
  { name: "guardianContact", label: "Guardian's Contact No." },
];

const EMERGENCY_REQUIRED = [
  { name: "emergencyName", label: "Emergency Contact Name" },
  { name: "emergencyNumber", label: "Emergency Contact Number" },
];

const MEDICAL_REQUIRED = [
  { name: "lastDentalVisit", label: "Last Dental Visit" },
  { name: "goodHealth", label: "Question 1 (Good Health)" },
  { name: "bleedingTime", label: "Bleeding Time" },
];

const MEDICAL_CONDITIONS = [
  "High Blood Pressure", "Low Blood Pressure", "Epilepsy / Convulsions",
  "AIDS / HIV Infection", "Sexually Transmitted Diseases",
  "Stomach Troubles / Ulcers", "Fainting Seizure", "Rapid Weight Loss",
  "Radiation Therapy", "Joint Replacement / Implant", "Sinus Surgery",
  "Heart Attack", "Thyroid Problem", "Heart Disease", "Heart Murmur",
  "Hepatitis / Liver Disease", "Rheumatic Fever", "Hay Fever / Allergies",
  "Respiratory Problems", "Tuberculosis", "Kidney Disease", "Diabetes",
  "Chest Pain", "Stroke", "Cancer / Tumors", "Anemia", "Angina",
  "Emphysema", "Bleeding Problems", "Head Disease", "Head Injuries",
  "Learning Disability", "Bleeding Disorder", "Brain Injury",
  "Neurological Disorder", "Ear Infection", "Skin Disorder",
  "Glandular Problems", "Mental Disorder", "Asthma", "Liver Problems",
  "Hyperactivity", "Seizures",
];

const DENTAL_HABITS = [
  "Night Time Bottle Feeding", "Thumb Sucking", "Tongue Thrusting",
  "Teeth Grinding", "Nail Biting", "Mouth Breathing",
];

const ALLERGY_OPTIONS = [
  { name: "allergyLocalAnesthetic", label: "Local Anesthetic" },
  { name: "allergyLatex", label: "Latex" },
  { name: "allergyAspirin", label: "Aspirin" },
  { name: "allergyPenicillinAntibiotics", label: "Penicillin / Antibiotics" },
  { name: "allergySulfaDrugs", label: "Sulfa Drugs" },
];

const OTHER_MEDICAL_FIELDS = [
  { label: "Previous Hospitalizations", name: "previousHospitalizations" },
  { label: "Prescribed Medications", name: "prescribedMedications" },
  { label: "Allergies to Medications", name: "allergies" },
  { label: "Family Medical Problems", name: "familyMedicalProblems" },
  { label: "Other Medical Concerns", name: "otherMedicalConcerns" },
  { label: "Medical Alert", name: "medicalAlert" },
];

const NATIONALITIES = [
  "Filipino", "American", "Australian", "Bangladeshi", "Brazilian", "British", "Cambodian", "Canadian",
  "Chinese", "Dutch", "Egyptian", "French", "German", "Indian", "Indonesian", "Iranian", "Italian",
  "Japanese", "Korean", "Malaysian", "Mexican", "Nepalese", "New Zealander", "Pakistani", "Russian",
  "Saudi", "Singaporean", "Spanish", "Sri Lankan", "Taiwanese", "Thai", "Vietnamese", "Other",
];

const OCCUPATIONS = [
  "Student", "Employed (Private)", "Government Employee", "Self-Employed", "Business Owner",
  "Teacher", "Healthcare Worker", "Engineer", "Seafarer / OFW", "Driver", "Farmer / Fisherfolk",
  "Homemaker", "Retired", "Unemployed", "Other",
];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const EMPTY_PERSONAL =
{
  lastname: "", firstname: "", middlename: "", suffix: "",
  birthdate: "", age: "", sex: "", nationality: "",
  mobile: "", email: "",
  homeAddress: "", hmo: "", referredBy: "", referralReason: "",
  bloodType: "", bloodPressure: "", weight: "", height: "",
  civilStatus: "", occupation: "", company: "",
  emergencyName: "", emergencyNumber: "", emergencyRelationship: "",
  guardianNameMinor: "", guardianOccupationMinor: "",
};

const EMPTY_GUARDIAN =
{
  fatherName: "", fatherOccupation: "", fatherContact: "",
  motherName: "", motherOccupation: "", motherContact: "",
  guardianName: "", guardianOccupation: "", guardianContact: "",
  physicianName: "", physicianSpecialty: "",
  physicianOfficeAddress: "", physicianOfficeNumber: "",
};

const EMPTY_MEDICAL =
{
  lastDentalVisit: "", reasonForVisit: "",
  previousHospitalizations: "", prescribedMedications: "",
  allergies: "", familyMedicalProblems: "",
  otherMedicalConcerns: "", medicalAlert: "",
  goodHealth: "", underMedicalTreatment: "", medicalTreatmentCondition: "",
  seriousIllness: "", seriousIllnessDetails: "",
  hospitalized: "", hospitalizedDetails: "",
  takingMedication: "", medicationDetails: "",
  useTobacco: "", useAlcoholDrugs: "",
  allergyLocalAnesthetic: false, allergyLatex: false,
  allergyAspirin: false, allergyPenicillinAntibiotics: false,
  allergySulfaDrugs: false, allergyOthers: "",
  bleedingTime: "",
  isPregnant: "", isNursing: "", takingBirthControl: "",
  conditions: [], habits: [], patientDiet: "",
};

function computeAge(birthdate)
{
  if (!birthdate)
  {
    return "";
  }

  const [year, month, day] = birthdate.split("-").map(Number);

  const today = new Date();

  let age = today.getFullYear() - year;

  const hadBirthday = today.getMonth() + 1 > month || (today.getMonth() + 1 === month && today.getDate() >= day);

  if (!hadBirthday)
  {
    age -= 1;
  }

  return age >= 0 ? String(age) : "";
}

function todayString()
{
  const now = new Date();

  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function Section({ icon, title, tone = "pink", children })
{
  return (
    <section className="np-section">
      <div className={`np-section-heading ${tone}`}>
        <i className={`bi ${icon}`}></i>
        <h3>{title}</h3>
      </div>
      <div className="np-section-content">{children}</div>
    </section>
  );
}

function Field({ label, required, className = "", children })
{
  return (
    <div className={`np-field ${className}`}>
      <label>{label}{required && <span className="req">*</span>}</label>
      {children}
    </div>
  );
}

function YesNoField({ label, name, value, onChange, subField, subName, subValue })
{
  return (
    <div className="yesno-row">
      <span className="yesno-label">{label}</span>
      <div className="yesno-options">
        <label className={`yesno-pill ${value === "yes" ? "selected" : ""}`}><input type="radio" name={name} value="yes" checked={value === "yes"} onChange={onChange} />Yes</label>
        <label className={`yesno-pill ${value === "no" ? "selected" : ""}`}><input type="radio" name={name} value="no" checked={value === "no"} onChange={onChange} />No</label>
      </div>

      {subField && value === "yes" && (
        <div className="yesno-subfield-wrap">
          <input className="yesno-subfield" name={subName} placeholder={subField} value={subValue || ""} onChange={onChange} />
        </div>
      )}
    </div>
  );
}

function NewPatient()
{
  const [step, setStep] = useState(0);
  const [isMinor, setIsMinor] = useState(false);
  const [validationError, setValidationError] = useState("");
  const [photo, setPhoto] = useState(null);
  const [showCamera, setShowCamera] = useState(false);
  const [saving, setSaving] = useState(false);

  const [personal, setPersonal] = useState({ ...EMPTY_PERSONAL });
  const [guardian, setGuardian] = useState({ ...EMPTY_GUARDIAN });
  const [medical, setMedical] = useState({ ...EMPTY_MEDICAL });

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const fileInputRef = useRef(null);
  const pageTopRef = useRef(null);

  const stepLabels = isMinor ? ["Personal", "Guardian", "Medical"] : ["Personal", "Medical"];

  const activeDisplayIndex = isMinor ? step : (step === 0 ? 0 : 1);

  const isFemale = personal.sex === "female";

  function handleChange(e)
  {
    const { name, value } = e.target;

    if (name === "birthdate")
    {
      setPersonal((prev) => ({ ...prev, birthdate: value, age: computeAge(value) }));

      return;
    }

    setPersonal((prev) => ({ ...prev, [name]: value }));
  }

  function handleGuardianChange(e)
  {
    const { name, value } = e.target;

    setGuardian((prev) => ({ ...prev, [name]: value }));
  }

  function handleMedicalChange(e)
  {
    const { name, value, type, checked } = e.target;

    setMedical((prev) => ({ ...prev, [name]: type === "checkbox" ? checked : value }));
  }

  function toggleListItem(listName, item)
  {
    setMedical((prev) =>
    {
      const list = prev[listName] || [];

      return {
        ...prev,
        [listName]: list.includes(item) ? list.filter((x) => x !== item) : [...list, item],
      };
    });
  }

  function validateFields(fields, state)
  {
    for (const field of fields)
    {
      const val = state[field.name];

      if (!val || (typeof val === "string" && val.trim() === ""))
      {
        return `${field.label} is required.`;
      }
    }

    return "";
  }

  function validatePersonal()
  {
    const err = validateFields(isMinor ? PERSONAL_REQUIRED : [...PERSONAL_REQUIRED, ...EMERGENCY_REQUIRED], personal);

    if (err)
    {
      return err;
    }

    if (!EMAIL_PATTERN.test(personal.email.trim()))
    {
      return "Please enter a valid email address.";
    }

    if (personal.birthdate > todayString())
    {
      return "Birthdate cannot be in the future.";
    }

    return "";
  }

  function scrollToTop()
  {
    pageTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function showError(message)
  {
    setValidationError(message);
  }

  function goNext()
  {
    setValidationError("");

    if (step === 0)
    {
      const err = validatePersonal();

      if (err)
      {
        showError(err);

        return;
      }

      setStep(isMinor ? 1 : 2);

      scrollToTop();
    }
    else if (step === 1)
    {
      const err = validateFields(GUARDIAN_REQUIRED, guardian);

      if (err)
      {
        showError(err);

        return;
      }

      setStep(2);

      scrollToTop();
    }
  }

  function goPrev()
  {
    setValidationError("");

    if (step === 2)
    {
      setStep(isMinor ? 1 : 0);
    }
    else if (step === 1)
    {
      setStep(0);
    }

    scrollToTop();
  }

  function resetForm()
  {
    setPersonal({ ...EMPTY_PERSONAL });

    setGuardian({ ...EMPTY_GUARDIAN });

    setMedical({ ...EMPTY_MEDICAL });

    setStep(0);

    setIsMinor(false);

    setPhoto(null);

    setValidationError("");

    scrollToTop();
  }

  function handleClear()
  {
    if (window.confirm("Clear everything entered on this form?"))
    {
      resetForm();
    }
  }

  async function handleSubmit()
  {
    const err = validateFields(MEDICAL_REQUIRED, medical);

    if (err)
    {
      showError(err);

      return;
    }

    setSaving(true);

    try
    {
      const { error } = await supabase
        .from("users")
        .insert([
          {
            first_name: personal.firstname,
            middle_name: personal.middlename,
            last_name: personal.lastname,
            email: personal.email,
            contact_number: personal.mobile,
            address: personal.homeAddress,
            role: "patient",
            password: "default123",
          },
        ])
        .select();

      if (error)
      {
        console.error(error);

        showError(error.message);

        return;
      }

      alert("Patient successfully added!");

      resetForm();
    }
    catch (error)
    {
      console.error(error);

      showError(error.message);
    }
    finally
    {
      setSaving(false);
    }
  }

  function stopCamera()
  {
    streamRef.current?.getTracks().forEach((t) => t.stop());

    streamRef.current = null;
  }

  function closeCamera()
  {
    stopCamera();

    setShowCamera(false);
  }

  function capturePhoto()
  {
    const video = videoRef.current;

    if (!video)
    {
      return;
    }

    const canvas = document.createElement("canvas");

    canvas.width = video.videoWidth;

    canvas.height = video.videoHeight;

    canvas.getContext("2d").drawImage(video, 0, 0);

    setPhoto(canvas.toDataURL("image/png"));

    closeCamera();
  }

  function handlePhotoUpload(e)
  {
    const file = e.target.files?.[0];

    if (file)
    {
      setPhoto(URL.createObjectURL(file));
    }

    e.target.value = "";
  }

  useEffect(() =>
  {
    if (!showCamera)
    {
      return;
    }

    let cancelled = false;

    navigator.mediaDevices.getUserMedia({ video: true })
      .then((stream) =>
      {
        if (cancelled)
        {
          stream.getTracks().forEach((t) => t.stop());

          return;
        }

        streamRef.current = stream;

        if (videoRef.current)
        {
          videoRef.current.srcObject = stream;
        }
      })
      .catch(() =>
      {
        alert("Camera access denied");

        setShowCamera(false);
      });

    return () =>
    {
      cancelled = true;

      stopCamera();
    };

  }, [showCamera]);

  return (
    <div className="dashboard-content">
      <div className="newpatient-page" ref={pageTopRef}>
        <div className="newpatient-header">
          <h1 className="newpatient-title">New Patient</h1>
        </div>

        <div className="newpatient-card">
          <div className="np-stepper">
            {stepLabels.map((label, index) => (
              <div key={label} className={`np-step ${activeDisplayIndex === index ? "active" : ""} ${index < activeDisplayIndex ? "done" : ""}`}>
                <div className="np-step-circle">{index < activeDisplayIndex ? <i className="bi bi-check-lg"></i> : index + 1}</div>
                <span className="np-step-label">{label}</span>
              </div>
            ))}
          </div>

          {step === 0 && (
            <div className="np-step-body">
              <Section icon="bi-person-vcard" title="Personal Information">
                <div className="np-personal">
                  <div className="np-photo-column">
                    <div className="np-photo-box">
                      {photo ? <img src={photo} alt="Patient" className="np-photo-preview" /> : <><i className="bi bi-person"></i><span>No Photo</span></>}
                    </div>
                    <div className="np-photo-actions">
                      <button type="button" className="np-btn-ghost" onClick={() => fileInputRef.current?.click()}><i className="bi bi-upload"></i>Upload</button>
                      <button type="button" className="np-btn-ghost" onClick={() => setShowCamera(true)}><i className="bi bi-camera"></i>Capture</button>
                    </div>
                    <input ref={fileInputRef} type="file" accept="image/*" hidden onChange={handlePhotoUpload} />
                  </div>

                  <div className="np-personal-fields">
                    <div className="np-grid np-grid-name">
                      <Field label="Last Name" required>
                        <input name="lastname" placeholder="Last name" value={personal.lastname} onChange={handleChange} />
                      </Field>
                      <Field label="First Name" required>
                        <input name="firstname" placeholder="First name" value={personal.firstname} onChange={handleChange} />
                      </Field>
                      <Field label="Middle Name">
                        <input name="middlename" placeholder="Middle name" value={personal.middlename} onChange={handleChange} />
                      </Field>
                      <Field label="Suffix">
                        <input name="suffix" placeholder="Jr., III" value={personal.suffix} onChange={handleChange} />
                      </Field>
                    </div>

                    <div className="np-grid np-grid-birth">
                      <Field label="Birthdate" required>
                        <input type="date" name="birthdate" max={todayString()} value={personal.birthdate} onChange={handleChange} />
                      </Field>
                      <Field label="Age">
                        <input name="age" type="number" min="0" max="120" placeholder="Age" value={personal.age} onChange={handleChange} />
                      </Field>
                      <Field label="Sex" required>
                        <select name="sex" value={personal.sex} onChange={handleChange}>
                          <option value="">Select</option>
                          <option value="male">Male</option>
                          <option value="female">Female</option>
                        </select>
                      </Field>
                      <Field label="Civil Status" required>
                        <select name="civilStatus" value={personal.civilStatus} onChange={handleChange}>
                          <option value="">Select</option>
                          <option>Single</option>
                          <option>Married</option>
                          <option>Widowed</option>
                          <option>Separated</option>
                        </select>
                      </Field>
                      <Field label="Nationality" required>
                        <select name="nationality" value={personal.nationality} onChange={handleChange}>
                          <option value="">Select nationality</option>
                          {NATIONALITIES.map((n) => <option key={n} value={n}>{n}</option>)}
                        </select>
                      </Field>
                    </div>
                  </div>
                </div>
              </Section>

              <Section icon="bi-geo-alt" title="Contact & Address">
                <div className="np-grid np-grid-1">
                  <Field label="Home Address" required>
                    <input name="homeAddress" placeholder="House no., street, barangay, city" value={personal.homeAddress} onChange={handleChange} />
                  </Field>
                </div>
                <div className="np-grid np-grid-2">
                  <Field label="Mobile No." required>
                    <input name="mobile" type="tel" placeholder="09XX XXX XXXX" value={personal.mobile} onChange={handleChange} />
                  </Field>
                  <Field label="Email" required>
                    <input name="email" type="email" placeholder="name@email.com" value={personal.email} onChange={handleChange} />
                  </Field>
                </div>
              </Section>

              <Section icon="bi-briefcase" title="Work & Referral" tone="purple">
                <div className="np-grid np-grid-3">
                  <Field label="Occupation" required>
                    <select name="occupation" value={personal.occupation} onChange={handleChange}>
                      <option value="">Select occupation</option>
                      {OCCUPATIONS.map((o) => <option key={o} value={o}>{o}</option>)}
                    </select>
                  </Field>
                  <Field label="HMO">
                    <input name="hmo" placeholder="HMO" value={personal.hmo} onChange={handleChange} />
                  </Field>
                  <Field label="Referred By">
                    <input name="referredBy" placeholder="Referred by" value={personal.referredBy} onChange={handleChange} />
                  </Field>
                </div>
              </Section>

              {isMinor
                ? <div className="np-note"><i className="bi bi-info-circle"></i>Emergency contact for minors is the guardian. Enter their details in the next step.</div>
                : (
                  <Section icon="bi-telephone-plus" title="Emergency Contact">
                <div className="np-grid np-grid-3">
                  <Field label="Contact Name" required={!isMinor}>
                    <input name="emergencyName" placeholder="Full name" value={personal.emergencyName} onChange={handleChange} />
                  </Field>
                  <Field label="Contact Number" required={!isMinor}>
                    <input name="emergencyNumber" type="tel" placeholder="09XX XXX XXXX" value={personal.emergencyNumber} onChange={handleChange} />
                  </Field>
                  <Field label="Relationship">
                    <input name="emergencyRelationship" placeholder="e.g. Spouse, Parent, Sibling" value={personal.emergencyRelationship} onChange={handleChange} />
                  </Field>
                </div>
              </Section>
                )}

              <label className={`np-minor-toggle ${isMinor ? "checked" : ""}`}>
                <input type="checkbox" checked={isMinor} onChange={(e) => { setIsMinor(e.target.checked); setValidationError(""); }} />
                <span>
                  <strong>This patient is a minor (under 18)</strong>
                  <small>Adds a Guardian step for parent, guardian and physician details.</small>
                </span>
              </label>
            </div>
          )}

          {step === 1 && isMinor && (
            <div className="np-step-body">
              <Section icon="bi-people" title="Guardian's Information">
                <div className="np-note"><i className="bi bi-telephone"></i>The guardian is also the emergency contact for this patient.</div>
                <div className="np-grid np-grid-3">
                  <Field label="Guardian's Name" required>
                    <input name="guardianName" placeholder="Guardian's name" value={guardian.guardianName} onChange={handleGuardianChange} />
                  </Field>
                  <Field label="Occupation">
                    <input name="guardianOccupation" placeholder="Occupation" value={guardian.guardianOccupation} onChange={handleGuardianChange} />
                  </Field>
                  <Field label="Contact No." required>
                    <input name="guardianContact" type="tel" placeholder="Contact number" value={guardian.guardianContact} onChange={handleGuardianChange} />
                  </Field>
                </div>
              </Section>

              <Section icon="bi-person" title="Father's Information">
                <div className="np-grid np-grid-3">
                  <Field label="Father's Name">
                    <input name="fatherName" placeholder="Father's name" value={guardian.fatherName} onChange={handleGuardianChange} />
                  </Field>
                  <Field label="Occupation">
                    <input name="fatherOccupation" placeholder="Occupation" value={guardian.fatherOccupation} onChange={handleGuardianChange} />
                  </Field>
                  <Field label="Contact No.">
                    <input name="fatherContact" type="tel" placeholder="Contact number" value={guardian.fatherContact} onChange={handleGuardianChange} />
                  </Field>
                </div>
              </Section>

              <Section icon="bi-person" title="Mother's Information">
                <div className="np-grid np-grid-3">
                  <Field label="Mother's Name">
                    <input name="motherName" placeholder="Mother's name" value={guardian.motherName} onChange={handleGuardianChange} />
                  </Field>
                  <Field label="Occupation">
                    <input name="motherOccupation" placeholder="Occupation" value={guardian.motherOccupation} onChange={handleGuardianChange} />
                  </Field>
                  <Field label="Contact No.">
                    <input name="motherContact" type="tel" placeholder="Contact number" value={guardian.motherContact} onChange={handleGuardianChange} />
                  </Field>
                </div>
              </Section>

              <Section icon="bi-hospital" title="Physician Information" tone="purple">
                <div className="np-grid np-grid-3">
                  <Field label="Physician's Name">
                    <input name="physicianName" placeholder="Physician's name" value={guardian.physicianName} onChange={handleGuardianChange} />
                  </Field>
                  <Field label="Specialty">
                    <input name="physicianSpecialty" placeholder="Specialty" value={guardian.physicianSpecialty} onChange={handleGuardianChange} />
                  </Field>
                  <Field label="Office Number">
                    <input name="physicianOfficeNumber" type="tel" placeholder="Office number" value={guardian.physicianOfficeNumber} onChange={handleGuardianChange} />
                  </Field>
                </div>
                <div className="np-grid np-grid-1">
                  <Field label="Office Address">
                    <input name="physicianOfficeAddress" placeholder="Office address" value={guardian.physicianOfficeAddress} onChange={handleGuardianChange} />
                  </Field>
                </div>
              </Section>
            </div>
          )}

          {step === 2 && (
            <div className="np-step-body">
              <Section icon="bi-activity" title="Vitals">
                <div className="np-grid np-grid-4">
                  <Field label="Blood Type">
                    <select name="bloodType" value={personal.bloodType} onChange={handleChange}>
                      <option value="">Select</option>
                      {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((t) => <option key={t}>{t}</option>)}
                    </select>
                  </Field>
                  <Field label="Blood Pressure">
                    <input name="bloodPressure" placeholder="120/80" value={personal.bloodPressure} onChange={handleChange} />
                  </Field>
                  <Field label="Weight (kg)">
                    <input name="weight" type="number" min="0" placeholder="kg" value={personal.weight} onChange={handleChange} />
                  </Field>
                  <Field label="Height (cm)">
                    <input name="height" type="number" min="0" placeholder="cm" value={personal.height} onChange={handleChange} />
                  </Field>
                </div>
              </Section>

              <Section icon="bi-emoji-smile" title="Dental History">
                <div className="np-grid np-grid-1">
                  <Field label="Reason for Visit">
                    <input name="reasonForVisit" placeholder="e.g. Toothache, cleaning, braces consultation" value={medical.reasonForVisit} onChange={handleMedicalChange} />
                  </Field>
                </div>
                <div className="np-grid np-grid-2">
                  <Field label="Last Dental Visit" required>
                    <input type="date" name="lastDentalVisit" max={todayString()} value={medical.lastDentalVisit} onChange={handleMedicalChange} />
                  </Field>
                  <Field label="Patient's Diet">
                    <input name="patientDiet" placeholder="e.g. Vegetarian, high sugar" value={medical.patientDiet || ""} onChange={handleMedicalChange} />
                  </Field>
                </div>
                <div className="np-subheading">Dental Habits</div>
                <div className="np-chip-grid">
                  {DENTAL_HABITS.map((habit) => (
                    <label key={habit} className="np-chip"><input type="checkbox" checked={medical.habits.includes(habit)} onChange={() => toggleListItem("habits", habit)} />{habit}</label>
                  ))}
                </div>
              </Section>

              <Section icon="bi-clipboard2-pulse" title="Health Questions">
                <YesNoField label="1. Are you in good health?" name="goodHealth" value={medical.goodHealth} onChange={handleMedicalChange} />
                <YesNoField label="2. Are you under medical treatment now?" name="underMedicalTreatment" value={medical.underMedicalTreatment} onChange={handleMedicalChange} subField="What condition is being treated?" subName="medicalTreatmentCondition" subValue={medical.medicalTreatmentCondition} />
                <YesNoField label="3. Have you ever had a serious illness or surgical operation?" name="seriousIllness" value={medical.seriousIllness} onChange={handleMedicalChange} subField="If so, when and why?" subName="seriousIllnessDetails" subValue={medical.seriousIllnessDetails} />
                <YesNoField label="4. Have you ever been hospitalized?" name="hospitalized" value={medical.hospitalized} onChange={handleMedicalChange} subField="If so, when and why?" subName="hospitalizedDetails" subValue={medical.hospitalizedDetails} />
                <YesNoField label="5. Are you taking any prescription / non-prescription medication?" name="takingMedication" value={medical.takingMedication} onChange={handleMedicalChange} subField="If so, please specify" subName="medicationDetails" subValue={medical.medicationDetails} />
                <YesNoField label="6. Do you use tobacco products?" name="useTobacco" value={medical.useTobacco} onChange={handleMedicalChange} />
                <YesNoField label="7. Do you use alcohol, cocaine or other dangerous drugs?" name="useAlcoholDrugs" value={medical.useAlcoholDrugs} onChange={handleMedicalChange} />

                <div className="np-subheading">8. Are you allergic to any of the following?</div>
                <div className="np-chip-grid">
                  {ALLERGY_OPTIONS.map(({ name, label }) => (
                    <label key={name} className="np-chip"><input type="checkbox" name={name} checked={medical[name]} onChange={handleMedicalChange} />{label}</label>
                  ))}
                </div>
                <div className="np-grid np-grid-2 np-grid-spaced">
                  <Field label="Other Allergies">
                    <input name="allergyOthers" placeholder="Specify other allergies" value={medical.allergyOthers} onChange={handleMedicalChange} />
                  </Field>
                  <Field label="9. Bleeding Time" required>
                    <input name="bleedingTime" placeholder="Bleeding time" value={medical.bleedingTime} onChange={handleMedicalChange} />
                  </Field>
                </div>
              </Section>

              {isFemale && (
                <Section icon="bi-gender-female" title="For Women Only" tone="purple">
                  <YesNoField label="Are you pregnant?" name="isPregnant" value={medical.isPregnant} onChange={handleMedicalChange} />
                  <YesNoField label="Are you nursing?" name="isNursing" value={medical.isNursing} onChange={handleMedicalChange} />
                  <YesNoField label="Are you taking birth control pills?" name="takingBirthControl" value={medical.takingBirthControl} onChange={handleMedicalChange} />
                </Section>
              )}

              <Section icon="bi-heart-pulse" title="10. Do you have or have you had any of the following?">
                <div className="np-chip-grid np-chip-grid-wide">
                  {MEDICAL_CONDITIONS.map((condition) => (
                    <label key={condition} className="np-chip"><input type="checkbox" checked={medical.conditions.includes(condition)} onChange={() => toggleListItem("conditions", condition)} />{condition}</label>
                  ))}
                </div>
              </Section>

              <Section icon="bi-journal-medical" title="Other Medical Information" tone="purple">
                <div className="np-grid np-grid-2">
                  {OTHER_MEDICAL_FIELDS.map(({ label, name }) => (
                    <Field key={name} label={label}>
                      <input name={name} placeholder={label} value={medical[name]} onChange={handleMedicalChange} />
                    </Field>
                  ))}
                </div>
              </Section>
            </div>
          )}

          {validationError && <div className="np-error"><i className="bi bi-exclamation-triangle"></i>{validationError}</div>}

          <div className="np-actions">
            {step === 0
              ? <button type="button" className="np-btn-secondary" onClick={handleClear}><i className="bi bi-x-circle"></i>Clear Form</button>
              : <button type="button" className="np-btn-secondary" onClick={goPrev}><i className="bi bi-arrow-left"></i>Back</button>}

            {step === 2
              ? <button type="button" className="np-btn-primary" onClick={handleSubmit} disabled={saving}><i className="bi bi-check2-circle"></i>{saving ? "Saving..." : "Save Patient"}</button>
              : <button type="button" className="np-btn-primary" onClick={goNext}>Next<i className="bi bi-arrow-right"></i></button>}
          </div>
        </div>
      </div>

      {showCamera && (
        <div className="np-camera-overlay" onClick={(e) => { if (e.target === e.currentTarget) closeCamera(); }}>
          <div className="np-camera-modal">
            <video ref={videoRef} autoPlay playsInline />
            <div className="np-camera-actions">
              <button type="button" className="np-btn-secondary" onClick={closeCamera}>Cancel</button>
              <button type="button" className="np-btn-primary" onClick={capturePhoto}><i className="bi bi-camera"></i>Take Photo</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default NewPatient;