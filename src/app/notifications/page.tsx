import { featureById } from "@/lib/instagram/features";

export default function NotificationsPage() {
  const f = featureById("notifications.own_account");
  return (
    <section>
      <h1 className="page-title">Notifications</h1>
      <div className="empty">
        <p>No notifications.</p>
        <p className="fineprint">
          Instagram notifications for a connected professional account are {f?.status}: {f?.conditions.join("; ")}.
          Activity from other accounts is not available through the official API.
        </p>
      </div>
    </section>
  );
}
