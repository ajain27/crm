import { X } from "lucide-react";
import { formatDate } from "../../../utils/utils";
import { CALENDAR_TEXT } from "../../../constants/strings";

export function EventDetailsModal({ event, onClose }) {
  if (!event) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-content event-details-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h3>{event.title}</h3>
          <button className="ghost-btn" onClick={onClose}>
            <X size={20} />
          </button>
        </div>
        <div className="event-details">
          {event.type === "lead" && (
            <>
              <div className="detail-row">
                <span className="detail-label">{CALENDAR_TEXT.type}</span>
                <span className="detail-value">
                  {CALENDAR_TEXT.leadFollowUp}
                </span>
              </div>
              <div className="detail-row">
                <span className="detail-label">{CALENDAR_TEXT.date}</span>
                <span className="detail-value">{formatDate(event.date)}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">{CALENDAR_TEXT.source}</span>
                <span className="detail-value">{event.source}</span>
              </div>
            </>
          )}
          {event.type === "deal" && (
            <>
              <div className="detail-row">
                <span className="detail-label">{CALENDAR_TEXT.type}</span>
                <span className="detail-value">{CALENDAR_TEXT.dealClosed}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">{CALENDAR_TEXT.date}</span>
                <span className="detail-value">{formatDate(event.date)}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">{CALENDAR_TEXT.source}</span>
                <span className="detail-value">{event.source}</span>
              </div>
            </>
          )}
          {event.type === "google-calendar" && (
            <>
              <div className="detail-row">
                <span className="detail-label">{CALENDAR_TEXT.type}</span>
                <span className="detail-value">
                  {CALENDAR_TEXT.googleCalendar}
                </span>
              </div>
              <div className="detail-row">
                <span className="detail-label">{CALENDAR_TEXT.time}</span>
                <span className="detail-value">
                  {new Date(event.date).toLocaleString("en-US", {
                    month: "short",
                    day: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </div>
              {event.description && (
                <div className="detail-row">
                  <span className="detail-label">
                    {CALENDAR_TEXT.description}
                  </span>
                  <span className="detail-value">{event.description}</span>
                </div>
              )}
              <div className="detail-row">
                <span className="detail-label">{CALENDAR_TEXT.source}</span>
                <span className="detail-value">{event.source}</span>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
