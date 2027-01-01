import { CalendarDay } from "./CalendarDay";
import { CALENDAR_TEXT } from "../../../constants/strings";

export function CalendarGrid({
  currentMonth,
  currentYear,
  followUpsByDate,
  onEventClick,
  onMoreClick,
}) {
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const firstDayOfMonth = new Date(currentYear, currentMonth, 1).getDay();

  const days = [];
  for (let i = 0; i < firstDayOfMonth; i++) {
    days.push(null);
  }
  for (let i = 1; i <= daysInMonth; i++) {
    days.push(i);
  }

  const today = new Date();
  const isCurrentMonth =
    today.getMonth() === currentMonth && today.getFullYear() === currentYear;

  return (
    <div className="calendar-grid">
      <div className="weekday-header">{CALENDAR_TEXT.sun}</div>
      <div className="weekday-header">{CALENDAR_TEXT.mon}</div>
      <div className="weekday-header">{CALENDAR_TEXT.tue}</div>
      <div className="weekday-header">{CALENDAR_TEXT.wed}</div>
      <div className="weekday-header">{CALENDAR_TEXT.thu}</div>
      <div className="weekday-header">{CALENDAR_TEXT.fri}</div>
      <div className="weekday-header">{CALENDAR_TEXT.sat}</div>

      {days.map((day, index) => {
        const isToday = isCurrentMonth && day === today.getDate();
        return (
          <CalendarDay
            key={index}
            day={day}
            isToday={isToday}
            followUps={followUpsByDate[day]}
            onEventClick={onEventClick}
            onMoreClick={onMoreClick}
          />
        );
      })}
    </div>
  );
}
