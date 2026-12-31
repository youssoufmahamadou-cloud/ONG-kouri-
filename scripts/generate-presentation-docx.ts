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
const APP_URL =
  'https://ais-pre-cq63zjnpjr4a7undkgfyzd-642817559348.europe-west2.run.app';

const noBorder = { style: BorderStyle.NONE, size: 0, color: WHITE };
const thinBorder = { style: BorderStyle.SINGLE, size: 4, color: BORDER };
const greenBorder = { style: BorderStyle.SINGLE, size: 6, color: GREEN_BORDER };

function sectionHeading(num: string, title: string): Paragraph {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    keepNext: true,
    spacing: { before: 340, after: 140 },
    border: {
      bottom: { style: BorderStyle.SINGLE, size: 12, color: GREEN, space: 6 },
    },
    children: [
      new TextRun({
        text: `${num}.  `,
        bold: true,
        size: 30,
        color: GREEN,
        font: FONT,
      }),
      new TextRun({
        text: title,
        bold: true,
        size: 30,
        color: INK,
        font: FONT,
      }),
    ],
  });
}

function subHeading(title: string): Paragraph {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    keepNext: true,
    spacing: { before: 220, after: 80 },
    children: [
      new TextRun({
        text: title,
        bold: true,
        size: 24,
        color: GREEN_DARK,
        font: FONT,
      }),
    ],
  });
}

function bodyText(text: string, opts?: { boldPrefix?: string; spaceAfter?: number }): Paragraph {
  const children: TextRun[] = [];
  if (opts?.boldPrefix) {
    children.push(
      new TextRun({
        text: opts.boldPrefix,
        bold: true,
        size: 22,
        color: INK,
        font: FONT,
      })
    );
  }
  children.push(
    new TextRun({
      text,
      size: 22,
      color: INK,
      font: FONT,
    })
  );
  return new Paragraph({
    spacing: { after: opts?.spaceAfter ?? 110, line: 280 },
    children,
  });
}

function bulletItem(text: string, boldPrefix?: string): Paragraph {
  const children: TextRun[] = [];
  if (boldPrefix) {
    children.push(
      new TextRun({
        text: boldPrefix,
        bold: true,
        size: 21,
        color: INK,
        font: FONT,
      })
    );
  }
  children.push(
    new TextRun({
      text,
      size: 21,
      color: INK,
      font: FONT,
    })
  );
  return new Paragraph({
    bullet: { level: 0 },
    spacing: { after: 75, line: 265 },
    children,
  });
}

function calloutBox(title: string, lines: string[], bg = GREEN_SOFT, borderCol = GREEN_BORDER): Table {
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
            margins: { top: 160, bottom: 160, left: 220, right: 200 },
            children: [
              new Paragraph({
                spacing: { after: 70 },
                children: [
                  new TextRun({
                    text: title,
                    bold: true,
                    size: 22,
                    color: GREEN_DARK,
                    font: FONT,
                  }),
                ],
              }),
              ...lines.map(
                (line, idx) =>
                  new Paragraph({
                    spacing: { after: idx === lines.length - 1 ? 0 : 60, line: 260 },
                    children: [
                      new TextRun({
                        text: line,
                        size: 20,
                        color: INK,
                        font: FONT,
                      }),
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

function styledTable(headers: string[], rows: string[][], colWidths?: number[]): Table {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        tableHeader: true,
        children: headers.map(
          (h, i) =>
            new TableCell({
              width: colWidths ? { size: colWidths[i], type: WidthType.PERCENTAGE } : undefined,
              shading: { fill: GREEN, type: ShadingType.CLEAR },
              borders: { top: thinBorder, bottom: thinBorder, left: thinBorder, right: thinBorder },
              verticalAlign: VerticalAlign.CENTER,
              margins: { top: 120, bottom: 120, left: 140, right: 140 },
              children: [
                new Paragraph({
                  children: [
                    new TextRun({
                      text: h,
                      bold: true,
                      size: 20,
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
                  width: colWidths ? { size: colWidths[cIdx], type: WidthType.PERCENTAGE } : undefined,
                  shading: {
                    fill: rIdx % 2 === 1 ? SURFACE : WHITE,
                    type: ShadingType.CLEAR,
                  },
                  borders: { top: thinBorder, bottom: thinBorder, left: thinBorder, right: thinBorder },
                  verticalAlign: VerticalAlign.TOP,
                  margins: { top: 110, bottom: 110, left: 140, right: 140 },
                  children: [
                    new Paragraph({
                      spacing: { line: 250 },
                      children: [
                        new TextRun({
                          text: cell,
                          bold: cIdx === 0,
                          size: 20,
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

function spacer(after = 140): Paragraph {
  return new Paragraph({ spacing: { after }, children: [] });
}

async function generate() {
  const logoPath = path.resolve(process.cwd(), 'public/logo-kouri.png');
  const logoBuffer = fs.readFileSync(logoPath);

  const doc = new Document({
    creator: 'ONG Kouri',
    title: "Présentation de l'Application ONG Kouri",
    description:
      "Guide de présentation officiel de l'application web et mobile (PWA) de l'ONG Kouri — Diffa, Niger.",
    styles: {
      default: {
        document: {
          run: {
            font: FONT,
            size: 22,
            color: INK,
          },
        },
      },
    },
    sections: [
      {
        properties: {
          titlePage: true,
          page: {
            margin: {
              top: 1100,
              right: 1000,
              bottom: 1000,
              left: 1000,
            },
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
                    text: 'ONG Kouri — Présentation de l’application web & mobile',
                    size: 17,
                    color: MUTED,
                    font: FONT,
                  }),
                ],
              }),
            ],
          }),
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                border: {
                  top: { style: BorderStyle.SINGLE, size: 4, color: BORDER, space: 4 },
                },
                children: [
                  new TextRun({
                    text: '« Ensemble, préservons la race Kouri »  ·  Diffa, Niger  ·  Page ',
                    size: 17,
                    color: MUTED,
                    font: FONT,
                  }),
                  new TextRun({
                    children: [PageNumber.CURRENT],
                    size: 17,
                    color: MUTED,
                    font: FONT,
                  }),
                  new TextRun({
                    text: ' sur ',
                    size: 17,
                    color: MUTED,
                    font: FONT,
                  }),
                  new TextRun({
                    children: [PageNumber.TOTAL_PAGES],
                    size: 17,
                    color: MUTED,
                    font: FONT,
                  }),
                ],
              }),
            ],
          }),
        },
        children: [
          // ==================== PAGE DE COUVERTURE ====================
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
                            text: 'DOCUMENT DE PRÉSENTATION  ·  DIFFUSION OFFICIELLE',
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

          spacer(520),

          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 320 },
            children: [
              new ImageRun({
                data: logoBuffer,
                type: 'png',
                transformation: { width: 175, height: 175 },
              }),
            ],
          }),

          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 140 },
            children: [
              new TextRun({
                text: 'APPLICATION WEB & MOBILE',
                bold: true,
                size: 24,
                color: GREEN,
                font: FONT,
              }),
            ],
          }),

          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 180 },
            children: [
              new TextRun({
                text: 'ONG KOURI',
                bold: true,
                size: 62,
                color: INK,
                font: FONT,
              }),
            ],
          }),

          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 200, line: 300 },
            children: [
              new TextRun({
                text: 'Action pour le Développement et la Promotion\nde la Race Bovine Kouri',
                size: 28,
                color: MUTED,
                font: FONT,
              }),
            ],
          }),

          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 560 },
            children: [
              new TextRun({
                text: '« Ensemble, préservons la race Kouri »',
                italics: true,
                bold: true,
                size: 26,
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
                    margins: { top: 200, bottom: 200, left: 260, right: 260 },
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        spacing: { after: 100 },
                        children: [
                          new TextRun({
                            text: 'Lien d’accès à l’application',
                            bold: true,
                            size: 20,
                            color: GREEN_DARK,
                            font: FONT,
                          }),
                        ],
                      }),
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        spacing: { after: 120 },
                        children: [
                          new TextRun({
                            text: APP_URL,
                            size: 18,
                            color: INK,
                            font: FONT,
                          }),
                        ],
                      }),
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        children: [
                          new TextRun({
                            text: 'Installable sur téléphone Android et iPhone sans passer par un store  ·  Fonctionne même avec une connexion faible',
                            size: 19,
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

          spacer(720),

          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 60 },
            children: [
              new TextRun({
                text: 'Siège social : Diffa (Niger)',
                bold: true,
                size: 20,
                color: INK,
                font: FONT,
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 60 },
            children: [
              new TextRun({
                text: 'Créée le 9 avril 2001 à Niamey  ·  Réactualisée en juillet 2019',
                size: 19,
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
                size: 19,
                color: MUTED,
                font: FONT,
              }),
            ],
          }),

          new Paragraph({ children: [new PageBreak()] }),

          // ==================== 1. PRÉSENTATION DE L'ONG ====================
          sectionHeading('1', 'Présentation de l’ONG Kouri'),
          bodyText(
            'L’ONG Kouri — Action pour le Développement et la Promotion de la Race Bovine Kouri — est une organisation à but non lucratif, apolitique et non confessionnelle. Créée le 9 avril 2001 à Niamey et réactualisée en juillet 2019, elle a son siège à Diffa, au Niger.'
          ),
          bodyText(
            'Un monde rural où les conditions de vie des populations sont améliorées grâce au renforcement de leur résilience, pour un développement inclusif et durable.',
            { boldPrefix: 'Vision : ' }
          ),
          bodyText(
            'Réduire la pauvreté au Niger par le développement et la promotion de la race bovine Kouri.',
            { boldPrefix: 'Mission : ' }
          ),

          subHeading('Objectifs principaux'),
          bulletItem('Préserver la race bovine Kouri.'),
          bulletItem('Renforcer la résilience face à la sécheresse et aux changements climatiques.'),
          bulletItem('Restaurer les terres et les espèces fourragères.'),
          bulletItem('Alphabétiser les producteurs.'),
          bulletItem('Autonomiser les femmes et les jeunes.'),
          bulletItem('Prévenir les conflits et promouvoir la paix.'),

          subHeading('Valeurs et domaines d’intervention'),
          styledTable(
            ['Valeurs de l’ONG', 'Domaines d’intervention'],
            [
              ['Mérite', 'Sécurité alimentaire'],
              ['Esprit de bien servir les bénéficiaires', 'Développement socio-économique'],
              ['Respect des valeurs culturelles', 'Moyens de subsistance'],
              ['Intégrité', 'Protection'],
              ['Respect du genre', '—'],
            ],
            [50, 50]
          ),

          // ==================== 2. À QUOI SERT L'APPLICATION ? ====================
          sectionHeading('2', 'À quoi sert l’application ?'),
          bodyText(
            'L’application ONG Kouri est un outil moderne, simple et gratuit au démarrage, accessible aussi bien sur téléphone que sur ordinateur. Elle remplit deux grands rôles :'
          ),
          bulletItem(
            'présenter l’ONG, ses valeurs, ses actions et permettre à chacun de postuler gratuitement et facilement.',
            'Informer et rapprocher le public : '
          ),
          bulletItem(
            'offrir aux membres validés un espace privé pour communiquer, gérer les candidatures et publier des contenus en temps réel.',
            'Faciliter le travail de l’équipe : '
          ),
          spacer(80),
          calloutBox('Conçue pour les réalités du terrain', [
            '• Installable comme une vraie application sur téléphone Android et iPhone (sans Play Store).',
            '• Légère et rapide, adaptée aux smartphones d’entrée de gamme et aux connexions faibles.',
            '• Mode hors ligne : permet de consulter les informations récentes même sans réseau et met automatiquement les envois en attente jusqu’au retour d’Internet.',
            '• Identité visuelle sobre et lisible : vert, noir et blanc, avec le logo officiel de l’ONG Kouri et un menu en bas sur téléphone.',
          ]),

          // ==================== 3. ESPACE PUBLIC ====================
          sectionHeading('3', 'L’espace public (accessible à tous, sans compte)'),
          bodyText(
            'Tout visiteur peut ouvrir l’application et consulter librement les pages publiques, sans créer de compte :'
          ),

          styledTable(
            ['Page / Rubrique', 'Contenu et actions disponibles'],
            [
              [
                'Accueil',
                'Logo officiel, slogan « Ensemble, préservons la race Kouri » et trois gros boutons d’accès rapide : « Découvrir », « Postuler » et « Nous contacter ».',
              ],
              [
                'À propos',
                'Présentation officielle de l’ONG, historique (2001 / 2019), vision, mission, objectifs et valeurs.',
              ],
              [
                'Nos actions',
                'Les 4 domaines d’intervention, les réalisations (avec jusqu’à 3 photos par réalisation), la galerie photos et les actualités / annonces.',
              ],
              [
                'Candidatures (gratuit)',
                'Offres publiées par l’administrateur et dépôt de candidatures spontanées. Formulaire clair, pièces jointes adaptées au type, numéro de suivi unique et suivi confidentiel de l’avancement.',
              ],
              [
                'Contact',
                'Téléphone (+227 96 53 91 74), e-mail (ongkouri@yahoo.fr), formulaire de message direct, lien vers le site web et la page Facebook officielle.',
              ],
            ],
            [28, 72]
          ),

          subHeading('Zoom sur le dépôt de candidatures'),
          bulletItem('Mention explicite « Dépôt gratuit » : aucun frais n’est exigé.'),
          bulletItem(
            'La case « Emploi » s’active uniquement lorsqu’une offre d’emploi est publiée par l’administrateur. Sinon, les choix ouverts sont « Stage » et « Bénévolat ».',
            'Choix intelligent : '
          ),
          bulletItem(
            'Pour un Emploi : CV, Lettre de motivation, Diplôme et Attestations. Pour un Stage : CV et Demande de stage. Pour du Bénévolat : CV et Demande de bénévolat.',
            'Pièces jointes adaptées automatiquement : '
          ),
          bulletItem(
            'Les fichiers PDF ou Word (5 Mo max chacun) sont enregistrés directement de façon sécurisée dans l’espace administrateur (accessible uniquement par l’administrateur).',
            'Enregistrement direct des fichiers : '
          ),
          bulletItem(
            'Chaque candidat reçoit un code personnel (ex. : KR-2026-AB12CD) pour vérifier le statut de son dossier (Reçue, En étude, Retenue, Non retenue) sans exposer aucune donnée privée.',
            'Numéro de suivi : '
          ),
          bulletItem(
            'Protection contre les envois abusifs et case de consentement obligatoire sur l’utilisation des données.',
            'Confidentialité : '
          ),

          // ==================== 4. RÔLES ET ACCÈS ====================
          sectionHeading('4', 'Les rôles et droits d’accès'),
          bodyText(
            'L’accès aux outils internes est protégé par une connexion Google et une validation obligatoire effectuée par l’administrateur.'
          ),
          styledTable(
            ['Rôle', 'Qui est concerné ?', 'Accès autorisés'],
            [
              [
                'Visiteur',
                'Grand public, candidats, partenaires (sans compte)',
                'Espace public complet, dépôt de candidature gratuit, suivi par numéro et formulaire de contact.',
              ],
              [
                'Membre',
                'Membre de l’équipe dont le compte est validé',
                'Messagerie privée et de groupe, consultation de l’annuaire interne et gestion de son profil.',
              ],
              [
                'Chargé de programme',
                'Responsable d’activités (compte validé)',
                'Mêmes droits que Membre (et prochainement : création des activités/tâches et validation des rapports).',
              ],
              [
                'Administrateur',
                'Direction / administrateur désigné',
                'Accès complet : validation des comptes et rôles, gestion des candidatures et téléchargement des fichiers, messages de contact, offres, contenus, photos et logo.',
              ],
            ],
            [22, 28, 50]
          ),

          // ==================== 5. ESPACE ÉQUIPE & ADMIN ====================
          sectionHeading('5', 'L’espace équipe et le panneau administrateur'),

          subHeading('Messagerie d’équipe en temps réel'),
          bulletItem('Conversations privées (1 à 1) et discussions de groupe entre membres validés.'),
          bulletItem('Envoi de texte, de photos (compressées automatiquement), de fichiers et de courts messages vocaux.'),
          bulletItem('Indicateurs clairs de statut « envoyé » et « lu ».'),
          bulletItem('Fonctionnement hors ligne : les messages écrits sans réseau partent automatiquement dès le retour de la connexion.'),

          subHeading('Outils de gestion de l’administrateur'),
          bulletItem(
            'valider ou désactiver les comptes, attribuer les rôles, pré-inscrire un nouveau membre avec un message d’invitation prêt à copier (WhatsApp, SMS ou e-mail), et exporter l’annuaire en Excel.',
            'Membres & pré-inscriptions : '
          ),
          bulletItem(
            'rechercher par nom, téléphone, localité ou code KR-…, filtrer par statut ou type, ajouter une note interne, changer le statut (mis à jour automatiquement pour le candidat), télécharger directement chaque fichier PDF/Word, exporter la liste en Excel ou supprimer définitivement un dossier et ses pièces jointes.',
            'Candidatures : '
          ),
          bulletItem(
            'lire les messages reçus depuis la page Contact, les marquer lus/non lus ou les supprimer.',
            'Messages de contact : '
          ),
          bulletItem(
            'publier, masquer ou supprimer les offres d’emploi/stage/bénévolat, les réalisations (jusqu’à 3 photos), la galerie photos et les actualités / annonces. Les photos s’importent directement depuis le téléphone ou l’ordinateur sans avoir besoin de lien internet.',
            'Offres & Contenus publics : '
          ),
          bulletItem(
            'possibilité de remplacer le logo de l’ONG directement depuis l’application, sans republier.',
            'Logo : '
          ),

          // ==================== 6. INSTALLATION & MISES À JOUR ====================
          sectionHeading('6', 'Comment installer et mettre à jour l’application'),

          subHeading('Installer sur téléphone Android (Chrome)'),
          bulletItem('Ouvrez le lien de l’application dans Google Chrome.'),
          bulletItem('Appuyez sur le bouton « Installer l’application » (ou sur le menu ⋮ en haut à droite).'),
          bulletItem('Choisissez « Installer l’application » ou « Ajouter à l’écran d’accueil ».'),
          bulletItem('L’icône ONG Kouri apparaît sur votre téléphone comme une vraie application.'),

          subHeading('Installer sur iPhone (Safari)'),
          bulletItem('Ouvrez le lien de l’application dans Safari.'),
          bulletItem('Appuyez sur l’icône Partager (carré avec flèche vers le haut).'),
          bulletItem('Choisissez « Sur l’écran d’accueil », puis appuyez sur « Ajouter ».'),

          spacer(80),
          calloutBox('Comment obtenir les mises à jour ?', [
            'L’application vérifie automatiquement les nouveautés à chaque ouverture avec Internet.',
            'Si une ancienne version reste affichée en mémoire, descendez tout en bas de l’application et appuyez sur le bouton « Mettre à jour l’application » : il vide l’ancien cache et charge immédiatement la dernière version.',
          ]),

          // ==================== 7. SÉCURITÉ & COÛTS ====================
          sectionHeading('7', 'Sécurité, confidentialité et maîtrise des coûts'),
          bulletItem(
            'les coordonnées et pièces jointes des candidats ne sont accessibles que par le compte administrateur vérifié. Le suivi public affiche uniquement le statut général lié au code exact.',
            'Protection des données personnelles : '
          ),
          bulletItem(
            'chaque membre doit d’abord être approuvé par l’administrateur avant d’entrer dans l’espace équipe ou la messagerie.',
            'Accès équipe contrôlé : '
          ),
          bulletItem(
            'limitation automatique des envois, champ invisible anti-robot, vérification des formats et tailles de fichiers.',
            'Protection anti-abus : '
          ),
          bulletItem(
            'les photos de la galerie, des réalisations et de la messagerie sont redimensionnées et compressées automatiquement pour rester légères sur les téléphones et rester dans l’offre gratuite au démarrage.',
            'Coût maîtrisé : '
          ),
          bulletItem(
            'une vérification et une sauvegarde régulière des règles et des exports Excel (candidatures et annuaire) sont recommandées avant une large diffusion.',
            'Bonnes pratiques : '
          ),

          // ==================== 8. PROCHAINES ÉTAPES ====================
          sectionHeading('8', 'Prochaines évolutions prévues (Étape d)'),
          bodyText(
            'L’application a été construite par étapes pour être fiable dès aujourd’hui. Les modules complémentaires prévus pour la suite dans l’espace équipe sont :'
          ),
          bulletItem('Tableau de bord récapitulatif et annonces internes avec accusé de lecture.'),
          bulletItem('Agenda partagé avec rappels d’activités et de réunions.'),
          bulletItem('Suivi des tâches (responsable, échéance, priorité, avancement).'),
          bulletItem('Rapports de terrain (date, village, activité, bénéficiaires femmes / hommes / jeunes, difficultés, photos) avec mode hors ligne et export PDF.'),
          bulletItem('Annuaire enrichi et bibliothèque de documents partagés.'),

          spacer(200),

          // ==================== CONTACTS OFFICIELS ====================
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    shading: { fill: INK, type: ShadingType.CLEAR },
                    borders: { top: noBorder, bottom: noBorder, left: noBorder, right: noBorder },
                    margins: { top: 200, bottom: 200, left: 260, right: 260 },
                    children: [
                      new Paragraph({
                        spacing: { after: 90 },
                        children: [
                          new TextRun({
                            text: 'CONTACTS OFFICIELS — ONG KOURI',
                            bold: true,
                            size: 22,
                            color: WHITE,
                            font: FONT,
                          }),
                        ],
                      }),
                      new Paragraph({
                        spacing: { after: 55 },
                        children: [
                          new TextRun({
                            text: 'Siège : Diffa (Niger)  ·  Tél. : +227 96 53 91 74',
                            size: 20,
                            color: WHITE,
                            font: FONT,
                          }),
                        ],
                      }),
                      new Paragraph({
                        spacing: { after: 55 },
                        children: [
                          new TextRun({
                            text: 'E-mail : ongkouri@yahoo.fr',
                            size: 20,
                            color: WHITE,
                            font: FONT,
                          }),
                        ],
                      }),
                      new Paragraph({
                        spacing: { after: 55 },
                        children: [
                          new TextRun({
                            text: 'Site web : https://ongkouri.simdif.com',
                            size: 20,
                            color: WHITE,
                            font: FONT,
                          }),
                        ],
                      }),
                      new Paragraph({
                        spacing: { after: 55 },
                        children: [
                          new TextRun({
                            text: 'Facebook : https://www.facebook.com/profile.php?id=100078290706021',
                            size: 19,
                            color: WHITE,
                            font: FONT,
                          }),
                        ],
                      }),
                      new Paragraph({
                        children: [
                          new TextRun({
                            text: `Application : ${APP_URL}`,
                            size: 18,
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
          }),
        ],
      },
    ],
  });

  const buffer = await Packer.toBuffer(doc);
  const outPath = path.resolve(
    process.cwd(),
    'public/Presentation_Application_ONG_Kouri.docx'
  );
  fs.writeFileSync(outPath, buffer);
  console.log(`Generated: ${outPath} (${buffer.byteLength} bytes)`);
}

generate().catch((err) => {
  console.error(err);
  process.exit(1);
});
