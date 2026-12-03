import { X } from "lucide-react";

const formatValue = (value) => {
  if (value === null || value === undefined || value === "") return "Not available";
  if (value instanceof Date) return value.toLocaleString();
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}T/.test(value)) {
    return new Date(value).toLocaleString();
  }
  if (typeof value === "object") return JSON.stringify(value, null, 2);
  return String(value);
};

const DetailRow = ({ label, value, preformatted = false }) => (
  <div className="rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-900">
    <dt className="text-[10px] font-black uppercase tracking-widest text-slate-400">{label}</dt>
    <dd className={`mt-1 text-sm font-bold text-slate-700 dark:text-slate-200 ${preformatted ? "whitespace-pre-wrap font-mono text-xs" : ""}`}>
      {formatValue(value)}
    </dd>
  </div>
);

const flattenMetadata = (metadata = {}) =>
  Object.entries(metadata).flatMap(([key, value]) => {
    if (value && typeof value === "object" && !Array.isArray(value)) {
      return Object.entries(value).map(([childKey, childValue]) => [`${key}.${childKey}`, childValue]);
    }
    return [[key, value]];
  });

const NotificationDetailPanel = ({ notification, onClose }) => {
  if (!notification) return null;

  const sender = notification.sentBy?.name
    ? `${notification.sentBy.name}${notification.sentBy.role ? ` (${notification.sentBy.role})` : ""}`
    : notification.sentBy || "System";
  const recipient = notification.recipient?.name
    ? `${notification.recipient.name}${notification.recipient.email ? ` <${notification.recipient.email}>` : ""}`
    : notification.recipient || notification.audience;
  const readBy = notification.readBy?.length ? `${notification.readBy.length} user(s)` : "No readers recorded";
  const metadataRows = flattenMetadata(notification.metadata || {});

  return (
    <div className="fixed right-5 top-20 z-50 max-h-[calc(100vh-6rem)] w-[min(34rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-900/20 dark:border-slate-800 dark:bg-slate-950">
      <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4 dark:border-slate-800">
        <div>
          <p className="text-[10px] font-black uppercase tracking-widest text-brand-blue">{notification.type || "Notification"}</p>
          <h3 className="mt-1 text-lg font-black leading-snug text-slate-900 dark:text-slate-100">{notification.title}</h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-900 dark:hover:text-slate-100"
          aria-label="Close notification"
        >
          <X size={18} />
        </button>
      </div>

      <div className="max-h-[calc(100vh-13rem)] space-y-5 overflow-y-auto px-5 py-5">
        <section>
          <h4 className="mb-2 text-xs font-black uppercase tracking-widest text-slate-400">Message</h4>
          <p className="whitespace-pre-wrap rounded-2xl border border-slate-100 bg-white p-4 text-sm font-semibold leading-6 text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200">
            {notification.message}
          </p>
        </section>

        <section>
          <h4 className="mb-2 text-xs font-black uppercase tracking-widest text-slate-400">Delivery Details</h4>
          <dl className="grid gap-3 sm:grid-cols-2">
            <DetailRow label="Audience" value={notification.audience} />
            <DetailRow label="Status" value={notification.deliveryStatus} />
            <DetailRow label="Sender" value={sender} />
            <DetailRow label="Recipient" value={recipient} />
            <DetailRow label="Created" value={notification.createdAt} />
            <DetailRow label="Sent" value={notification.sentAt} />
            <DetailRow label="Scheduled" value={notification.scheduledAt} />
            <DetailRow label="Read By" value={readBy} />
          </dl>
        </section>

        {(notification.relatedEntity?.type || notification.relatedEntity?.id) && (
          <section>
            <h4 className="mb-2 text-xs font-black uppercase tracking-widest text-slate-400">Related Record</h4>
            <dl className="grid gap-3 sm:grid-cols-2">
              <DetailRow label="Entity Type" value={notification.relatedEntity?.type} />
              <DetailRow label="Entity ID" value={notification.relatedEntity?.id} />
            </dl>
          </section>
        )}

        {metadataRows.length > 0 && (
          <section>
            <h4 className="mb-2 text-xs font-black uppercase tracking-widest text-slate-400">Additional Information</h4>
            <dl className="grid gap-3">
              {metadataRows.map(([key, value]) => (
                <DetailRow key={key} label={key.replace(/([A-Z])/g, " $1")} value={value} preformatted={typeof value === "object"} />
              ))}
            </dl>
          </section>
        )}

        <section>
          <h4 className="mb-2 text-xs font-black uppercase tracking-widest text-slate-400">System Record</h4>
          <dl className="grid gap-3 sm:grid-cols-2">
            <DetailRow label="Notification ID" value={notification._id} />
            <DetailRow label="Updated" value={notification.updatedAt} />
          </dl>
        </section>
      </div>
    </div>
  );
};

export default NotificationDetailPanel;
