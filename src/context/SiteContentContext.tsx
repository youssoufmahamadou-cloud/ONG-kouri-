import {
  createContext,
  ReactNode,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  buildEmailHref,
  buildPhoneHref,
  DEFAULT_SITE_TEXTS,
  fetchSiteTextOverrides,
  getCachedSiteTextOverrides,
  parseObjectives,
  parseValues,
  resetAllSiteTexts,
  resolveSiteTexts,
  saveSiteTextOverrides,
  SiteTextOverrides,
  SiteTexts,
} from '../lib/siteTexts';

interface SiteDomainItem {
  id: string;
  title: string;
  summary: string;
}

interface SiteContentContextValue {
  texts: SiteTexts;
  overrides: SiteTextOverrides;
  objectives: string[];
  values: Array<{ title: string; description: string }>;
  domains: SiteDomainItem[];
  phoneHref: string;
  emailHref: string;
  saveOverrides: (next: SiteTextOverrides) => Promise<SiteTextOverrides>;
  resetAll: () => Promise<void>;
}

const SiteContentContext = createContext<SiteContentContextValue>({
  texts: DEFAULT_SITE_TEXTS,
  overrides: {},
  objectives: parseObjectives(DEFAULT_SITE_TEXTS.objectivesText),
  values: parseValues(DEFAULT_SITE_TEXTS.valuesText),
  domains: [
    { id: 'securite_alimentaire', title: DEFAULT_SITE_TEXTS.domain1Title, summary: DEFAULT_SITE_TEXTS.domain1Summary },
    { id: 'developpement_socio_economique', title: DEFAULT_SITE_TEXTS.domain2Title, summary: DEFAULT_SITE_TEXTS.domain2Summary },
    { id: 'moyens_subsistance', title: DEFAULT_SITE_TEXTS.domain3Title, summary: DEFAULT_SITE_TEXTS.domain3Summary },
    { id: 'protection', title: DEFAULT_SITE_TEXTS.domain4Title, summary: DEFAULT_SITE_TEXTS.domain4Summary },
  ],
  phoneHref: buildPhoneHref(DEFAULT_SITE_TEXTS.phoneDisplay),
  emailHref: buildEmailHref(DEFAULT_SITE_TEXTS.email),
  saveOverrides: async (next) => next,
  resetAll: async () => {},
});

export function SiteContentProvider({ children }: { children: ReactNode }) {
  const [overrides, setOverrides] = useState<SiteTextOverrides>(() => {
    try {
      return getCachedSiteTextOverrides();
    } catch {
      return {};
    }
  });

  useEffect(() => {
    let active = true;
    fetchSiteTextOverrides().then((data) => {
      if (active) setOverrides(data);
    });
    return () => {
      active = false;
    };
  }, []);

  const saveOverrides = async (next: SiteTextOverrides) => {
    const saved = await saveSiteTextOverrides(next);
    setOverrides(saved);
    return saved;
  };

  const resetAll = async () => {
    await resetAllSiteTexts();
    setOverrides({});
  };

  const value = useMemo<SiteContentContextValue>(() => {
    const texts = resolveSiteTexts(overrides);
    return {
      texts,
      overrides,
      objectives: parseObjectives(texts.objectivesText),
      values: parseValues(texts.valuesText),
      domains: [
        { id: 'securite_alimentaire', title: texts.domain1Title, summary: texts.domain1Summary },
        { id: 'developpement_socio_economique', title: texts.domain2Title, summary: texts.domain2Summary },
        { id: 'moyens_subsistance', title: texts.domain3Title, summary: texts.domain3Summary },
        { id: 'protection', title: texts.domain4Title, summary: texts.domain4Summary },
      ],
      phoneHref: buildPhoneHref(texts.phoneDisplay),
      emailHref: buildEmailHref(texts.email),
      saveOverrides,
      resetAll,
    };
  }, [overrides]);

  return (
    <SiteContentContext.Provider value={value}>
      {children}
    </SiteContentContext.Provider>
  );
}

export function useSiteContent() {
  return useContext(SiteContentContext);
}
