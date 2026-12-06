import { t } from '../i18n/strings';

// Readable error message from a backend { code, message, details } response:
// a friendly text by code when there is one, otherwise the raw message
export function getErrorText( error ) {
  const body = error.response?.data;

  // Invalid input: 400 with VALIDATION_ERROR
  if ( body?.code === 'VALIDATION_ERROR' ) {
    return t( 'error.validation' );
  }

  if ( body?.code ) {
    const key = 'error.' + body.code;
    const text = t( key );

    // t() returns the key itself when there is no text
    if ( text !== key ) {
      return text;
    }
    if ( body.message ) {
      return body.message;
    }
  }

  if ( error.code === 'ERR_NETWORK' ) {
    return t( 'error.network' );
  }

  return error.message;
}
