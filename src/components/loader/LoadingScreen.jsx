import YweSpinner from "./YweSpinner";
import useMinLoading from "./useMinLoading";
import { LOADER_TEXT } from "../../constants/strings";

// The YWE spinner in place of `children` while they load, for at least
// `minDuration` (a second, unless given).
export default function LoadingScreen({
  isLoading,
  minDuration,
  loadingContent = LOADER_TEXT.loadingData,
  children,
}) {
  if (useMinLoading(isLoading, minDuration)) {
    return <YweSpinner label={loadingContent} block />;
  }
  return children;
}
