import { splitPlaceName } from '../ui/placeName';

/** Two-line stop name used in search results (bold venue + muted qualifier). */
export function StopName({ name }: { name: string }) {
  const { primary, secondary } = splitPlaceName(name);
  return (
    <>
      <span className="stop-name-line1">{primary}</span>
      {secondary ? (
        <>
          {' '}
          <span className="stop-name-line2">{secondary}</span>
        </>
      ) : null}
    </>
  );
}
