import { useEffect, useMemo, useState } from "react";
import {
  Bell,
  Calendar,
  CalendarClock,
  Check,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import Modal from "../../modal/Modal";
import ModalActions, { ActionButton } from "../../elements/ModalActions";
import {
  deleteReminderById,
  fetchReminders,
  saveReminder,
} from "../../../firebase/remindersStore";
import "./DashboardReminders.css";
import { CRM_TEXT } from "../../../constants/strings";

function getLocalTodayKey() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatReminderDate(dateKey) {
  const parts = String(dateKey || "")
    .split("-")
    .map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateKey;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function dateToKey(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function addDaysKey(offsetDays) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return dateToKey(d);
}

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

function InlineCalendar({ value, todayKey, onChange }) {
  const initial = value ? value.split("-").map(Number) : null;
  const [viewYear, setViewYear] = useState(
    initial?.[0] || new Date().getFullYear(),
  );
  const [viewMonth, setViewMonth] = useState(
    initial ? initial[1] - 1 : new Date().getMonth(),
  );

  const monthLabel = new Date(viewYear, viewMonth, 1).toLocaleDateString(
    "en-US",
    { month: "long", year: "numeric" },
  );

  const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  const cells = [];
  for (let i = 0; i < firstDayOfWeek; i += 1) cells.push(null);
  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push(dateToKey(new Date(viewYear, viewMonth, day)));
  }

  function prevMonth() {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function nextMonth() {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  function pickQuick(key) {
    onChange(key);
    const [y, m] = key.split("-").map(Number);
    setViewYear(y);
    setViewMonth(m - 1);
  }

  return (
    <div className="dash-cal">
      <div className="dash-cal-quick">
        <button
          type="button"
          className={`dash-cal-pill${value === todayKey ? " is-active" : ""}`}
          onClick={() => pickQuick(todayKey)}
        >
          {CRM_TEXT.today}
        </button>
        <button
          type="button"
          className={`dash-cal-pill${value === addDaysKey(1) ? " is-active" : ""}`}
          onClick={() => pickQuick(addDaysKey(1))}
        >
          {CRM_TEXT.tomorrow}
        </button>
        <button
          type="button"
          className={`dash-cal-pill${value === addDaysKey(7) ? " is-active" : ""}`}
          onClick={() => pickQuick(addDaysKey(7))}
        >
          {CRM_TEXT.nextWeek}
        </button>
      </div>

      <div className="dash-cal-head">
        <button
          type="button"
          className="dash-cal-nav"
          onClick={prevMonth}
          aria-label={CRM_TEXT.previousMonth}
        >
          <ChevronLeft size={15} />
        </button>
        <strong className="dash-cal-month">{monthLabel}</strong>
        <button
          type="button"
          className="dash-cal-nav"
          onClick={nextMonth}
          aria-label={CRM_TEXT.nextMonth}
        >
          <ChevronRight size={15} />
        </button>
      </div>

      <div className="dash-cal-grid">
        {WEEKDAYS.map((wd) => (
          <span key={wd} className="dash-cal-weekday">
            {wd}
          </span>
        ))}
        {cells.map((key, idx) =>
          key ? (
            <button
              key={key}
              type="button"
              onClick={() => onChange(key)}
              aria-label={formatReminderDate(key)}
              aria-pressed={value === key}
              className={`dash-cal-day${
                value === key ? " is-selected" : ""
              }${key === todayKey ? " is-today" : ""}`}
            >
              {Number(key.slice(8))}
            </button>
          ) : (
            <span key={`empty-${idx}`} />
          ),
        )}
      </div>
    </div>
  );
}

export default function DashboardReminders({ currentUser }) {
  const [reminders, setReminders] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  // The reminder being edited in the window; null when adding one.
  const [editing, setEditing] = useState(null);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const [text, setText] = useState("");
  const [date, setDate] = useState(getLocalTodayKey);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  // Loading, Done and delete problems show on the bar; `error` is the form's.
  const [barError, setBarError] = useState("");

  const todayKey = getLocalTodayKey();

  useEffect(() => {
    let alive = true;
    fetchReminders(currentUser?.id)
      .then((rows) => {
        if (alive) setReminders(rows);
      })
      .catch(() => {
        if (alive) setBarError(CRM_TEXT.couldntLoadYourRemindersCheckYour);
      });
    return () => {
      alive = false;
    };
  }, [currentUser?.id]);

  // Active reminders due today or overdue are highlighted prominently at the top.
  const dueReminders = useMemo(
    () =>
      reminders
        .filter((r) => !r.done && r.date && r.date <= todayKey)
        .sort((a, b) => a.date.localeCompare(b.date)),
    [reminders, todayKey],
  );

  const upcomingReminders = useMemo(
    () =>
      reminders
        .filter((r) => !r.done && r.date && r.date > todayKey)
        .sort((a, b) => a.date.localeCompare(b.date)),
    [reminders, todayKey],
  );

  // Opens the window to edit `reminder`, or empty to add one.
  function openForm(reminder = null) {
    setEditing(reminder);
    setText(reminder?.text || "");
    setDate(reminder?.date || getLocalTodayKey());
    setNotes(reminder?.notes || "");
    setError("");
    setCalendarOpen(false);
    setModalOpen(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    if (!text.trim()) {
      setError(CRM_TEXT.pleaseEnterWhatYouWantTo);
      return;
    }
    if (!date) {
      setError(CRM_TEXT.pleaseChooseADate);
      return;
    }
    setSaving(true);
    setError("");
    try {
      const saved = await saveReminder({
        ...(editing || { userId: currentUser?.id || "", done: false }),
        text: text.trim(),
        date,
        notes: notes.trim(),
      });
      setReminders((prev) =>
        editing
          ? prev.map((r) => (r.id === saved.id ? saved : r))
          : [saved, ...prev],
      );
      setCalendarOpen(false);
      setModalOpen(false);
    } catch (err) {
      setError(err.message || CRM_TEXT.couldNotSaveReminder);
    } finally {
      setSaving(false);
    }
  }

  async function handleComplete(reminder) {
    const updated = { ...reminder, done: true };
    setBarError("");
    try {
      await saveReminder(updated);
    } catch {
      setBarError(CRM_TEXT.couldntMarkAsDoneTryAgain(reminder.text));
      return;
    }
    setReminders((prev) =>
      prev.map((r) => (r.id === reminder.id ? updated : r)),
    );
  }

  async function handleDelete(reminder) {
    setBarError("");
    try {
      await deleteReminderById(reminder.id);
    } catch {
      setBarError(CRM_TEXT.couldntDeleteTryAgain(reminder.text));
      return;
    }
    setReminders((prev) => prev.filter((r) => r.id !== reminder.id));
  }

  return (
    <div className="dash-rem-root">
      {dueReminders.length > 0 && (
        <div
          className="dash-rem-alerts"
          role="region"
          aria-label={CRM_TEXT.dueReminders}
        >
          {dueReminders.map((r) => {
            const isOverdue = r.date < todayKey;
            return (
              <div
                key={r.id}
                className={`dash-rem-alert${isOverdue ? " is-overdue" : ""}`}
              >
                <div className="dash-rem-alert-main">
                  <Bell size={18} className="dash-rem-alert-icon" />
                  <div className="dash-rem-alert-text">
                    <div className="dash-rem-alert-head">
                      <span className="dash-rem-badge">
                        {isOverdue
                          ? CRM_TEXT.overdueReminder
                          : CRM_TEXT.reminderToday}
                      </span>
                      <span className="dash-rem-alert-sub">
                        {formatReminderDate(r.date)}
                      </span>
                    </div>
                    <strong className="dash-rem-alert-title">{r.text}</strong>
                    {r.notes && (
                      <span className="dash-rem-alert-sub">{r.notes}</span>
                    )}
                  </div>
                </div>
                <div className="dash-rem-alert-actions">
                  <button
                    type="button"
                    className="dash-rem-btn dash-rem-btn--done"
                    onClick={() => handleComplete(r)}
                  >
                    <Check size={14} />
                    {CRM_TEXT.done}
                  </button>
                  <button
                    type="button"
                    className="dash-rem-icon-btn dash-rem-icon-btn--edit"
                    onClick={() => openForm(r)}
                    aria-label={CRM_TEXT.editReminder(r.text)}
                    title={CRM_TEXT.editReminder2}
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    type="button"
                    className="dash-rem-icon-btn"
                    onClick={() => handleDelete(r)}
                    aria-label={CRM_TEXT.deleteReminder(r.text)}
                    title={CRM_TEXT.deleteReminder2}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="dash-rem-bar">
        <div className="dash-rem-bar-left">
          <Bell size={17} className="dash-rem-bar-icon" />
          <div className="dash-rem-bar-copy">
            <strong>{CRM_TEXT.reminders}</strong>
            <span>
              {dueReminders.length > 0
                ? CRM_TEXT.dueToday(
                    dueReminders.length,
                    upcomingReminders.length
                      ? CRM_TEXT.upcoming(upcomingReminders.length)
                      : "",
                  )
                : upcomingReminders.length > 0
                  ? CRM_TEXT.upcomingScheduled(upcomingReminders.length)
                  : CRM_TEXT.stayOnTopOfFollowUps}
            </span>
          </div>
        </div>
        <div className="dash-rem-bar-actions">
          {upcomingReminders.length > 0 && (
            <button
              type="button"
              className="dash-rem-btn"
              onClick={() => setListOpen((v) => !v)}
            >
              <CalendarClock size={15} />
              {CRM_TEXT.upcomingReminders}
              {upcomingReminders.length})
            </button>
          )}
          <button
            type="button"
            className="primary-btn dash-rem-add-btn"
            onClick={() => openForm()}
          >
            <Plus size={16} />
            {CRM_TEXT.addReminder}
          </button>
        </div>
      </div>

      {barError && (
        <p className="dash-rem-error" role="alert">
          {barError}
        </p>
      )}

      {listOpen && upcomingReminders.length > 0 && (
        <div className="dash-rem-list">
          {upcomingReminders.map((r) => (
            <div key={r.id} className="dash-rem-item">
              <div className="dash-rem-item-info">
                <strong>{r.text}</strong>
                <span className="dash-rem-item-meta">
                  <CalendarClock size={12} />
                  {formatReminderDate(r.date)}
                  {r.notes ? ` · ${r.notes}` : ""}
                </span>
              </div>
              <div className="dash-rem-item-actions">
                <button
                  type="button"
                  className="dash-rem-icon-btn dash-rem-icon-btn--edit"
                  onClick={() => openForm(r)}
                  aria-label={CRM_TEXT.editReminder(r.text)}
                  title={CRM_TEXT.editReminder2}
                >
                  <Pencil size={14} />
                </button>
                <button
                  type="button"
                  className="dash-rem-icon-btn"
                  onClick={() => handleDelete(r)}
                  aria-label={CRM_TEXT.deleteReminder(r.text)}
                  title={CRM_TEXT.deleteReminder2}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <Modal
          isOpen
          title={editing ? CRM_TEXT.editReminder3 : CRM_TEXT.addReminder}
          onClose={() => {
            setCalendarOpen(false);
            setModalOpen(false);
          }}
          className="dash-rem-modal"
          style={{
            width: "min(480px, 94vw)",
            maxWidth: "min(480px, 94vw)",
            height: "auto",
          }}
          actions={
            <ModalActions
              end={
                <>
                  <ActionButton
                    label={CRM_TEXT.cancel}
                    onClick={() => {
                      setCalendarOpen(false);
                      setModalOpen(false);
                    }}
                  />
                  <ActionButton
                    type="submit"
                    form="dash-rem-form"
                    tone="primary"
                    label={
                      saving
                        ? CRM_TEXT.saving
                        : editing
                          ? CRM_TEXT.saveChanges
                          : CRM_TEXT.saveReminder
                    }
                    busy={saving}
                    disabled={saving}
                  />
                </>
              }
            />
          }
        >
          <form
            id="dash-rem-form"
            className="dash-rem-form"
            onSubmit={handleSave}
          >
            <label className="dash-rem-field">
              <span>{CRM_TEXT.reminder}</span>
              <input
                required
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={CRM_TEXT.eGCallJohnSmithAbout}
              />
            </label>
            <div className="dash-rem-field dash-cal-wrap">
              <span>{CRM_TEXT.date}</span>
              <button
                type="button"
                className={`dash-cal-trigger${calendarOpen ? " is-open" : ""}`}
                onClick={() => setCalendarOpen((v) => !v)}
                aria-expanded={calendarOpen}
                aria-label={CRM_TEXT.pickReminderDate}
              >
                <span>{formatReminderDate(date)}</span>
                <Calendar size={16} className="dash-cal-trigger-icon" />
              </button>
              {calendarOpen && (
                <div className="dash-cal-popover">
                  <InlineCalendar
                    value={date}
                    todayKey={todayKey}
                    onChange={(nextKey) => {
                      setDate(nextKey);
                      setCalendarOpen(false);
                    }}
                  />
                </div>
              )}
            </div>
            <label className="dash-rem-field">
              <span>{CRM_TEXT.notesOptional}</span>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={CRM_TEXT.extraDetailsPhoneNumberOrProperty}
              />
            </label>
            {error && <p className="dash-rem-error">{error}</p>}
          </form>
        </Modal>
      )}
    </div>
  );
}
