import { COL, audit } from "./admin.js";
import {
  applyLeadUpdate,
  money,
  motivationOption,
  occupantOption,
  urgencyOption,
} from "./crm.js";
import { deleteConversation } from "./elevenlabs.js";
import { notifyTeam } from "./notify.js";
import { validateScore } from "./scoring.js";
import { hotLeadEmail, suppressNumber } from "./tools.js";
import { onQueuedCallEnded } from "./queue.js";

// Firestore documents max out at 1 MB; a long call's transcript is far
// smaller, but cap it to be safe.
const MAX_TRANSCRIPT_CHARS = 200000;

export function transcriptText(transcript = []) {
  return transcript
    .filter((t) => t?.message)
    .map((t) => `${t.role === "agent" ? "Alex" : "Seller"}: ${t.message}`)
    .join("\n")
    .slice(0, MAX_TRANSCRIPT_CHARS);
}

// data_collection_results → { id: value }.
export function extractedValues(results = {}) {
  return Object.fromEntries(
    Object.entries(results || {}).map(([id, r]) => [id, r?.value ?? null]),
  );
}

async function findCall(db, data) {
  const ref = data?.conversation_initiation_client_data?.dynamic_variables?.call_ref;
  if (ref) {
    const snap = await db.collection(COL.calls).doc(String(ref)).get();
    if (snap.exists) return { id: snap.id, ...snap.data() };
  }
  if (data?.conversation_id) {
    const q = await db.collection(COL.calls).where("conversationId", "==", data.conversation_id).limit(1).get();
    if (!q.empty) return { id: q.docs[0].id, ...q.docs[0].data() };
  }
  return null;
}

function outcomeFor(x, call) {
  if (x.do_not_call_requested) return "do_not_call";
  if (x.in_voicemail) return "voicemail";
  if (call.appointmentBooked) return "appointment_booked";
  return x.call_outcome || "other";
}

export async function processPostCall(db, config, event) {
  const type = event?.type;
  const data = event?.data || {};
  const conversationId = data.conversation_id;
  if (!type || !conversationId) return { ignored: "missing type or conversation_id" };

  // Each delivery is processed once (ElevenLabs retries on errors).
  const markerRef = db.collection(COL.webhookEvents).doc(`${type}_${conversationId}`);
  if ((await markerRef.get()).exists) return { duplicate: true };

  const call = await findCall(db, data);
  if (!call) {
    console.warn("voice webhook: no call record for", conversationId);
    await markerRef.set({ type, conversationId, at: new Date().toISOString(), note: "no call record" });
    return { ignored: "no call record" };
  }
  const callRef = db.collection(COL.calls).doc(call.id);

  // Not answered (no answer, busy, failed) → the queue moves on.
  if (type === "call_initiation_failure") {
    const reason = data.failure_reason || data.metadata?.body?.reason || "Call could not be placed";
    await callRef.update({
      status: "failed",
      callStatus: "failed",
      outcome: "no_answer",
      failureReason: reason,
      endedAt: new Date().toISOString(),
      conversationId,
    });
    await markerRef.set({ type, conversationId, at: new Date().toISOString() });
    await onQueuedCallEnded(db, config, call, { failed: reason });
    return { ok: true, status: "failed" };
  }
  // Twilio detected voicemail and hung up → the queue moves on.
  if (type === "answering_machine_detection") {
    await callRef.update({
      status: "completed",
      callStatus: "voicemail",
      outcome: "voicemail",
      inVoicemail: true,
      endedAt: new Date().toISOString(),
      conversationId,
    });
    await markerRef.set({ type, conversationId, at: new Date().toISOString() });
    await onQueuedCallEnded(db, config, call, { voicemail: true });
    return { ok: true, status: "voicemail" };
  }
  if (type !== "post_call_transcription") {
    await markerRef.set({ type, conversationId, at: new Date().toISOString(), note: "ignored type" });
    return { ignored: type };
  }

  const analysis = data.analysis || {};
  const meta = data.metadata || {};
  const x = extractedValues(analysis.data_collection_results);
  const startedAt = meta.start_time_unix_secs ? new Date(meta.start_time_unix_secs * 1000).toISOString() : call.createdAt;
  const declined = Boolean(x.recording_declined || call.recordingDeclined);
  const outcome = outcomeFor(x, call);
  const summary = analysis.transcript_summary || "";

  const callUpdate = {
    conversationId,
    status: "completed",
    callStatus: data.status || "done",
    durationSeconds: meta.call_duration_secs ?? null,
    startedAt,
    endedAt: meta.call_duration_secs
      ? new Date(Date.parse(startedAt) + meta.call_duration_secs * 1000).toISOString()
      : new Date().toISOString(),
    cost: meta.cost ?? null,
    terminationReason: meta.termination_reason || "",
    callSummary: declined ? "Seller declined recording; transcript and audio were deleted." : summary,
    callSuccessful: analysis.call_successful || "",
    transcript: declined ? "" : transcriptText(data.transcript),
    sentiment: x.sentiment || "",
    inVoicemail: Boolean(x.in_voicemail),
    outcome,
    followupRequired: Boolean(x.followup_required || x.appointment_requested),
    extracted: declined ? {} : x,
    recordingDeclined: declined,
    hasAudio: !declined && Boolean(data.has_audio),
  };

  // Score from the live tool if the agent scored the lead; otherwise from
  // the post-call extraction. The backend recalculates either way.
  let score = null;
  if (call.leadScore == null && [x.motivation_score, x.timeline_score, x.price_score, x.property_score].some((v) => v != null)) {
    score = validateScore(x);
    Object.assign(callUpdate, {
      leadScore: score.total,
      leadTemperature: score.temperature,
      scoreBreakdown: score.components,
      recommendedAction: score.recommendedAction,
    });
  }
  await callRef.update(callUpdate);

  if (declined) {
    try {
      await deleteConversation(config, conversationId);
    } catch (err) {
      console.error("voice webhook: deleting declined-recording conversation failed:", err);
      await audit(db, { actor: "system", tool: "delete_conversation", callRef: call.id, error: err.message });
    }
  }

  // Do Not Call is enforced even if the live tool failed during the call.
  if (x.do_not_call_requested && call.customerPhone) {
    await suppressNumber(db, config, { phone: call.customerPhone, reason: "Seller asked not to be contacted (post-call review)", callRef: call.id });
  }

  const leadId = call.propertyId || call.leadId;
  if (leadId) {
    const leadRef = db.collection(COL.leads).doc(leadId);
    const leadSnap = await leadRef.get();
    if (leadSnap.exists) {
      const lead = leadSnap.data();
      // Extraction only fills gaps (same field policy as the live tools) and
      // only when this call is newer than the last one applied.
      const isNewest = !lead.aiVoice?.lastCallAt || startedAt >= lead.aiVoice.lastCallAt;
      if (isNewest && !declined && !x.in_voicemail) {
        await applyLeadUpdate(
          db,
          leadId,
          {
            askingPrice: money(x.asking_price),
            occupant: occupantOption(x.occupancy),
            sellingUrgency: urgencyOption(x.selling_timeline),
            sellerMotivation: motivationOption(x.motivation),
            "aiVoice.property.condition": x.property_condition || "",
            "aiVoice.property.motivation": x.motivation || "",
            "aiVoice.property.sellingTimeline": x.selling_timeline || "",
            ...(typeof x.decision_maker === "boolean" ? { "aiVoice.decisionMaker": x.decision_maker } : {}),
          },
          { callRef: call.id, at: startedAt },
        );
      }
      const patch = {};
      if (isNewest) {
        patch["aiVoice.lastCallAt"] = startedAt;
        patch["aiVoice.lastCallRef"] = call.id;
        patch["aiVoice.lastCallOutcome"] = outcome;
        patch["aiVoice.lastCallSummary"] = callUpdate.callSummary;
      }
      if (score && (!lead.aiVoice?.scoredAt || startedAt >= lead.aiVoice.scoredAt)) {
        Object.assign(patch, {
          "aiVoice.leadScore": score.total,
          "aiVoice.leadTemperature": score.temperature,
          "aiVoice.scoreBreakdown": score.components,
          "aiVoice.recommendedAction": score.recommendedAction,
          "aiVoice.scoredAt": startedAt,
          "aiVoice.scoredCallRef": call.id,
        });
      }
      // A dated line in the lead's notes, like a logged call.
      if (!x.in_voicemail && callUpdate.callSummary) {
        const day = startedAt.slice(0, 10);
        const scoreText = (score?.total ?? call.leadScore) != null ? ` [${score?.total ?? call.leadScore}/100 ${String(score?.temperature ?? call.leadTemperature).toUpperCase()}]` : "";
        const line = `${day} — AI call (${call.direction})${scoreText}: ${callUpdate.callSummary}`;
        if (!String(lead.notes || "").includes(line)) {
          patch.notes = [lead.notes, line].filter(Boolean).join("\n\n");
        }
      }
      if (Object.keys(patch).length) await leadRef.update(patch);

      if (score?.temperature === "hot" && !call.hotNotified) {
        await callRef.update({ hotNotified: true });
        const fresh = (await leadRef.get()).data();
        await notifyTeam(db, config.ownerUserId, hotLeadEmail(fresh, score, summary));
      }

      // The team reviews calls that need a follow-up but got no task or
      // appointment during the call.
      if (callUpdate.followupRequired && !x.do_not_call_requested) {
        const tasks = await db.collection(COL.followupTasks).where("callRef", "==", call.id).limit(1).get();
        if (tasks.empty) {
          const id = `review_${call.id}`;
          await db.collection(COL.followupTasks).doc(id).set({
            id,
            userId: config.ownerUserId,
            leadId,
            callRef: call.id,
            taskType: "review_ai_call",
            reason: "AI call flagged a follow-up — review the summary and decide next steps",
            priority: "normal",
            status: "pending",
            dueAt: new Date().toISOString(),
            assignedTo: "acquisitions_team",
            source: "ai_voice_agent",
            createdAt: new Date().toISOString(),
          });
        }
      }
    }
  }

  await markerRef.set({ type, conversationId, callRef: call.id, at: new Date().toISOString() });
  // The conversation (or voicemail) is over → dial the queue's next lead.
  await onQueuedCallEnded(db, config, call, { outcome, voicemail: Boolean(x.in_voicemail) });
  return { ok: true, outcome };
}
