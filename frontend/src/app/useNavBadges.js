import { useEffect, useState } from 'react';
import apiClient from '../api/client';

const REFRESH_MS = 10000;
const OPEN_REQUEST = [ 'PENDING', 'SUSPENDED' ];

// Waiting work for the rail badges, from the same lists the pages already read:
//   flags          open flags (everyone)
//   requests       open requests: all of them for the manager, your own for staff (the server filters)
//   approvals      manager: assignments from authorized staff still waiting for a decision
//   myAssignments  authorized staff: your assignments still waiting for the manager
// A list that fails to load keeps its last count; the live indicator reports the failure.
export function useNavBadges( role ) {

  const [ counts, setCounts ] = useState( {} );

  useEffect( () => {
    let cancelled = false;
    const usesAssignments = role === 'MANAGER' || role === 'AUTHORIZED_STAFF';

    const load = async () => {
      const [ flags, requests, assignments ] = await Promise.allSettled( [
        apiClient.get( '/inventory/stock/flags' ),
        apiClient.get( '/requests' ),
        usesAssignments ? apiClient.get( '/shipment/assignments' ) : Promise.resolve( { data: [] } )
      ] );
      if ( cancelled ) {
        return;
      }

      setCounts( ( previous ) => {
        const next = { ...previous };
        if ( flags.status === 'fulfilled' ) {
          next.flags = flags.value.data.length;
        }
        if ( requests.status === 'fulfilled' ) {
          next.requests = requests.value.data.filter( ( request ) => OPEN_REQUEST.includes( request.status ) ).length;
        }
        if ( assignments.status === 'fulfilled' ) {
          const waiting = assignments.value.data.filter( ( item ) => item.status === 'PENDING' && !item.decision );
          next.approvals = waiting.filter( ( item ) => item.creator_role === 'AUTHORIZED_STAFF' ).length;
          next.myAssignments = waiting.length;
        }
        return next;
      } );
    };

    load();
    const timer = setInterval( load, REFRESH_MS );
    return () => {
      cancelled = true;
      clearInterval( timer );
    };
  }, [ role ] );

  return counts;
}
