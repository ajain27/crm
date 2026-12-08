import { COL } from "./admin.js";
import {
  dateInZone,
  isoInZone,
  spokenTime,
  zonedParts,
  zonedTimeToUtc,
} from "./time.js";

// Acquisitions appointment slots: weekdays within business hours in the
// business time zone, at least `apptLeadHours` from now, minus the slots
// already booked in appointments/.

export function candidateSlots(config, now = new Date()) {
  const tz = config.timezone;
  const earliest = now.getTime() + config.apptLeadHours * 3600 * 1000;
  const slots = [];
  const today = zonedParts(now, tz);
  for (let d = 0; d <= config.apptDaysAhead; d++) {
    // Noon of each day, to find that day's date and weekday in the zone.
    const noon = zonedTimeToUtc(
      { year: today.year, month: today.month, day: today.day + d, hour: 12, minute: 0 },
      tz,
    );
    const day = zonedParts(noon, tz);
    if (day.weekday === 0 || day.weekday === 6) continue;
    for (
      let m = config.apptStartHour * 60;
      m + config.apptSlotMinutes <= config.apptEndHour * 60;
      m += config.apptSlotMinutes
    ) {
      const start = zonedTimeToUtc(
        { year: day.year, month: day.month, day: day.day, hour: Math.floor(m / 60), minute: m % 60 },
        tz,
      );
      if (start.getTime() >= earliest) slots.push(start);
    }
  }
  return slots;
}

export const slotId = (ownerUserId, start) =>
  `slot_${ownerUserId}_${start.toISOString()}`;

async function bookedStarts(db, ownerUserId) {
  const snap = await db
    .collection(COL.appointments)
    .where("userId", "==", ownerUserId)
    .get();
  return new Set(
    snap.docs
      .map((d) => d.data())
      .filter((a) => a.type === "appointment" && a.status === "confirmed")
      .map((a) => new Date(a.startAt).toISOString()),
  );
}

export async function availableSlots(db, config, ownerUserId, limit = 6) {
  const booked = await bookedStarts(db, ownerUserId);
  return candidateSlots(config)
    .filter((s) => !booked.has(s.toISOString()))
    .slice(0, limit)
    .map((s) => ({
      start_at: isoInZone(s, config.timezone),
      label: spokenTime(s, config.timezone),
    }));
}

// Books `startAt` if it's a real slot that's still free. The slot's own
// document is created in a transaction, so two callers can't take the same
// time.
export async function bookSlot(db, config, { ownerUserId, startAt, lead, call, appointmentType }) {
  const start = new Date(startAt);
  if (Number.isNaN(start.getTime()))
    return { booked: false, reason: "start_at is not a valid date/time." };
  const valid = candidateSlots(config).some(
    (s) => s.getTime() === start.getTime(),
  );
  if (!valid)
    return {
      booked: false,
      reason: "That time isn't an available slot. Offer the slots from get_available_appointment_slots.",
    };

  const ref = db.collection(COL.appointments).doc(slotId(ownerUserId, start));
  const appointment = {
    id: ref.id,
    type: "appointment",
    appointmentType: appointmentType || "acquisitions_call",
    status: "confirmed",
    userId: ownerUserId,
    leadId: lead.id,
    sellerName: [lead.firstName, lead.lastName].filter(Boolean).join(" ") || lead.sellerName || "",
    phone: lead.phone || "",
    address: lead.address || "",
    startAt: start.toISOString(),
    timezone: config.timezone,
    callRef: call.id,
    source: "ai_voice_agent",
    createdAt: new Date().toISOString(),
  };
  try {
    await db.runTransaction(async (tx) => {
      const existing = await tx.get(ref);
      if (existing.exists && existing.data().status === "confirmed") {
        throw new Error("taken");
      }
      tx.set(ref, appointment);
    });
  } catch (err) {
    if (err.message === "taken")
      return { booked: false, reason: "That slot was just taken. Offer another time." };
    throw err;
  }
  // Shows on the CRM's Follow-Up Calendar.
  await db
    .collection(COL.leads)
    .doc(lead.id)
    .update({ followUpDate: dateInZone(start, config.timezone) });
  return {
    booked: true,
    appointment,
    label: spokenTime(start, config.timezone),
  };
}
