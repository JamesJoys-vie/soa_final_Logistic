// Readable error message from a backend { code, message, details } response:
// translated by code when possible, otherwise the raw message
export function getErrorText( error, t ) {
  const body = error.response?.data;

  // Invalid input: 400 with VALIDATION_ERROR
  if ( body?.code === 'VALIDATION_ERROR' ) {
    return t( 'error.validation' );
  }

  if ( body?.code ) {
    const key = 'error.' + body.code;
    const translated = t( key );

    // t() returns the key itself when untranslated
    if ( translated !== key ) {
      return translated;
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
