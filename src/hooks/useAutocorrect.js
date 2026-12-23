import { useEffect } from "react";
import { installAutocorrect } from "../utils/autocorrect/autocorrect";

/** Corrects spelling while typing, in every writing field of the app. */
export default function useAutocorrect() {
  useEffect(() => installAutocorrect(), []);
}
