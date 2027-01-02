// Notes typed for Muse in the Analyze with AI window. Shared with the server.
export const MAX_USER_NOTES = 2000;

export const cleanUserNotes = (notes) =>
  typeof notes === "string" ? notes.trim().slice(0, MAX_USER_NOTES) : "";
