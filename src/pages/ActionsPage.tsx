import {
  Bell,
  BellOff,
  Camera,
  FolderOpen,
  Newspaper,
  ShieldCheck,
  Sprout,
  Users,
  Wheat,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { MediaViewerModal, ViewerMediaItem } from '../components/MediaViewerModal';
import { useNotifications } from '../context/NotificationContext';
import { useSiteContent } from '../context/SiteContentContext';
import { fetchPublishedContenus } from '../lib/firestoreService';
import { ContenuCategory, ContenuPublic, DOMAIN_LABELS } from '../types';

type TabFilter = 'tout' | 'domaines' | ContenuCategory;

const DOMAIN_ICONS = [Wheat, Users, Sprout, ShieldCheck];

export function ActionsPage() {
  const { texts, domains } = useSiteContent();
  const {
    supported: notifSupported,
    enabled: notifEnabled,
    permission: notifPermission,
    enableNotifications,
    disableNotifications,
  } = useNotifications();
  const [tab, setTab] = useState<TabFilter>('tout');
  const [items, setItems] = useState<ContenuPublic[]>([]);
  const [loading, setLoading] = useState(true);
  const [fromCache, setFromCache] = useState(false);
  const [viewerState, setViewerState] = useState<{
    items: ViewerMediaItem[];
    initialIndex: number;
  } | null>(null);

  const handleToggleAlerts = () => {
    if (notifEnabled) {
      disableNotifications();
    } else {
      void enableNotifications();
    }
  };

  useEffect(() => {
    let active = true;
    fetchPublishedContenus()
      .then((res) => {
        if (!active) return;
        setItems(res.items);
        setFromCache(res.fromCache);
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const realisations = items.filter((i) => i.category === 'realisation');
  const photos = items.filter((i) => i.category === 'photo');
  const actualites = items.filter((i) => i.category === 'actualite');

  const tabs: { id: TabFilter; label: string }[] = [
    { id: 'tout', label: 'Tout' },
    { id: 'domaines', label: 'Domaines' },
    { id: 'realisation', label: 'Réalisations' },
    { id: 'photo', label: 'Galerie' },
    { id: 'actualite', label: 'Actualités' },
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 md:py-12 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-[#257a1b]">
            {texts.actionsEyebrow}
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold text-[#141414]">
            {texts.actionsTitle}
          </h1>
          {fromCache && (
            <p className="mt-2 text-xs text-[#4b524c]">
              Affichage des dernières données enregistrées sur ce téléphone.
            </p>
          )}
        </div>
        {notifSupported && (
          <div className="flex flex-col sm:items-end gap-1 shrink-0">
            <button
              type="button"
              onClick={handleToggleAlerts}
              className={`min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2 transition cursor-pointer ${
                notifEnabled
                  ? 'bg-[#eef7ec] text-[#257a1b] border border-[#cde5c8] hover:bg-[#e1f1de]'
                  : 'bg-[#f5f7f5] text-[#141414] border border-[#dde2dd] hover:bg-[#e8ece8]'
              }`}
            >
              {notifEnabled ? (
                <>
                  <Bell className="w-4 h-4" aria-hidden="true" />
                  <span>Alertes actives</span>
                </>
              ) : (
                <>
                  <BellOff className="w-4 h-4" aria-hidden="true" />
                  <span>Activer les alertes</span>
                </>
              )}
            </button>
            {notifPermission === 'denied' && (
              <p className="text-[11px] text-[#a33b2e] max-w-[240px] sm:text-right">
                Notifications bloquées dans les réglages du navigateur ou du téléphone.
              </p>
            )}
          </div>
        )}
      </div>

      {/* Filtres interactifs */}
      <div
        role="tablist"
        aria-label="Filtrer les actions"
        className="flex gap-2 overflow-x-auto pb-1 -mx-4 px-4 sm:mx-0 sm:px-0"
      >
        {tabs.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(t.id)}
              className={`min-h-[42px] px-4 py-2 rounded-xl text-sm font-semibold whitespace-nowrap shrink-0 transition cursor-pointer ${
                active
                  ? 'bg-[#257a1b] text-white'
                  : 'bg-[#f5f7f5] text-[#141414] hover:bg-[#e8ece8]'
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Domaines d'intervention officiels */}
      {(tab === 'tout' || tab === 'domaines') && (
        <section className="space-y-4">
          <h2 className="font-display text-xl font-bold text-[#141414]">
            {texts.actionsDomainsTitle}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {domains.map((domain, idx) => {
              const Icon = DOMAIN_ICONS[idx];
              return (
                <div
                  key={domain.id}
                  className="p-5 rounded-2xl border border-[#dde2dd] bg-white"
                >
                  <div className="w-10 h-10 rounded-xl bg-[#eef7ec] text-[#257a1b] flex items-center justify-center">
                    <Icon className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <h3 className="mt-4 font-display text-base font-bold text-[#141414]">
                    {domain.title}
                  </h3>
                  <p className="mt-1.5 text-sm text-[#4b524c] leading-relaxed">
                    {domain.summary}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Réalisations */}
      {(tab === 'tout' || tab === 'realisation') && (
        <section className="space-y-4">
          <h2 className="font-display text-xl font-bold text-[#141414]">
            Réalisations
          </h2>
          {loading ? (
            <p className="text-sm text-[#4b524c]">Chargement…</p>
          ) : realisations.length === 0 ? (
            <EmptySlot
              icon={FolderOpen}
              title="Réalisations à compléter"
              description="Aucune réalisation n’a encore été ajoutée. L’administrateur pourra les publier avec leurs résultats et localités dès l’étape c)."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {realisations.map((item) => {
                const photosList = Array.from(
                  new Set([
                    ...(item.galleryImages || []),
                    ...(item.imageData ? [item.imageData] : []),
                    ...(item.imageUrl ? [item.imageUrl] : []),
                  ])
                );
                return (
                  <article
                    key={item.id}
                    className="rounded-2xl border border-[#dde2dd] bg-white overflow-hidden"
                  >
                    {photosList.length === 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setViewerState({
                            items: [{ url: photosList[0], title: item.title, kind: 'image' }],
                            initialIndex: 0,
                          })
                        }
                        aria-label={`Agrandir la photo : ${item.title}`}
                        className="block w-full cursor-pointer group"
                      >
                        <img
                          src={photosList[0]}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-52 object-cover bg-[#f5f7f5] transition group-hover:opacity-90"
                        />
                      </button>
                    )}
                    {photosList.length === 2 && (
                      <div className="grid grid-cols-2 gap-1 bg-[#dde2dd]">
                        {photosList.map((src, i) => (
                          <button
                            key={i}
                            type="button"
                            onClick={() =>
                              setViewerState({
                                items: photosList.map((url, idx) => ({
                                  url,
                                  title: `${item.title} — photo ${idx + 1}`,
                                  kind: 'image' as const,
                                })),
                                initialIndex: i,
                              })
                            }
                            aria-label={`Agrandir photo ${i + 1} : ${item.title}`}
                            className="block w-full cursor-pointer group"
                          >
                            <img
                              src={src}
                              alt={`${item.title} — photo ${i + 1}`}
                              referrerPolicy="no-referrer"
                              className="w-full h-44 object-cover bg-[#f5f7f5] transition group-hover:opacity-90"
                            />
                          </button>
                        ))}
                      </div>
                    )}
                    {photosList.length >= 3 && (
                      <div className="space-y-1 bg-[#dde2dd]">
                        <button
                          type="button"
                          onClick={() =>
                            setViewerState({
                              items: photosList.map((url, idx) => ({
                                url,
                                title: `${item.title} — photo ${idx + 1}`,
                                kind: 'image' as const,
                              })),
                              initialIndex: 0,
                            })
                          }
                          aria-label={`Agrandir photo 1 : ${item.title}`}
                          className="block w-full cursor-pointer group"
                        >
                          <img
                            src={photosList[0]}
                            alt={`${item.title} — photo 1`}
                            referrerPolicy="no-referrer"
                            className="w-full h-48 object-cover bg-[#f5f7f5] transition group-hover:opacity-90"
                          />
                        </button>
                        <div className="grid grid-cols-2 gap-1">
                          {photosList.slice(1, 3).map((src, i) => (
                            <button
                              key={i}
                              type="button"
                              onClick={() =>
                                setViewerState({
                                  items: photosList.map((url, idx) => ({
                                    url,
                                    title: `${item.title} — photo ${idx + 1}`,
                                    kind: 'image' as const,
                                  })),
                                  initialIndex: i + 1,
                                })
                              }
                              aria-label={`Agrandir photo ${i + 2} : ${item.title}`}
                              className="block w-full cursor-pointer group"
                            >
                              <img
                                src={src}
                                alt={`${item.title} — photo ${i + 2}`}
                                referrerPolicy="no-referrer"
                                className="w-full h-32 object-cover bg-[#f5f7f5] transition group-hover:opacity-90"
                              />
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                    <div className="p-5">
                      <p className="text-xs text-[#4b524c]">
                        {DOMAIN_LABELS[item.domain]}
                        {item.location ? ` · ${item.location}` : ''}
                        {item.dateLabel ? ` · ${item.dateLabel}` : ''}
                      </p>
                      <h3 className="mt-2 font-display text-base font-bold text-[#141414]">
                        {item.title}
                      </h3>
                      <p className="mt-2 text-sm text-[#4b524c] leading-relaxed">
                        {item.summary}
                      </p>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Galerie photos */}
      {(tab === 'tout' || tab === 'photo') && (
        <section className="space-y-4">
          <h2 className="font-display text-xl font-bold text-[#141414]">
            Galerie photos
          </h2>
          {loading ? (
            <p className="text-sm text-[#4b524c]">Chargement…</p>
          ) : photos.length === 0 ? (
            <EmptySlot
              icon={Camera}
              title="Galerie photos à compléter"
              description="Les photos de terrain de l’ONG Kouri apparaîtront ici dès leur ajout par l’administrateur."
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {photos.map((item) => {
                const imgSrc = item.imageData || item.imageUrl;
                return (
                  <figure
                    key={item.id}
                    className="rounded-2xl border border-[#dde2dd] overflow-hidden bg-white"
                  >
                    {imgSrc ? (
                      <button
                        type="button"
                        onClick={() => {
                          const galleryItems: ViewerMediaItem[] = photos.flatMap((p) => {
                            const url = p.imageData || p.imageUrl || '';
                            return url ? [{ url, title: p.title, kind: 'image' as const }] : [];
                          });
                          const clickedIdx = galleryItems.findIndex((g) => g.url === imgSrc);
                          setViewerState({
                            items: galleryItems,
                            initialIndex: Math.max(0, clickedIdx),
                          });
                        }}
                        aria-label={`Agrandir la photo : ${item.title}`}
                        className="block w-full cursor-pointer group"
                      >
                        <img
                          src={imgSrc}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-48 object-cover bg-[#f5f7f5] transition group-hover:opacity-90"
                        />
                      </button>
                    ) : (
                      <div className="w-full h-48 bg-[#f5f7f5] flex items-center justify-center text-[#4b524c]">
                        <Camera className="w-8 h-8" aria-hidden="true" />
                      </div>
                    )}
                    <figcaption className="p-4">
                      <p className="font-display text-sm font-bold text-[#141414]">
                        {item.title}
                      </p>
                      {item.summary && (
                        <p className="mt-1 text-xs text-[#4b524c]">{item.summary}</p>
                      )}
                    </figcaption>
                  </figure>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Actualités */}
      {(tab === 'tout' || tab === 'actualite') && (
        <section className="space-y-4">
          <h2 className="font-display text-xl font-bold text-[#141414]">
            Actualités
          </h2>
          {loading ? (
            <p className="text-sm text-[#4b524c]">Chargement…</p>
          ) : actualites.length === 0 ? (
            <EmptySlot
              icon={Newspaper}
              title="Actualités à compléter"
              description="Aucune actualité publiée pour le moment. Cet espace sera alimenté par l’administrateur."
            />
          ) : (
            <div className="divide-y divide-[#dde2dd] border border-[#dde2dd] rounded-2xl bg-white">
              {actualites.map((item) => {
                const imgSrc = item.imageData || item.imageUrl;
                return (
                  <article key={item.id} className="p-5 flex flex-col sm:flex-row gap-4">
                    {imgSrc && (
                      <button
                        type="button"
                        onClick={() =>
                          setViewerState({
                            items: [{ url: imgSrc, title: item.title, kind: 'image' }],
                            initialIndex: 0,
                          })
                        }
                        aria-label={`Agrandir l’image : ${item.title}`}
                        className="block w-full sm:w-44 shrink-0 cursor-pointer group"
                      >
                        <img
                          src={imgSrc}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          className="w-full sm:w-44 h-44 sm:h-32 rounded-xl object-cover bg-[#f5f7f5] border border-[#dde2dd] transition group-hover:opacity-90"
                        />
                      </button>
                    )}
                    <div className="min-w-0">
                      <p className="text-xs text-[#4b524c]">
                        {item.dateLabel || DOMAIN_LABELS[item.domain]}
                        {item.location ? ` · ${item.location}` : ''}
                      </p>
                      <h3 className="mt-1.5 font-display text-base font-bold text-[#141414]">
                        {item.title}
                      </h3>
                      <p className="mt-2 text-sm text-[#4b524c] leading-relaxed">
                        {item.summary}
                      </p>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {viewerState && (
        <MediaViewerModal
          items={viewerState.items}
          initialIndex={viewerState.initialIndex}
          onClose={() => setViewerState(null)}
        />
      )}
    </div>
  );
}

function EmptySlot({
  icon: Icon,
  title,
  description,
}: {
  icon: typeof FolderOpen;
  title: string;
  description: string;
}) {
  return (
    <div className="p-6 rounded-2xl border border-dashed border-[#c7cec7] bg-[#f5f7f5] flex items-start gap-4">
      <div className="w-10 h-10 rounded-xl bg-white border border-[#dde2dd] text-[#4b524c] flex items-center justify-center shrink-0">
        <Icon className="w-5 h-5" aria-hidden="true" />
      </div>
      <div>
        <h3 className="font-display text-sm font-bold text-[#141414]">
          {title}
        </h3>
        <p className="mt-1 text-sm text-[#4b524c] leading-relaxed">
          {description}
        </p>
      </div>
    </div>
  );
}
