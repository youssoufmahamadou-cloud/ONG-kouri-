import { CheckCircle2, ExternalLink, Mail, MapPin, Phone } from 'lucide-react';
import { FormEvent, useState } from 'react';
import { useSiteContent } from '../context/SiteContentContext';
import { submitContactMessage } from '../lib/firestoreService';
import {
  canSubmitNow,
  recordSubmissionTimestamp,
} from '../lib/offlineQueue';
import { FIELD_LIMITS, generateSafeId } from '../lib/validation';

export function ContactPage() {
  const { texts, phoneHref, emailHref } = useSiteContent();
  const [fullName, setFullName] = useState('');
  const [contactInfo, setContactInfo] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState<'online' | 'queued' | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSent(null);

    if (honeypot.trim() !== '') return;

    const waitSec = canSubmitNow(12000);
    if (waitSec > 0) {
      setError(
        `Veuillez patienter ${waitSec} seconde${waitSec > 1 ? 's' : ''} avant d’envoyer un nouveau message.`
      );
      return;
    }

    if (fullName.trim().length < FIELD_LIMITS.nameMin) {
      setError('Veuillez renseigner votre nom complet.');
      return;
    }
    if (contactInfo.trim().length < 5) {
      setError('Indiquez votre numéro de téléphone ou votre adresse e-mail.');
      return;
    }
    if (subject.trim().length < FIELD_LIMITS.subjectMin) {
      setError('Veuillez préciser l’objet de votre message.');
      return;
    }
    if (message.trim().length < FIELD_LIMITS.messageMin) {
      setError('Votre message doit contenir au moins 10 caractères.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await submitContactMessage({
        id: generateSafeId('msg'),
        fullName: fullName.trim(),
        contactInfo: contactInfo.trim(),
        subject: subject.trim(),
        message: message.trim(),
        createdAtIso: new Date().toISOString(),
      });
      recordSubmissionTimestamp();
      setSent(res.queued ? 'queued' : 'online');
      setFullName('');
      setContactInfo('');
      setSubject('');
      setMessage('');
    } catch {
      setError(
        'Impossible d’envoyer le message pour le moment. Vous pouvez nous joindre directement par téléphone ou e-mail.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 md:py-12 space-y-8">
      <div>
        <p className="text-xs font-semibold text-[#257a1b]">
          {texts.contactEyebrow}
        </p>
        <h1 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold text-[#141414]">
          {texts.contactTitle}
        </h1>
        <p className="mt-2 text-sm sm:text-base text-[#4b524c]">
          {texts.contactIntro}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Coordonnées officielles */}
        <div className="lg:col-span-5 space-y-4">
          <div className="p-5 rounded-2xl border border-[#dde2dd] bg-[#f5f7f5] space-y-4">
            <a
              href={phoneHref}
              className="flex items-start gap-3.5 group"
            >
              <div className="w-10 h-10 rounded-xl bg-white border border-[#dde2dd] text-[#257a1b] flex items-center justify-center shrink-0">
                <Phone className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-xs font-semibold text-[#4b524c]">Téléphone</p>
                <p className="font-display text-base font-bold text-[#141414] group-hover:text-[#257a1b] tabular-nums">
                  {texts.phoneDisplay}
                </p>
              </div>
            </a>

            <a
              href={emailHref}
              className="flex items-start gap-3.5 group"
            >
              <div className="w-10 h-10 rounded-xl bg-white border border-[#dde2dd] text-[#257a1b] flex items-center justify-center shrink-0">
                <Mail className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-xs font-semibold text-[#4b524c]">E-mail</p>
                <p className="font-display text-base font-bold text-[#141414] group-hover:text-[#257a1b] break-all">
                  {texts.email}
                </p>
              </div>
            </a>

            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-white border border-[#dde2dd] text-[#257a1b] flex items-center justify-center shrink-0">
                <MapPin className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-xs font-semibold text-[#4b524c]">Siège</p>
                <p className="font-display text-base font-bold text-[#141414]">
                  {texts.headquarters}
                </p>
                {texts.addressNote.trim().length > 0 && (
                  <p className="text-xs text-[#4b524c] mt-0.5">
                    {texts.addressNote}
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="p-5 rounded-2xl border border-[#dde2dd] bg-white space-y-3">
            <p className="font-display text-sm font-bold text-[#141414]">
              {texts.contactLinksTitle}
            </p>
            <a
              href={texts.websiteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between min-h-[44px] px-3.5 rounded-xl border border-[#dde2dd] hover:border-[#257a1b] text-sm font-semibold text-[#141414]"
            >
              <span>{texts.footerWebsiteLabel}</span>
              <ExternalLink className="w-4 h-4 text-[#257a1b]" aria-hidden="true" />
            </a>
            <a
              href={texts.facebookUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between min-h-[44px] px-3.5 rounded-xl border border-[#dde2dd] hover:border-[#257a1b] text-sm font-semibold text-[#141414]"
            >
              <span>{texts.footerFacebookLabel}</span>
              <ExternalLink className="w-4 h-4 text-[#257a1b]" aria-hidden="true" />
            </a>
          </div>
        </div>

        {/* Formulaire */}
        <div className="lg:col-span-7">
          <form
            onSubmit={handleSubmit}
            noValidate
            className="p-5 sm:p-7 rounded-2xl border border-[#dde2dd] bg-white space-y-4"
          >
            <h2 className="font-display text-lg font-bold text-[#141414]">
              {texts.contactFormTitle}
            </h2>

            {sent && (
              <div
                role="status"
                className="p-4 rounded-xl bg-[#eef7ec] border border-[#cfe4cb] flex items-start gap-3 text-sm text-[#141414]"
              >
                <CheckCircle2
                  className="w-5 h-5 text-[#257a1b] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <p>
                  {sent === 'queued'
                    ? 'Message enregistré hors ligne : il sera envoyé automatiquement dès le retour du réseau.'
                    : 'Merci ! Votre message a bien été transmis à l’administrateur de l’ONG Kouri.'}
                </p>
              </div>
            )}

            <div className="hidden" aria-hidden="true">
              <label htmlFor="contact-hp">Ne pas remplir</label>
              <input
                id="contact-hp"
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
              />
            </div>

            <div>
              <label
                htmlFor="contact-name"
                className="block text-sm font-semibold text-[#141414] mb-1.5"
              >
                Nom complet *
              </label>
              <input
                id="contact-name"
                type="text"
                required
                maxLength={FIELD_LIMITS.fullNameMax}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Votre nom et prénom"
                className="w-full min-h-[46px] px-3.5 rounded-xl border border-[#c7cec7] focus:border-[#257a1b] text-sm text-[#141414]"
              />
            </div>

            <div>
              <label
                htmlFor="contact-info"
                className="block text-sm font-semibold text-[#141414] mb-1.5"
              >
                Téléphone ou e-mail *
              </label>
              <input
                id="contact-info"
                type="text"
                required
                maxLength={FIELD_LIMITS.emailMax}
                value={contactInfo}
                onChange={(e) => setContactInfo(e.target.value)}
                placeholder="+227 90 00 00 00 ou votre@email.com"
                className="w-full min-h-[46px] px-3.5 rounded-xl border border-[#c7cec7] focus:border-[#257a1b] text-sm text-[#141414]"
              />
            </div>

            <div>
              <label
                htmlFor="contact-subject"
                className="block text-sm font-semibold text-[#141414] mb-1.5"
              >
                Objet *
              </label>
              <input
                id="contact-subject"
                type="text"
                required
                maxLength={FIELD_LIMITS.subjectMax}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Renseignement, partenariat, presse…"
                className="w-full min-h-[46px] px-3.5 rounded-xl border border-[#c7cec7] focus:border-[#257a1b] text-sm text-[#141414]"
              />
            </div>

            <div>
              <label
                htmlFor="contact-msg"
                className="block text-sm font-semibold text-[#141414] mb-1.5"
              >
                Message *
              </label>
              <textarea
                id="contact-msg"
                required
                rows={4}
                maxLength={FIELD_LIMITS.messageMax}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Écrivez votre message ici…"
                className="w-full p-3.5 rounded-xl border border-[#c7cec7] focus:border-[#257a1b] text-sm text-[#141414] resize-y"
              />
            </div>

            {error && (
              <p
                role="alert"
                className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[48px] px-6 py-3 rounded-xl bg-[#257a1b] hover:bg-[#1a5c12] text-white font-semibold text-sm sm:text-base transition cursor-pointer disabled:opacity-60"
            >
              {submitting ? 'Envoi en cours…' : 'Envoyer le message'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
