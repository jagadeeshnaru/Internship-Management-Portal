const Toast = ({ message, type = "info" }) => {
  if (!message) return null;
  const tone = type === "error" ? "border-red-200 bg-red-50 text-red-700" : "border-blue-200 bg-blue-50 text-brand-blue";
  return <div className={`rounded-md border px-4 py-3 text-sm font-medium ${tone}`}>{message}</div>;
};

export default Toast;

