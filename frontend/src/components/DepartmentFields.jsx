// Department → Major / Non-Major → major area, shared by Register, Apply and Profile.
export default function DepartmentFields({ departments, value, onChange, errors = {}, disabled = false }) {
  const faculties = [...new Set(departments.map((d) => d.faculty))];
  const dept = departments.find((d) => d.code === value.department_code);
  const set = (k, v) => onChange({ ...value, [k]: v, ...(k === "department_code" ? { major_area: "" } : {}) });
  return (
    <>
      <div className="field">
        <label htmlFor="department">Department <span className="req">*</span></label>
        <select id="department" value={value.department_code} disabled={disabled} aria-invalid={!!errors.department_code}
          onChange={(e) => set("department_code", e.target.value)} required>
          <option value="">Select your department</option>
          {faculties.map((f) => (
            <optgroup key={f} label={f}>
              {departments.filter((d) => d.faculty === f).map((d) => <option key={d.code} value={d.code}>{d.name}</option>)}
            </optgroup>
          ))}
        </select>
        {errors.department_code && <div className="field-error">{errors.department_code}</div>}
      </div>
      <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }} disabled={disabled}>
        <legend className="label">Major or Non-Major <span className="req">*</span></legend>
        <div className="choice-group">
          <label className="choice"><input type="radio" name="major_type" value="MAJOR" checked={value.major_type === "MAJOR"} onChange={() => set("major_type", "MAJOR")} /> Major</label>
          <label className="choice"><input type="radio" name="major_type" value="NON_MAJOR" checked={value.major_type === "NON_MAJOR"} onChange={() => onChange({ ...value, major_type: "NON_MAJOR", major_area: "" })} /> Non-Major</label>
        </div>
        {errors.major_type && <div className="field-error">{errors.major_type}</div>}
      </fieldset>
      {value.major_type === "MAJOR" && (
        <div className="field">
          <label htmlFor="major_area">Major area <span className="req">*</span></label>
          {dept?.majors?.length ? (
            <select id="major_area" value={value.major_area} disabled={disabled} onChange={(e) => set("major_area", e.target.value)} aria-invalid={!!errors.major_area}>
              <option value="">Select your major</option>
              {dept.majors.map((m) => <option key={m}>{m}</option>)}
            </select>
          ) : (
            <input id="major_area" type="text" maxLength={80} value={value.major_area} disabled={disabled} placeholder="e.g. Power Engineering"
              onChange={(e) => set("major_area", e.target.value)} aria-invalid={!!errors.major_area} />
          )}
          {errors.major_area && <div className="field-error">{errors.major_area}</div>}
        </div>
      )}
    </>
  );
}
