// Draws ONE form field: a label, an input, and Django's error message under it.
// It lives in its own file so Register and the tool form can both use it.
// "type = 'text'" and "required = true" are default values, used if not passed in.
export default function Field({ label, name, form, errors, onChange, type = "text", placeholder, required = true }) {
  return (
    <div className="field">
      <label>{label}</label>
      {/* form[name] looks up a property using a variable: if name is "price",
          it means form.price. */}
      <input
        name={name} type={type} value={form[name]} onChange={onChange}
        placeholder={placeholder} required={required}
      />
      {/* If Django sent an error for this field, show its first message in red */}
      {errors[name] && <p className="error">{errors[name][0]}</p>}
    </div>
  );
}