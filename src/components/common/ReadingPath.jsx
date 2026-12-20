import { readingPaths } from "../../lib/publicSeo.mjs";

export default function ReadingPath({ path }) {
  return (
    <p className="reading-path">
      {readingPaths[path].map(part => typeof part === "string"
        ? part
        : <a key={part[0]} href={part[0]}>{part[1]}</a>)}
    </p>
  );
}
