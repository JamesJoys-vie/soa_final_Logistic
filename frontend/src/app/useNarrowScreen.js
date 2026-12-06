import { useSyncExternalStore } from 'react';

// Phones and half-width windows (docs/wireframes, frame 11): bottom tab bar, two-line rows
export const NARROW_QUERY = '(max-width: 768px)';

const media = typeof window !== 'undefined' ? window.matchMedia( NARROW_QUERY ) : null;

const subscribe = ( listener ) => {
  media?.addEventListener( 'change', listener );
  return () => media?.removeEventListener( 'change', listener );
};

// true at 768px wide or less; follows window resizes
export function useNarrowScreen() {
  return useSyncExternalStore( subscribe, () => Boolean( media?.matches ), () => false );
}
