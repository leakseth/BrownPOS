import LoadingState from "./LoadingState";

function Loading({ text = "Loading...", className = "" }) {
  return <LoadingState text={text} className={className} />;
}

export default Loading;
