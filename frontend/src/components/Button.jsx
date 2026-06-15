function Button({
  type = "button",
  variant = "primary",
  size = "md",
  className = "",
  disabled = false,
  children,
  ...props
}) {
  const baseClass =
    "inline-flex items-center justify-center rounded-md font-medium transition focus:outline-none focus:ring-2 focus:ring-brownpos-300 disabled:cursor-not-allowed disabled:opacity-50";

  const variantClass = {
    primary: "bg-brownpos-600 text-white hover:bg-brownpos-700",
    secondary: "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50",
    dark: "bg-ink text-white hover:bg-black",
    danger: "bg-red-600 text-white hover:bg-red-700",
    ghost: "text-slate-700 hover:bg-slate-100"
  }[variant];

  const sizeClass = {
    sm: "px-3 py-1.5 text-xs",
    md: "px-4 py-2 text-sm",
    lg: "px-5 py-2.5 text-sm"
  }[size];

  return (
    <button
      type={type}
      disabled={disabled}
      className={`${baseClass} ${variantClass} ${sizeClass} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export default Button;

