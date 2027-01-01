import fs from 'fs';
import path from 'path';
import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  HeadingLevel,
  ImageRun,
  Packer,
  PageBreak,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
} from 'docx';

const GREEN = '257A1B';
const GREEN_DARK = '1A5C12';
const GREEN_SOFT = 'EEF7EC';
const GREEN_BORDER = 'CFE4CB';
const INK = '141414';
const MUTED = '4B524C';
const SURFACE = 'F5F7F5';
const BORDER = 'DDE2DD';
const WHITE = 'FFFFFF';

const FONT = 'Calibri';
const APP_URL = 'https://ong-kouri.vercel.app';
const DATE_LABEL = 'Janvier 2027';

const noBorder = { style: BorderStyle.NONE, size: 0, color: WHITE };
const thinBorder = { style: BorderStyle.SINGLE, size: 4, color: BORDER };
const greenBorder = { style: BorderStyle.SINGLE, size: 6, color: GREEN_BORDER };

function sectionHeading(num: string, title: string, before = 300): Paragraph {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    keepNext: true,
    spacing: { before, after: 120 },
    border: {
      bottom: { style: BorderStyle.SINGLE, size: 12, color: GREEN, space: 5 },
    },
    children: [
      new TextRun({ text: `${num}.  `, bold: true, size: 28, color: GREEN, font: FONT }),
      new TextRun({ text: title, bold: true, size: 28, color: INK, font: FONT }),
    ],
  });
}

function compactHeading(title: string, before = 200): Paragraph {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    keepNext: true,
    spacing: { before, after: 90 },
    border: {
      bottom: { style: BorderStyle.SINGLE, size: 10, color: GREEN, space: 4 },
    },
    children: [
      new TextRun({ text: title, bold: true, size: 25, color: INK, font: FONT }),
    ],
  });
}

function subHeading(title: string): Paragraph {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    keepNext: true,
    spacing: { before: 190, after: 70 },
    children: [
      new TextRun({ text: title, bold: true, size: 23, color: GREEN_DARK, font: FONT }),
    ],
  });
}

function bodyText(
  text: string,
  opts?: { boldPrefix?: string; spaceAfter?: number; size?: number }
): Paragraph {
  const size = opts?.size ?? 21;
  const children: TextRun[] = [];
  if (opts?.boldPrefix) {
    children.push(
      new TextRun({ text: opts.boldPrefix, bold: true, size, color: INK, font: FONT })
    );
  }
  children.push(new TextRun({ text, size, color: INK, font: FONT }));
  return new Paragraph({
    spacing: { after: opts?.spaceAfter ?? 95, line: 265 },
    children,
  });
}

function bulletItem(text: string, boldPrefix?: string, size = 20): Paragraph {
  const children: TextRun[] = [];
  if (boldPrefix) {
    children.push(
      new TextRun({ text: boldPrefix, bold: true, size, color: INK, font: FONT })
    );
  }
  children.push(new TextRun({ text, size, color: INK, font: FONT }));
  return new Paragraph({
    bullet: { level: 0 },
    spacing: { after: 65, line: 255 },
    children,
  });
}

function calloutBox(
  title: string,
  lines: string[],
  bg = GREEN_SOFT,
  borderCol = GREEN_BORDER
): Table {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            shading: { fill: bg, type: ShadingType.CLEAR },
            borders: {
              top: { style: BorderStyle.SINGLE, size: 6, color: borderCol },
              bottom: { style: BorderStyle.SINGLE, size: 6, color: borderCol },
              right: { style: BorderStyle.SINGLE, size: 6, color: borderCol },
              left: { style: BorderStyle.SINGLE, size: 24, color: GREEN },
            },
            margins: { top: 140, bottom: 140, left: 200, right: 180 },
            children: [
              new Paragraph({
                spacing: { after: 60 },
                children: [
                  new TextRun({
                    text: title,
                    bold: true,
                    size: 21,
                    color: GREEN_DARK,
                    font: FONT,
                  }),
                ],
              }),
              ...lines.map(
                (line, idx) =>
                  new Paragraph({
                    spacing: { after: idx === lines.length - 1 ? 0 : 50, line: 245 },
                    children: [
                      new TextRun({ text: line, size: 19, color: INK, font: FONT }),
                    ],
                  })
              ),
            ],
          }),
        ],
      }),
    ],
  });
}

function styledTable(
  headers: string[],
  rows: string[][],
  colWidths?: number[],
  fontSize = 19
): Table {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        tableHeader: true,
        children: headers.map(
          (h, i) =>
            new TableCell({
              width: colWidths
                ? { size: colWidths[i], type: WidthType.PERCENTAGE }
                : undefined,
              shading: { fill: GREEN, type: ShadingType.CLEAR },
              borders: {
                top: thinBorder,
                bottom: thinBorder,
                left: thinBorder,
                right: thinBorder,
              },
              verticalAlign: VerticalAlign.CENTER,
              margins: { top: 105, bottom: 105, left: 130, right: 130 },
              children: [
                new Paragraph({
                  children: [
                    new TextRun({
                      text: h,
                      bold: true,
                      size: fontSize,
                      color: WHITE,
                      font: FONT,
                    }),
                  ],
                }),
              ],
            })
        ),
      }),
      ...rows.map(
        (row, rIdx) =>
          new TableRow({
            children: row.map(
              (cell, cIdx) =>
                new TableCell({
                  width: colWidths
                    ? { size: colWidths[cIdx], type: WidthType.PERCENTAGE }
                    : undefined,
                  shading: {
                    fill: rIdx % 2 === 1 ? SURFACE : WHITE,
                    type: ShadingType.CLEAR,
                  },
                  borders: {
                    top: thinBorder,
                    bottom: thinBorder,
                    left: thinBorder,
                    right: thinBorder,
                  },
                  verticalAlign: VerticalAlign.TOP,
                  margins: { top: 95, bottom: 95, left: 130, right: 130 },
                  children: [
                    new Paragraph({
                      spacing: { line: 235 },
                      children: [
                        new TextRun({
                          text: cell,
                          bold: cIdx === 0,
                          size: fontSize,
                          color: INK,
                          font: FONT,
                        }),
                      ],
                    }),
                  ],
                })
            ),
          })
      ),
    ],
  });
}

function contactsBlock(): Table {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            shading: { fill: INK, type: ShadingType.CLEAR },
            borders: {
              top: noBorder,
              bottom: noBorder,
              left: noBorder,
              right: noBorder,
            },
            margins: { top: 170, bottom: 170, left: 230, right: 230 },
            children: [
              new Paragraph({
                spacing: { after: 75 },
                children: [
                  new TextRun({
                    text: 'CONTACTS OFFICIELS — ONG KOURI',
                    bold: true,
                    size: 21,
                    color: WHITE,
                    font: FONT,
                  }),
                ],
              }),
              new Paragraph({
                spacing: { after: 45 },
                children: [
                  new TextRun({
                    text: 'Siège social : Diffa (Niger)  ·  Tél. : +227 96 53 91 74  ·  E-mail : ongkouri@yahoo.fr',
                    size: 19,
                    color: WHITE,
                    font: FONT,
                  }),
                ],
              }),
              new Paragraph({
                spacing: { after: 45 },
                children: [
                  new TextRun({
                    text: 'Site web : https://ongkouri.simdif.com',
                    size: 18,
                    color: WHITE,
                    font: FONT,
                  }),
                ],
              }),
              new Paragraph({
                spacing: { after: 45 },
                children: [
                  new TextRun({
                    text: 'Facebook : https://www.facebook.com/profile.php?id=100078290706021',
                    size: 18,
                    color: WHITE,
                    font: FONT,
                  }),
                ],
              }),
              new Paragraph({
                children: [
                  new TextRun({
                    text: `Application web & mobile : ${APP_URL}`,
                    bold: true,
                    size: 19,
                    color: 'CFE4CB',
                    font: FONT,
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  });
}

function spacer(after = 110): Paragraph {
  return new Paragraph({ spacing: { after }, children: [] });
}

function standardFooter(label: string): Footer {
  return new Footer({
    children: [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        border: {
          top: { style: BorderStyle.SINGLE, size: 4, color: BORDER, space: 4 },
        },
        children: [
          new TextRun({
            text: `${label}  ·  Diffa, Niger  ·  Page `,
            size: 16,
            color: MUTED,
            font: FONT,
          }),
          new TextRun({ children: [PageNumber.CURRENT], size: 16, color: MUTED, font: FONT }),
          new TextRun({ text: ' sur ', size: 16, color: MUTED, font: FONT }),
          new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 16, color: MUTED, font: FONT }),
        ],
      }),
    ],
  });
}

// =====================================================================
// DOCUMENT 1 : PRÉSENTATION DÉTAILLÉE — MEMBRES DE L'ONG KOURI
// =====================================================================
function buildDetailedDoc(logoBuffer: Buffer): Document {
  return new Document({
    creator: 'ONG Kouri',
    title: 'Guide détaillé de l’application — Membres ONG Kouri',
    description:
      'Présentation et guide d’utilisation détaillé de l’application web et mobile (PWA & APK Android) destiné aux membres et à l’administration de l’ONG Kouri.',
    styles: {
      default: {
        document: {
          run: { font: FONT, size: 21, color: INK },
        },
      },
    },
    sections: [
      {
        properties: {
          titlePage: true,
          page: {
            margin: { top: 980, right: 950, bottom: 920, left: 950 },
          },
        },
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                border: {
                  bottom: { style: BorderStyle.SINGLE, size: 4, color: BORDER, space: 4 },
                },
                children: [
                  new TextRun({
                    text: 'ONG Kouri — Guide détaillé de l’application (Usage interne équipe)',
                    size: 16,
                    color: MUTED,
                    font: FONT,
                  }),
                ],
              }),
            ],
          }),
        },
        footers: {
          default: standardFooter('ONG Kouri — Guide interne des membres'),
        },
        children: [
          // --- Page de couverture ---
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    shading: { fill: GREEN, type: ShadingType.CLEAR },
                    borders: { top: noBorder, bottom: noBorder, left: noBorder, right: noBorder },
                    margins: { top: 120, bottom: 120, left: 200, right: 200 },
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        children: [
                          new TextRun({
                            text: 'PRÉSENTATION DÉTAILLÉE  ·  MEMBRES DE L’ONG KOURI',
                            bold: true,
                            size: 19,
                            color: WHITE,
                            font: FONT,
                          }),
                        ],
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),

          spacer(460),

          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 280 },
            children: [
              new ImageRun({
                data: logoBuffer,
                type: 'png',
                transformation: { width: 170, height: 170 },
              }),
            ],
          }),

          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 120 },
            children: [
              new TextRun({
                text: 'GUIDE COMPLET D’UTILISATION & D’ADMINISTRATION',
                bold: true,
                size: 22,
                color: GREEN,
                font: FONT,
              }),
            ],
          }),

          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 150 },
            children: [
              new TextRun({
                text: 'ONG KOURI',
                bold: true,
                size: 60,
                color: INK,
                font: FONT,
              }),
            ],
          }),

          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 180, line: 290 },
            children: [
              new TextRun({
                text: 'Action pour le Développement et la Promotion\nde la Race Bovine Kouri',
                size: 26,
                color: MUTED,
                font: FONT,
              }),
            ],
          }),

          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 480 },
            children: [
              new TextRun({
                text: '« Ensemble, préservons la race Kouri »',
                italics: true,
                bold: true,
                size: 25,
                color: GREEN_DARK,
                font: FONT,
              }),
            ],
          }),

          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    shading: { fill: GREEN_SOFT, type: ShadingType.CLEAR },
                    borders: {
                      top: greenBorder,
                      bottom: greenBorder,
                      left: greenBorder,
                      right: greenBorder,
                    },
                    margins: { top: 200, bottom: 200, left: 250, right: 250 },
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        spacing: { after: 80 },
                        children: [
                          new TextRun({
                            text: 'Adresse officielle de l’application',
                            bold: true,
                            size: 20,
                            color: GREEN_DARK,
                            font: FONT,
                          }),
                        ],
                      }),
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        spacing: { after: 100 },
                        children: [
                          new TextRun({
                            text: APP_URL,
                            bold: true,
                            size: 24,
                            color: INK,
                            font: FONT,
                          }),
                        ],
                      }),
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        children: [
                          new TextRun({
                            text: 'Application Android officielle (ONG-Kouri.apk)  ·  iPhone (Safari)  ·  Ordinateur  ·  Mode faible connexion',
                            size: 18,
                            color: MUTED,
                            font: FONT,
                          }),
                        ],
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),

          spacer(620),

          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 55 },
            children: [
              new TextRun({
                text: `Édition mise à jour : ${DATE_LABEL}  ·  Siège social : Diffa (Niger)`,
                bold: true,
                size: 19,
                color: INK,
                font: FONT,
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 50 },
            children: [
              new TextRun({
                text: 'Créée le 9 avril 2001 à Niamey  ·  Réactualisée en juillet 2019',
                size: 18,
                color: MUTED,
                font: FONT,
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [
              new TextRun({
                text: 'Tél. : +227 96 53 91 74  ·  E-mail : ongkouri@yahoo.fr',
                size: 18,
                color: MUTED,
                font: FONT,
              }),
            ],
          }),

          new Paragraph({ children: [new PageBreak()] }),

          // --- 1. Identité de l'ONG ---
          sectionHeading('1', 'Rappel sur l’ONG Kouri et objectifs de l’outil', 100),
          bodyText(
            'L’ONG Kouri — Action pour le Développement et la Promotion de la Race Bovine Kouri — est une organisation à but non lucratif, apolitique et non confessionnelle, créée le 9 avril 2001 à Niamey, réactualisée en juillet 2019, avec son siège social à Diffa (Niger).'
          ),
          bodyText(
            'Un monde rural où les conditions de vie des populations sont améliorées grâce au renforcement de leur résilience, pour un développement inclusif et durable.',
            { boldPrefix: 'Vision : ' }
          ),
          bodyText(
            'Réduire la pauvreté au Niger par le développement et la promotion de la race bovine Kouri.',
            { boldPrefix: 'Mission : ' }
          ),
          styledTable(
            ['Objectifs principaux', 'Valeurs', 'Domaines d’intervention'],
            [
              ['Préserver la race bovine Kouri', 'Mérite', 'Sécurité alimentaire'],
              ['Renforcer la résilience climatique', 'Esprit de bien servir', 'Développement socio-économique'],
              ['Restaurer terres et fourrages', 'Respect culturel', 'Moyens de subsistance'],
              ['Alphabétiser les producteurs', 'Intégrité', 'Protection'],
              ['Autonomiser femmes et jeunes / Paix', 'Respect du genre', '—'],
            ],
            [40, 28, 32],
            18
          ),
          spacer(90),
          calloutBox('Pourquoi cette application pour notre équipe ?', [
            '• Centraliser nos informations officielles, nos actions de terrain, nos offres et les candidatures en un seul endroit.',
            '• Échanger plus vite en interne : messages texte, photos, fichiers, liens, vocaux jusqu’à 2 minutes, appels vocaux et vidéo gratuits.',
            '• Travailler même en zone à faible réseau grâce au cache local et à la mise en file d’attente des messages.',
            '• Permettre à l’administrateur de modifier les textes, le logo et les publications en direct, sans dépendre d’un informaticien.',
          ]),

          // --- 2. Installation & Mises à jour ---
          sectionHeading('2', 'Installation sur téléphone, APK Android et mises à jour'),
          subHeading('A. Sur Android — Installer le fichier APK officiel (recommandé)'),
          bulletItem(`Ouvrez ${APP_URL} dans Google Chrome sur le téléphone.`),
          bulletItem('Appuyez sur le bouton « Télécharger l’appli (.apk) » pour récupérer ONG-Kouri.apk.'),
          bulletItem('Ouvrez le fichier téléchargé, autorisez si demandé l’installation depuis le navigateur, puis validez « Installer ».'),
          bulletItem('L’icône ONG Kouri apparaît sur l’écran d’accueil et s’ouvre comme une application mobile complète.'),

          subHeading('B. Sur Android (Chrome sans APK) ou ordinateur'),
          bulletItem('Ouvrez le menu ⋮ du navigateur puis choisissez « Installer l’application » ou « Ajouter à l’écran d’accueil ».'),

          subHeading('C. Sur iPhone (Safari)'),
          bulletItem('Ouvrez le lien dans Safari, appuyez sur Partager (carré avec flèche vers le haut), choisissez « Sur l’écran d’accueil » puis « Ajouter ».'),

          subHeading('D. Obtenir les nouveautés'),
          bodyText(
            'L’application vérifie automatiquement les mises à jour à chaque ouverture avec Internet. Si une ancienne version reste affichée, descendez tout en bas de la page et appuyez sur « Mettre à jour l’application » pour rafraîchir le cache.'
          ),

          // --- 3. Espace public ---
          sectionHeading('3', 'L’espace public (visible par tous, sans compte)'),
          styledTable(
            ['Page', 'Ce que voient les visiteurs, candidats et partenaires'],
            [
              [
                'Accueil',
                'Logo officiel, slogan, repères officiels (2001 / 2019 / Diffa), trois boutons principaux (Découvrir, Postuler, Nous contacter), bouton d’installation APK/PWA et aperçu des 4 domaines.',
              ],
              [
                'À propos',
                'Vision, mission, objectifs, valeurs et informations complémentaires renseignées par l’administrateur (historique, organigramme, agrément, partenaires, zones d’intervention). Les rubriques vides restent masquées.',
              ],
              [
                'Nos actions',
                'Filtres (Tout, Domaines, Réalisations, Galerie, Actualités), jusqu’à 3 photos par réalisation, clic plein écran sur chaque image (zoom, téléchargement, flèches), et bouton « Activer les alertes » pour recevoir les nouvelles publications.',
              ],
              [
                'Candidatures (gratuit)',
                'Offres publiées, candidatures spontanées (Emploi actif uniquement lorsqu’une offre d’emploi est ouverte ; sinon Stage et Bénévolat), pièces jointes adaptées automatiquement (PDF/Word 5 Mo max), code de suivi unique KR-AAAA-XXXXXX et onglet de suivi confidentiel.',
              ],
              [
                'Contact',
                'Téléphone, e-mail, formulaire direct transmis à l’administrateur, liens vers le site web et la page Facebook officielle.',
              ],
            ],
            [24, 76],
            18
          ),

          // --- 4. Connexion et Rôles ---
          sectionHeading('4', 'Connexion équipe, validation et droits par rôle'),
          bodyText(
            'Pour entrer dans l’espace interne, appuyez sur le bouton « Équipe » en haut de l’écran puis connectez-vous avec votre compte Google. Par sécurité, tout nouveau compte est automatiquement placé « En attente » jusqu’à validation par l’administrateur.'
          ),
          styledTable(
            ['Rôle', 'Accès autorisés'],
            [
              ['Visiteur (sans compte)', 'Toutes les pages publiques, alertes sur les publications, dépôt gratuit de candidature et suivi par code KR-….'],
              ['Membre (compte validé)', 'Messagerie privée et de groupe, vocaux 2 min, partage fichier/lien, visualiseur intégré, appels vocaux et vidéo, annuaire interne et profil personnel.'],
              ['Chargé de programme (validé)', 'Mêmes accès que Membre (messagerie, appels et profil uniquement). Aucun accès aux fonctions de gestion.'],
              ['Administrateur (exclusif)', 'Seul rôle autorisé à effectuer toutes les gestions : validation/désactivation des comptes, pré-inscriptions, candidatures et téléchargement des CV/pièces, messages Contact, offres, publications, textes du site, logo et rubriques « À propos ».'],
            ],
            [28, 72],
            18
          ),

          new Paragraph({ children: [new PageBreak()] }),

          // --- 5. Messagerie détaillée ---
          sectionHeading('5', 'Guide pratique de la messagerie d’équipe', 80),
          bodyText(
            'La messagerie permet aux membres validés de communiquer rapidement en privé (1 à 1) ou en groupe (ex. : équipe terrain Diffa, bureau, projet spécifique), avec indicateurs « envoyé » et « lu » et envoi automatique dès le retour du réseau si un message est rédigé hors ligne.'
          ),

          styledTable(
            ['Fonctionnalité', 'Comment l’utiliser dans la messagerie'],
            [
              [
                'Nouvelle discussion / groupe',
                'Appuyez sur « Nouveau », choisissez Privée ou Groupe, donnez un nom au groupe si besoin, cochez les collègues validés puis appuyez sur « Ouvrir la discussion ».',
              ],
              [
                'Mode plein écran',
                'En haut à droite de la discussion, appuyez sur « Plein écran » pour lire et écrire confortablement sur toute la hauteur de l’écran (bouton « Réduire » ou touche Échap pour revenir).',
              ],
              [
                'Messages vocaux (jusqu’à 2 min)',
                'Appuyez sur l’icône micro pour enregistrer jusqu’à 120 secondes (compteur 0:00 / 2:00). Appuyez sur le carré rouge pour envoyer, ou sur la croix (×) pour annuler. La durée réelle s’affiche dans la bulle.',
              ],
              [
                'Photos compressées',
                'Appuyez sur l’icône image pour envoyer une photo depuis votre téléphone : elle est compressée automatiquement pour économiser vos données Internet.',
              ],
              [
                'Pièces jointes : 2 boutons clairs',
                'Appuyez sur le trombone : choisissez soit « Fichier » (partage le nom et la taille d’un document jusqu’à 5 Mo), soit « Lien » (partage un lien Google Drive, PDF, image, vidéo ou site web avec un titre).',
              ],
              [
                'Visualiseur intégré (images & vidéos)',
                'Touchez n’importe quelle photo pour l’ouvrir en plein écran avec zoom, téléchargement et flèches. Pour un lien vidéo direct (.mp4, .webm, .mov), YouTube, Vimeo ou Google Drive, appuyez sur « Visualiser ici » pour regarder sans quitter l’application.',
              ],
              [
                'Appels vocaux et vidéo (gratuits)',
                'En haut de chaque discussion (privée ou groupe), utilisez l’icône Téléphone (appel vocal) ou Caméra (appel vidéo). L’appel s’ouvre dans l’application (sans compte à créer, serveur communautaire Jitsi meet.ffmuc.net) et envoie une carte « Rejoindre l’appel » dans le fil. Utilisez le bouton rouge « Raccrocher » pour terminer, ou « Navigateur » si le téléphone bloque le micro/la caméra.',
              ],
              [
                'Notifications en temps réel',
                'Appuyez sur l’icône Cloche à côté de « Nouveau » dans la liste des conversations pour activer les alertes de messages, publications et offres (bandeau dans l’application + notification du téléphone).',
              ],
            ],
            [29, 71],
            18
          ),

          spacer(90),
          calloutBox('À savoir sur les notifications et les appels (formule gratuite)', [
            '• Les notifications de messages, de publications et d’appels fonctionnent en temps réel tant que l’application est ouverte ou en arrière-plan.',
            '• Pour faire sonner un téléphone totalement fermé ou verrouillé comme WhatsApp, il faudra ultérieurement activer un serveur push dédié (Firebase Cloud Messaging).',
            '• L’onglet « Fichier » du trombone partage les informations du fichier (nom et taille) : pour permettre aux collègues de télécharger un gros document PDF ou Word, déposez-le sur Google Drive et partagez son lien via l’onglet « Lien ».',
          ]),

          // --- 6. Guide Administrateur ---
          sectionHeading('6', 'Guide du panneau Administrateur (6 onglets)'),
          bodyText(
            'Toutes les fonctions de gestion sont strictement réservées au compte administrateur vérifié (les visiteurs, membres et chargés de programme ne voient pas cet onglet et ne peuvent rien modifier dans la base de données). En haut du panneau figurent également les deux présentations Word (.docx) téléchargeables.'
          ),
          bulletItem(
            'valider les comptes en attente, désactiver un accès, changer le rôle (Membre, Chargé de programme, Administrateur), pré-inscrire un collègue avec message d’invitation prêt à copier (WhatsApp / SMS / e-mail) et exporter l’annuaire au format Excel.',
            '1. Membres : '
          ),
          bulletItem(
            'rechercher par nom, téléphone, localité ou code KR-…, filtrer par type/statut, ajouter une note interne, modifier le statut (visible instantanément par le candidat via son code), télécharger directement chaque PDF/Word, exporter en Excel ou supprimer définitivement un dossier et ses pièces jointes.',
            '2. Candidatures : '
          ),
          bulletItem(
            'consulter les messages envoyés depuis la page Contact, marquer comme lu/non lu ou supprimer.',
            '3. Contacts : '
          ),
          bulletItem(
            'publier, masquer, modifier ou supprimer les offres (emploi, stage, bénévolat), les réalisations (jusqu’à 3 photos importées depuis le téléphone), la galerie photos et les actualités / annonces. La publication déclenche automatiquement une alerte pour les visiteurs ayant activé les notifications.',
            '4. Offres & Contenus : '
          ),
          bulletItem(
            'modifier en direct presque tous les textes du site public (titres, slogan, coordonnées, textes d’accueil, domaines, contact, pied de page) par rubrique, avec recherche, réinitialisation par champ ou complète.',
            '5. Textes : '
          ),
          bulletItem(
            'remplacer le logo officiel sans republier l’application, et remplir ou masquer les rubriques de la page « À propos » (historique, organigramme, agrément, partenaires, zones d’intervention).',
            '6. Logo & À propos : '
          ),

          // --- 7. Sécurité, coûts & bonnes pratiques ---
          sectionHeading('7', 'Sécurité, confidentialité et bonnes pratiques'),
          bulletItem(
            'Les coordonnées complètes et fichiers PDF/Word des candidats sont strictement réservés à l’administrateur. Le suivi public par code KR-… n’affiche aucune donnée personnelle.',
            'Confidentialité des candidatures : '
          ),
          bulletItem(
            'Les photos (publications et messagerie) sont compressées automatiquement et les vocaux sont encodés de façon légère afin de rester rapides sur le réseau mobile et économiser le quota gratuit Firebase.',
            'Maîtrise des coûts et du réseau : '
          ),
          bulletItem(
            'Exportez régulièrement les candidatures et l’annuaire en Excel pour conserver une sauvegarde locale. Vérifiez aussi périodiquement la liste des comptes validés et désactivez les membres ayant quitté l’ONG.',
            'Sauvegardes et hygiène d’accès : '
          ),

          // --- 8. Prochaines évolutions ---
          sectionHeading('8', 'Évolutions possibles pour la suite'),
          bulletItem('Tableau de bord interne (indicateurs d’activités et annonces avec accusé de lecture).'),
          bulletItem('Agenda partagé avec rappels de réunions et de missions terrain.'),
          bulletItem('Suivi des tâches (responsable, échéance, priorité, avancement).'),
          bulletItem('Rapports de terrain hors ligne (village, bénéficiaires femmes / hommes / jeunes, difficultés, photos) avec export PDF.'),
          bulletItem('Notifications push serveur (Firebase Cloud Messaging) pour alerter même application fermée.'),

          spacer(150),
          contactsBlock(),
        ],
      },
    ],
  });
}

// =====================================================================
// DOCUMENT 2 : PRÉSENTATION RÉSUMÉE — PARTENAIRES & PUBLIC EXTERNE
// =====================================================================
function buildSummaryDoc(logoBuffer: Buffer): Document {
  return new Document({
    creator: 'ONG Kouri',
    title: 'Présentation résumée de l’application — ONG Kouri',
    description:
      'Fiche de présentation synthétique (2 pages) de l’application web et mobile ONG Kouri à destination des partenaires, bailleurs, institutions et visiteurs.',
    styles: {
      default: {
        document: {
          run: { font: FONT, size: 20, color: INK },
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            margin: { top: 680, right: 820, bottom: 680, left: 820 },
          },
        },
        footers: {
          default: standardFooter('« Ensemble, préservons la race Kouri »'),
        },
        children: [
          // --- En-tête visuel compact (Page 1) ---
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    width: { size: 22, type: WidthType.PERCENTAGE },
                    shading: { fill: GREEN_SOFT, type: ShadingType.CLEAR },
                    borders: { top: greenBorder, bottom: greenBorder, left: greenBorder, right: noBorder },
                    verticalAlign: VerticalAlign.CENTER,
                    margins: { top: 140, bottom: 140, left: 160, right: 120 },
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        children: [
                          new ImageRun({
                            data: logoBuffer,
                            type: 'png',
                            transformation: { width: 92, height: 92 },
                          }),
                        ],
                      }),
                    ],
                  }),
                  new TableCell({
                    width: { size: 78, type: WidthType.PERCENTAGE },
                    shading: { fill: GREEN, type: ShadingType.CLEAR },
                    borders: { top: greenBorder, bottom: greenBorder, left: noBorder, right: greenBorder },
                    verticalAlign: VerticalAlign.CENTER,
                    margins: { top: 150, bottom: 150, left: 220, right: 200 },
                    children: [
                      new Paragraph({
                        spacing: { after: 40 },
                        children: [
                          new TextRun({
                            text: 'FICHE DE PRÉSENTATION  ·  APPLICATION WEB & MOBILE',
                            bold: true,
                            size: 16,
                            color: 'CFE4CB',
                            font: FONT,
                          }),
                        ],
                      }),
                      new Paragraph({
                        spacing: { after: 40 },
                        children: [
                          new TextRun({
                            text: 'ONG KOURI',
                            bold: true,
                            size: 40,
                            color: WHITE,
                            font: FONT,
                          }),
                        ],
                      }),
                      new Paragraph({
                        spacing: { after: 45 },
                        children: [
                          new TextRun({
                            text: 'Action pour le Développement et la Promotion de la Race Bovine Kouri',
                            size: 19,
                            color: WHITE,
                            font: FONT,
                          }),
                        ],
                      }),
                      new Paragraph({
                        children: [
                          new TextRun({
                            text: '« Ensemble, préservons la race Kouri »  ·  Diffa, Niger',
                            italics: true,
                            size: 18,
                            color: 'EEF7EC',
                            font: FONT,
                          }),
                        ],
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),

          spacer(100),

          // Bandeau lien d'accès rapide
          calloutBox(
            'Accéder à l’application en un clic',
            [
              `Site & application : ${APP_URL}   ·   Fichier Android officiel : ONG-Kouri.apk (disponible depuis le bouton « Télécharger l’appli (.apk) »)   ·   Également installable sur iPhone via Safari.`,
            ]
          ),

          compactHeading('Qui est l’ONG Kouri ?', 220),
          bodyText(
            'Organisation à but non lucratif, apolitique et non confessionnelle créée le 9 avril 2001 à Niamey (réactualisée en juillet 2019), basée à Diffa au Niger. Elle œuvre pour réduire la pauvreté par la préservation et la promotion de la race bovine Kouri, la résilience face aux changements climatiques, l’autonomisation des femmes et des jeunes, la prévention des conflits et la paix.',
            { spaceAfter: 100, size: 19 }
          ),

          styledTable(
            ['Vision', 'Mission', '4 domaines d’intervention'],
            [
              [
                'Un monde rural résilient aux conditions de vie améliorées, pour un développement inclusif et durable.',
                'Réduire la pauvreté au Niger par le développement et la promotion de la race bovine Kouri.',
                '• Sécurité alimentaire\n• Développement socio-économique\n• Moyens de subsistance\n• Protection',
              ],
            ],
            [34, 33, 33],
            18
          ),

          compactHeading('L’application ONG Kouri en 3 points forts', 220),
          bulletItem(
            'Tout visiteur découvre nos actions, nos réalisations illustrées, nos offres et peut déposer une candidature gratuite avec un suivi transparent par code unique.',
            'Ouverte, claire et gratuite : ',
            19
          ),
          bulletItem(
            'Accessible en ligne ou installée directement sur Android (.apk) et iPhone (Safari), conçue pour les téléphones modestes et les faibles connexions.',
            'Pensée pour le terrain : ',
            19
          ),
          bulletItem(
            'Un espace privé sécurisé permet à l’équipe de coordonner ses activités (messagerie, vocaux, fichiers/liens, appels audio et vidéo gratuits) et de publier en temps réel.',
            'Un outil de travail complet : ',
            19
          ),

          compactHeading('Aperçu des valeurs', 180),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  'Mérite',
                  'Esprit de bien servir',
                  'Respect culturel',
                  'Intégrité',
                  'Respect du genre',
                ].map(
                  (val) =>
                    new TableCell({
                      width: { size: 20, type: WidthType.PERCENTAGE },
                      shading: { fill: SURFACE, type: ShadingType.CLEAR },
                      borders: { top: thinBorder, bottom: thinBorder, left: thinBorder, right: thinBorder },
                      verticalAlign: VerticalAlign.CENTER,
                      margins: { top: 90, bottom: 90, left: 70, right: 70 },
                      children: [
                        new Paragraph({
                          alignment: AlignmentType.CENTER,
                          children: [
                            new TextRun({
                              text: val,
                              bold: true,
                              size: 17,
                              color: GREEN_DARK,
                              font: FONT,
                            }),
                          ],
                        }),
                      ],
                    })
                ),
              }),
            ],
          }),

          new Paragraph({ children: [new PageBreak()] }),

          // ==================== PAGE 2 : FONCTIONNALITÉS & ACCÈS ====================
          compactHeading('Fonctionnalités principales de l’application', 60),
          styledTable(
            ['Espace', 'Ce que permet l’application'],
            [
              [
                'Présentation officielle',
                'Pages Accueil et À propos (mission, vision, objectifs, valeurs, historique, partenaires et zones d’intervention modifiables en direct).',
              ],
              [
                'Nos actions & galerie',
                'Réalisations (jusqu’à 3 photos chacune), galerie photos et actualités avec visualiseur plein écran (zoom, téléchargement, navigation) et bouton « Activer les alertes ».',
              ],
              [
                'Candidatures en ligne (gratuit)',
                'Offres d’emploi, stages et bénévolat, dépôt de pièces jointes PDF/Word sécurisées, code personnel (KR-…) pour suivre le statut en toute confidentialité.',
              ],
              [
                'Messagerie interne d’équipe',
                'Discussions privées et de groupe avec mode hors ligne, plein écran, messages vocaux jusqu’à 2 min, photos compressées et partage clair Fichier / Lien.',
              ],
              [
                'Appels audio & vidéo intégrés',
                'Appels 1-à-1 ou en groupe directement dans l’application (sans compte externe à créer) avec notification de l’invitation dans la discussion.',
              ],
              [
                'Lecteur multimédia intégré',
                'Lecture directe dans l’application des images (zoom/téléchargement) et des vidéos (.mp4, YouTube, Vimeo, Google Drive).',
              ],
              [
                'Gestion réservée à l’administrateur',
                'Toutes les gestions (comptes, candidatures, messages Contact, offres, publications, textes, logo et export Excel) sont strictement réservées à l’administrateur.',
              ],
            ],
            [30, 70],
            18
          ),

          compactHeading('Comment y accéder en 3 étapes ?', 230),
          styledTable(
            ['Étape', 'Sur téléphone Android', 'Sur iPhone / Ordinateur'],
            [
              [
                '1. Ouvrir',
                `Aller sur ${APP_URL} dans Chrome.`,
                `Aller sur ${APP_URL} dans Safari ou Chrome.`,
              ],
              [
                '2. Installer',
                'Appuyer sur « Télécharger l’appli (.apk) » puis installer ONG-Kouri.apk.',
                'Sur iPhone : Partager → « Sur l’écran d’accueil » → Ajouter.',
              ],
              [
                '3. Utiliser',
                'Consulter librement ou appuyer sur « Équipe » pour se connecter.',
                'Activer les alertes sur « Nos actions » pour suivre nos nouveautés.',
              ],
            ],
            [16, 42, 42],
            18
          ),

          spacer(140),
          calloutBox('Sécurité & gratuité pour le public', [
            '• Le dépôt de candidature est entièrement gratuit : les documents transmis sont protégés et visibles uniquement par la direction de l’ONG Kouri.',
            '• L’accès à la messagerie et aux appels internes nécessite une connexion Google et la validation préalable de l’administrateur.',
            '• L’application est optimisée pour fonctionner même lorsque la connexion Internet est faible ou intermittente.',
          ]),

          spacer(180),
          contactsBlock(),

          spacer(80),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [
              new TextRun({
                text: `Version synthétique — ${DATE_LABEL}  ·  Un guide détaillé est disponible pour les membres de l’ONG Kouri.`,
                italics: true,
                size: 16,
                color: MUTED,
                font: FONT,
              }),
            ],
          }),
        ],
      },
    ],
  });
}

async function main() {
  const logoPath = path.resolve(process.cwd(), 'public/logo-kouri.png');
  const logoBuffer = fs.readFileSync(logoPath);

  const detailedDoc = buildDetailedDoc(logoBuffer);
  const detailedBuf = await Packer.toBuffer(detailedDoc);
  const detailedOut = path.resolve(
    process.cwd(),
    'public/Presentation_Detaillee_Membres_ONG_Kouri.docx'
  );
  fs.writeFileSync(detailedOut, detailedBuf);
  console.log(`Generated detailed: ${detailedOut} (${detailedBuf.byteLength} bytes)`);

  const summaryDoc = buildSummaryDoc(logoBuffer);
  const summaryBuf = await Packer.toBuffer(summaryDoc);
  const summaryOut = path.resolve(
    process.cwd(),
    'public/Presentation_Resume_ONG_Kouri.docx'
  );
  fs.writeFileSync(summaryOut, summaryBuf);
  console.log(`Generated summary: ${summaryOut} (${summaryBuf.byteLength} bytes)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
