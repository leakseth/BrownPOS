function Select({
  label,
  name,
  value,
  onChange,
  options = [],
  placeholder = "Select",
  error = "",
  helperText = "",
  required = false,
  className = "",
  ...props
}) {
  return (
    <label className={`block text-sm ${className}`}>
      {label && (
        <span className="mb-1.5 block text-xs font-semibold text-slate-700">
          {label} {required && <span className="text-red-600" aria-hidden="true">*</span>}
        </span>
      )}
      <select
        name={name}
        value={value}
        onChange={onChange}
        className={`h-10 w-full rounded-xl border px-3 text-sm text-slate-900 transition focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:bg-slate-100 ${
          error
            ? "border-red-300 bg-red-50 focus:border-red-400 focus:ring-red-200/70"
            : "border-slate-300 bg-white focus:border-brownpos-500 focus:ring-brownpos-200/70"
        }`}
        {...props}
      >
        <option value="">{placeholder}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
      {!error && helperText && <p className="mt-1 text-xs text-slate-500">{helperText}</p>}
    </label>
  );
}

export default Select;
