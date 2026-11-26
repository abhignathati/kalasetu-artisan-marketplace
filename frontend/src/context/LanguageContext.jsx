import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { translations } from '../translations/languages';

const LanguageContext = createContext(null);

const CATEGORY_TRANSLATION_MAP = {
  'Handloom & Textiles': 'cat_handloom',
  'Pottery & Ceramics': 'cat_pottery',
  'Woodcraft & Carving': 'cat_woodcraft',
  'Metal Craft': 'cat_metalcraft',
  'Jewelry & Beadwork': 'cat_jewelry',
  'Leather & Footwear': 'cat_leather',
  'Painting & Folk Art': 'cat_painting',
  'Stone & Marble Work': 'cat_stone',
  'Other Traditional Craft': 'cat_other',
};

const STATUS_TRANSLATION_MAP = {
  draft: 'draftStatus',
  listed: 'listedStatus',
  published: 'listedStatus',
  cataloged: 'listedStatus',
  archived: 'archivedStatus',
  pending: 'enquiryStatus_pending',
  new: 'enquiryStatus_pending',
  responded: 'enquiryStatus_responded',
  in_discussion: 'enquiryStatus_in_discussion',
  accepted: 'enquiryStatus_accepted',
  rejected: 'enquiryStatus_rejected',
  closed: 'enquiryStatus_closed',
  placed: 'orderStatus_placed',
  confirmed: 'orderStatus_confirmed',
  processing: 'orderStatus_processing',
  ready_to_ship: 'orderStatus_ready_to_ship',
  shipped: 'orderStatus_shipped',
  delivered: 'orderStatus_delivered',
  cancelled: 'orderStatus_cancelled',
};

export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState(() => {
    return localStorage.getItem('artisan_language') || 'en';
  });

  // Ensure HTML document has correct lang attribute
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const setLanguage = useCallback((lang) => {
    if (translations[lang]) {
      setLanguageState(lang);
      localStorage.setItem('artisan_language', lang);
      document.documentElement.lang = lang;
    }
  }, []);

  const t = useCallback((key, params = {}) => {
    const currentDict = translations[language] || translations.en;
    let text =
      currentDict[key] !== undefined
        ? currentDict[key]
        : translations.en[key] !== undefined
        ? translations.en[key]
        : key;

    if (typeof text === 'string' && params && typeof params === 'object') {
      Object.keys(params).forEach((paramKey) => {
        const val =
          params[paramKey] !== undefined && params[paramKey] !== null
            ? params[paramKey]
            : '';
        text = text
          .replace(new RegExp(`\\{${paramKey}\\}`, 'g'), val)
          .replace(new RegExp(`\\{\\{${paramKey}\\}\\}`, 'g'), val);
      });
    }
    return text;
  }, [language]);

  // Localizes category names (e.g. from backend database)
  const getLocalizedCategory = useCallback((categoryName) => {
    if (!categoryName) return '';
    const key = CATEGORY_TRANSLATION_MAP[categoryName];
    return key ? t(key) : categoryName;
  }, [t]);

  // Localizes product status tags
  const getLocalizedStatus = useCallback((status) => {
    if (!status) return '';
    const key = STATUS_TRANSLATION_MAP[status.toLowerCase()];
    return key ? t(key) : status;
  }, [t]);

  // Localizes missing profile fields
  const getLocalizedField = useCallback((fieldKey, defaultLabel = '') => {
    const mappedKey = `field_${fieldKey}`;
    const localized = t(mappedKey);
    return localized !== mappedKey ? localized : defaultLabel || fieldKey;
  }, [t]);

  const value = {
    language,
    setLanguage,
    t,
    getLocalizedCategory,
    getLocalizedStatus,
    getLocalizedField,
  };

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
}
