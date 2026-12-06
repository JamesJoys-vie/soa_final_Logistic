// Connection state for the topbar's live indicator, fed by the shared API client.
// Every page polls through apiClient, so recent request outcomes tell the user whether
// what they see is current. Each service behind the Gateway is tracked on its own,
// so one healthy service can't hide another one that is down:
//   ok        every service heard from recently answered normally (2xx-4xx are deliberate answers)
//   degraded  the Gateway answered, but a service behind it did not (502 / 503 / 504)
//   offline   no answer at all from the Gateway (server down, network lost, timeout)
//   waiting   nothing has finished yet
const GATEWAY_FAILURES = [ 502, 503, 504 ];

// A service not called for this long no longer counts (e.g. a page that polled it was closed)
const STALE_MS = 60000;

// Service = first path segment of the API URL: '/inventory/stock' -> 'inventory'
const serviceOf = ( url = '' ) => url.replace( /^\/+/, '' ).split( /[/?]/ )[ 0 ] || 'api';

const services = {};
let offline = false;
let lastOkAt = null;
let snapshot = { status: 'waiting', failing: [], lastOkAt: null };
const listeners = new Set();

function publish() {
  const now = Date.now();
  const failing = Object.entries( services )
    .filter( ( [ , entry ] ) => entry.failed && now - entry.at < STALE_MS )
    .map( ( [ name, entry ] ) => ( { name, httpStatus: entry.httpStatus } ) );

  let status = 'waiting';
  if ( offline ) {
    status = 'offline';
  } else if ( failing.length > 0 ) {
    status = 'degraded';
  } else if ( lastOkAt ) {
    status = 'ok';
  }

  snapshot = { status, failing, lastOkAt };
  listeners.forEach( ( listener ) => listener() );
}

// A request got a response from the Gateway
export function recordResponse( url, httpStatus ) {
  const failed = GATEWAY_FAILURES.includes( httpStatus );
  services[ serviceOf( url ) ] = { failed, httpStatus, at: Date.now() };
  offline = false;
  if ( !failed ) {
    lastOkAt = Date.now();
  }
  publish();
}

// A request got no response (network error or timeout). Cancelled requests are not reported here.
export function recordNoResponse() {
  offline = true;
  publish();
}

export function subscribe( listener ) {
  listeners.add( listener );
  return () => listeners.delete( listener );
}

export function getConnectivity() {
  return snapshot;
}
