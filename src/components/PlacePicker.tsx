import { useMemo, useState } from 'react';
import type { Place } from '../engine/types';
import { PLACES } from '../data/places';
import { formatDateShort } from '../engine/time';

interface PlacePickerProps {
  usedPlaceIds: string[];
  onAdd: (place: Place) => void;
}

export function PlacePicker({ usedPlaceIds, onAdd }: PlacePickerProps) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(true);

  const available = useMemo(() => {
    const q = query.trim().toLowerCase();
    return PLACES.filter((place) => !usedPlaceIds.includes(place.id)).filter((place) => {
      if (!q) return true;
      return (
        place.name.toLowerCase().includes(q) ||
        place.koreanName.includes(q) ||
        place.area.toLowerCase().includes(q) ||
        place.category.toLowerCase().includes(q)
      );
    });
  }, [query, usedPlaceIds]);

  const allUsed = usedPlaceIds.length >= PLACES.length;

  return (
    <section className="panel picker" aria-label="Add a verified place">
      <div className="picker-head">
        <div>
          <p className="section-kicker">Verified Seoul places</p>
          <h2>Add a place to your day</h2>
        </div>
        <button
          type="button"
          className="btn btn-ghost btn-small"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
        >
          {open ? 'Hide list' : `Show list (${available.length})`}
        </button>
      </div>

      <p className="picker-coverage">
        Covers {PLACES.length} verified places — official hours, closures and last entry. Not covered:
        restaurants, cafés, shops and hotels. Not listed? Paste your day above to see exactly what matched.
      </p>

      {open ? (
        <>
          <label className="picker-search">
            <span className="sr-only">Search verified places</span>
            <input
              type="search"
              placeholder="Search palace, museum, café, area…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>

          {allUsed ? (
            <p className="picker-empty">All {PLACES.length} verified places are already in your day.</p>
          ) : available.length === 0 ? (
            <p className="picker-empty">No verified place matches “{query}”.</p>
          ) : (
            <ul className="picker-list">
              {available.map((place) => (
                <li key={place.id} className="picker-item">
                  <div className="picker-item-body">
                    <p className="picker-name">
                      {place.name} <span className="ko" lang="ko">{place.koreanName}</span>
                    </p>
                    <p className="picker-meta">
                      {place.area} · verified {formatDateShort(place.verifiedOn)}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn btn-add"
                    onClick={() => onAdd(place)}
                    aria-label={`Add ${place.name}`}
                  >
                    + Add
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      ) : null}
    </section>
  );
}
