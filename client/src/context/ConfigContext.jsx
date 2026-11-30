import { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../services/api';
import { setCurrencyConfig } from '../utils/format';

const DEFAULTS = {
  hospitalName: 'Hospital Management System',
  hospitalAddress: '',
  hospitalPhone: '',
  currencyCode: 'LKR',
  locale: 'en-LK',
  nearExpiryDays: 60,
  maxUploadMb: 5,
  sessionIdleMinutes: 30,
};

const ConfigContext = createContext(DEFAULTS);

/** Loads public, non-sensitive settings (hospital name, currency) from the API. */
export function ConfigProvider({ children }) {
  const [config, setConfig] = useState(DEFAULTS);

  useEffect(() => {
    api
      .get('/config')
      .then((res) => {
        const merged = { ...DEFAULTS, ...res.data };
        setCurrencyConfig(merged.currencyCode, merged.locale);
        setConfig(merged);
        document.title = merged.hospitalName;
      })
      .catch(() => setCurrencyConfig(DEFAULTS.currencyCode, DEFAULTS.locale));
  }, []);

  return <ConfigContext.Provider value={config}>{children}</ConfigContext.Provider>;
}

export function useConfig() {
  return useContext(ConfigContext);
}
