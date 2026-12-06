import React, { createContext, useContext, useState, useEffect } from 'react';
import { translations, itemNamesVi, categoriesVi, systemNoteKeys } from './translations';

// Current language for every component
const LanguageContext = createContext();

export function LanguageProvider({ children }) {

  // 1. Language from localStorage, Vietnamese by default
  const [ language, setLanguage ] = useState( localStorage.getItem( 'language' ) || 'vi' );

  // 2. Persist the choice
  useEffect( () => {
    localStorage.setItem( 'language', language );
    document.documentElement.lang = language;
  }, [ language ] );

  // 3. t( 'nav.inventory' ) or t( 'inventory.showing', { shown: 3, total: 10 } )
  const t = ( key, params = {} ) => {
    let text = translations[ language ][ key ];

    // Unknown key: return the key so it's easy to spot
    if ( text === undefined ) {
      return key;
    }

    // Fill {param} placeholders
    Object.keys( params ).forEach( ( name ) => {
      text = text.replace( `{${ name }}`, params[ name ] );
    } );

    return text;
  };

  // 4. Item name by SKU (seed names are English)
  const tItem = ( sku, defaultName ) => {
    if ( language === 'vi' && itemNamesVi[ sku ] ) {
      return itemNamesVi[ sku ];
    }
    return defaultName;
  };

  // 5. Category name
  const tCategory = ( category ) => {
    if ( language === 'vi' && categoriesVi[ category ] ) {
      return categoriesVi[ category ];
    }
    return category;
  };

  // 6. Translate system-generated notes; user notes stay as typed
  const tNote = ( note ) => {
    const noteKey = systemNoteKeys[ note ];
    if ( noteKey ) {
      return t( noteKey );
    }
    return note;
  };

  const value = { language, setLanguage, t, tItem, tCategory, tNote };

  return (
    <LanguageContext.Provider value = { value }>
      { children }
    </LanguageContext.Provider>
  );
}

// Usage:  const { t } = useLanguage();
export function useLanguage() {
  return useContext( LanguageContext );
}
