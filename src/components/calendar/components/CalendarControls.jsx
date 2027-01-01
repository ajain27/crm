import { ChevronLeft, ChevronRight } from "lucide-react";
import { CALENDAR_TEXT } from "../../../constants/strings";

export function CalendarControls({ monthName, onPrevMonth, onNextMonth }) {
  return (
    <div className="calendar-controls">
      <button
        className="ghost-btn"
        onClick={onPrevMonth}
        aria-label={CALENDAR_TEXT.previousMonth}
      >
        <ChevronLeft size={18} />
      </button>
      <h3>{monthName}</h3>
      <button
        className="ghost-btn"
        onClick={onNextMonth}
        aria-label={CALENDAR_TEXT.nextMonth}
      >
        <ChevronRight size={18} />
      </button>
    </div>
  );
}
