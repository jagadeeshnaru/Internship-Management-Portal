const FormField = ({ label, name, error, children }) => {
  return (
    <label className="block" htmlFor={name}>
      <span className="mm-label">{label}</span>
      <div className="mt-2">{children}</div>
      {error ? <p className="mt-1 text-sm text-red-600">{error}</p> : null}
    </label>
  );
};

export default FormField;
