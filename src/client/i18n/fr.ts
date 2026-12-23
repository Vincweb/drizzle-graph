import type { Badge, GraphWarning } from '../../shared/types'
import type { Failure } from '../api'
import type { Strings } from './en'
import { typeset } from './typeset'

/** In French, one and a half is still singular, and so is none. */
const word =
  (one: string, many = `${one}s`) =>
  (count: number) =>
    count < 2 ? one : many

/** The badges by kind. Anything else keeps the label the server gave it. */
const BADGES: Record<string, [sign: string, word: (count: number) => string]> = {
  table: ['+', word('table')],
  'table-': ['−', word('table')],
  'column+': ['+', word('col.', 'col.')],
  'column-': ['−', word('col.', 'col.')],
  'constraint+': ['+', word('contrainte')],
  'constraint-': ['−', word('contrainte')],
  rename: ['', word('renommage')],
  alter: ['', word('alter', 'alter')],
  'index+': ['+', word('index', 'index')],
  'index-': ['−', word('index', 'index')],
  'matview+': ['+', word('vue mat.', 'vues mat.')],
  'matview-': ['−', word('vue mat.', 'vues mat.')],
  refresh: ['', word('refresh', 'refresh')],
  'view+': ['+', word('vue')],
  'view-': ['−', word('vue')],
  function: ['', word('fonction')],
  trigger: ['', word('trigger')],
  type: ['', word('enum')],
  sequence: ['', word('séquence')],
  extension: ['', word('extension')],
  data: ['', word('écriture')],
  do: ['', word('bloc DO', 'blocs DO')],
  maintenance: ['', word('maintenance', 'maintenance')],
  other: ['', word('autre')],
}

const badge = ({ kind, count, label }: Badge) => {
  const [sign, name] = BADGES[kind] ?? []
  return name ? `${sign}${count} ${name(count)}` : label
}

const warning = ({ kind, parent, message }: GraphWarning) => {
  switch (kind) {
    case 'unresolved-parent':
      return `cite ${parent} dans prevIds, mais aucun dossier ne déclare ce snapshot`
    case 'order':
      return `est classée avant son parent ${parent} : un outil qui suit l’ordre des noms de dossier la lancerait en premier`
    case 'missing-sql':
      return 'a un snapshot.json mais pas de migration.sql'
    default:
      return message
  }
}

const failure = ({ kind, folders, message }: Failure) => {
  const [first = ''] = folders
  switch (kind) {
    case 'conflict-markers':
      return `${first}/snapshot.json contient des marqueurs de conflit git : un merge y est resté non résolu`
    case 'unreadable':
      return `${first}/snapshot.json n’est pas un snapshot lisible (${message})`
    case 'duplicate-id':
      return `${folders.join(' et ')} déclarent le même id de snapshot : l’un a été copié de l’autre`
    case 'cycle':
      return `le graphe a un cycle : ${folders.join(', ')} se citent comme parents, directement ou non`
    case 'no-migrations':
      return `aucun dossier de migrations à ${first} : il en faut un qui contienne des fichiers snapshot.json`
    case 'no-migration':
      return 'aucun dossier de migration ne porte ce nom'
    case 'no-directory':
      return 'ce dossier n’existe pas'
    case 'no-answer':
      return 'le serveur ne répond pas, drizzle-graph s’est peut-être arrêté'
    default:
      return message
  }
}

export const fr: Strings = typeset<Strings>({
  locale: 'fr-FR',

  settings: {
    theme: 'Thème',
    themes: { system: 'Suivre le système', light: 'Clair', dark: 'Sombre' },
    language: 'Langue',
  },

  words: {
    migrations: word('migration'),
    heads: word('head'),
    openHeads: word('head ouverte', 'heads ouvertes'),
    merges: word('merge'),
    warnings: word('avertissement'),
    lines: word('ligne'),
    conflicts: word('conflit'),
  },

  badge,
  warning,
  failure,

  working: 'En cours',
  close: 'Fermer',
  closeTitle: 'Fermer (esc)',
  copy: 'Copier',
  copied: 'Copié',
  copyFailed: 'Copie refusée',
  copyCommand: 'Copier la commande',
  readingFolder: 'Lecture du dossier de migrations…',
  lookingForMigrations: 'Recherche des migrations…',

  shortcuts: {
    move: 'se déplacer',
    open: 'ouvrir',
    filter: 'filtrer',
    head: 'head suivante',
    check: 'check',
    close: 'fermer',
  },

  header: {
    openAnother: 'Ouvrir un autre dossier',
    filter: 'Filtrer les migrations',
    filterHint: 'Filtrer par nom, table, sha…',
    closeFilter: 'Fermer le filtre',
    noMatch: 'aucun résultat',
    matches: (count, total) => `${count} sur ${total}`,
    check: 'Lancer drizzle-kit check',
    checkShort: 'check',
    checkTitle: 'Lancer drizzle-kit check (c)',
    watching: 'Dossier surveillé',
    watchingShort: 'Surveillé',
    watchingTitle:
      'Le dossier est surveillé : le graphe le suit. Cliquez pour le relire maintenant.',
    rescan: 'Relire',
    rescanTitle: 'Relire le dossier',
  },

  status: {
    unreadable: '**Ce dossier ne peut pas être lu comme un graphe.** Détail : {error}.',
    pickAnother: 'Choisir un autre dossier',
    goTo: (folder) => `Aller à ${folder}`,
    collapseWith: 'à réunir avec',
    details: 'Détails',
    hideDetails: 'Masquer',
    explain:
      'Chaque head ouverte est une migration que rien ne suit. Dès qu’il y en a plus d’une, le ' +
      'dossier décrit deux histoires à la fois, et `drizzle-kit check` reste vert tant que les ' +
      'branches commutent.',
    collapse: 'Les réunir',
    collapseNote: 'Écrit une migration vide dont les prevIds sont toutes les heads ouvertes.',
    refuses: 'S’il refuse',
    refusesPostgres:
      'Les branches sont en conflit. Cette commande supprime leurs migrations et en génère une ' +
      'depuis le schéma : seulement si aucune base partagée ne les a exécutées.',
    refusesOther:
      'Les branches sont en conflit : écrivez dans la migration de merge le SQL qui les réconcilie.',
  },

  graph: {
    unknownParent: 'Parent inconnu',
    unknownParentRow: 'snapshot parent inconnu',
    namedByCheck: 'Citée par drizzle-kit check',
    showAll: (count) => `${count} migrations linéaires repliées · tout afficher`,
    showAllShort: (count) => `${count} repliées · tout afficher`,
    fold: 'Replier les suites linéaires',
    foldShort: 'Replier',
    folded: '**{count} migrations linéaires** repliées · de {from} à {to}',
    showThem: 'Les afficher',
    joins: (names) => `réunit ${names}`,
    uncommitted: 'non commitée',
    notInFolder: (folder) =>
      `${folder} n’est pas dans ce dossier : renommée ou supprimée depuis la création du lien.`,
  },

  migration: {
    noFolder: 'Aucun dossier ne le déclare',
    phantom:
      'Aucun dossier de `{repo}/` ne déclare ce snapshot, mais {children} le cite dans ' +
      '`prevIds`. Restaurez le dossier depuis git, ou supprimez les migrations qui le suivent et ' +
      'générez à nouveau.',
    phantomChild: 'une migration',
    trunkTitle: 'Sur la plus longue chaîne entre une head et la première migration',
    warning: (text) => `Cette migration ${text}.`,
    parents: word('parent'),
    children: word('enfant'),
    noParent: 'aucun : une première migration',
    noChild: 'aucun : une head ouverte',
    created: 'créée',
    snapshot: 'snapshot',
    statements: 'instructions',
    objects: 'objets',
    commit: 'commit',
    subject: 'sujet',
    notCommitted: 'non commitée',
    loading: 'Chargement…',
    sqlFailed: (error) => `Impossible de lire migration.sql : ${error}`,
    noSqlFile: 'Ce dossier n’a pas de migration.sql.',
    mergeNoSql: 'Pas de SQL : cette migration ne fait que réunir ses parents.',
    emptySql: 'migration.sql est vide.',
    copySql: 'Copier le SQL',
    copyLink: 'Copier le lien',
    newer: 'Migration plus récente',
    older: 'Migration plus ancienne',
  },

  check: {
    title: 'Check',
    printed: 'Ce que drizzle-kit a affiché',
    emptyBranch: '(branche vide)',
    graph: 'Le graphe',
    openHeads: '**{count} heads ouvertes :** {heads}.',
    oneHead: 'Une seule head : {head}.',
    running: 'drizzle-kit check en cours…',
    couldNotRun: (error) => `Le check n’a pas pu être lancé : ${error}`,
    nothingRan:
      '**Rien n’a été lancé.** Aucun drizzle-kit n’est installé près de ce dossier. Installez-le ' +
      'dans le projet auquel appartiennent ces migrations (`npm i -D drizzle-kit`) et relancez le ' +
      'check, ou lancez-le une fois avec npx, qui télécharge drizzle-kit depuis npm et l’exécute ' +
      'sur cette machine.',
    runWithNpx: 'Télécharger et lancer avec npx',
    greenOnFork:
      '**Vert, sur un graphe forké.** Les branches commutent, donc drizzle-kit n’a rien à ' +
      'redire, et rien n’empêche de merger ceci avec {count} heads. Réunissez-les avant.',
    commutes: 'Tout commute.',
    printedNothing:
      'drizzle-kit a démarré et n’a rien affiché. Lancez-le dans un terminal depuis le projet ' +
      'auquel appartiennent ces migrations pour voir pourquoi.',
    failedWith: (code) => `drizzle-kit check a échoué avec ${code}.`,
    exited: (code) =>
      `drizzle-kit check est sorti avec le code ${code}, sans rapport que cette page comprenne.`,
    fixConflicts:
      '`drizzle-kit generate --fix-conflicts` supprime les migrations en conflit des deux ' +
      'branches, et leurs enfants, puis en génère une depuis le schéma : seulement si aucune base ' +
      'partagée ne les a exécutées, car chaque base qui l’a fait devra être réinitialisée. ' +
      'Seraient supprimées : {migrations}.',
    customLost: '**Du SQL écrit à la main est perdu avec {migrations}.**',
    sameStatement:
      'Chaque conflit porte sur la même instruction dans les deux branches : deux branches ont ' +
      'mergé le même fork chacune de son côté. Une migration de merge vide suffit : {command}',
    differentStatements:
      'Au moins un conflit porte sur des instructions différentes pour le même objet : les ' +
      'branches sont vraiment en désaccord, le merge a donc besoin de vrai SQL, pas d’une ' +
      'migration vide.',
    forkPoint: 'point de fork : {folder}',
    emptyFolder: 'le dossier vide',
    ran: '{command} lancé depuis {cwd} en {seconds} s · code de sortie {code}',
    viaNpx: ' · téléchargé avec npx',
    nonLatest:
      '{at} est dans un ancien format de snapshot. Lancez `drizzle-kit up`, relisez le dossier ' +
      'converti, puis commitez-le.',
    unsupported:
      '{at} a été écrit par un drizzle-kit plus récent que celui installé. Mettez drizzle-kit à ' +
      'jour.',
    order:
      '{at} est classée avant son parent {parent}, donc migrate pourrait la lancer en premier. ' +
      'Renommez son dossier pour qu’elle passe après le parent.',
    missingParent:
      '{at} cite le parent {parent}, qu’aucun dossier ne contient. Restaurez ce dossier depuis ' +
      'git, ou supprimez cette migration et toutes les suivantes, puis générez à nouveau.',
    twoFirsts:
      '{at} et {base} sont toutes deux des premières migrations : deux branches sont chacune ' +
      'parties d’un dossier vide. Supprimez l’une d’elles avec toutes les migrations qui la ' +
      'suivent, puis générez à nouveau.',
    malformed:
      '{at} est illisible : un merge git y a peut-être laissé des marqueurs de conflit, ou sa ' +
      'première migration a disparu. Restaurez-la depuis git.',
    otherKind: 'drizzle-kit check a signalé {kind}.',
    otherKindAt: 'drizzle-kit check a signalé {kind} sur {at}.',
  },

  picker: {
    title: 'Ouvrir un dossier de migrations',
    lookAgain: 'Actualiser',
    looking: 'Recherche…',
    sources: {
      'drizzle.config': 'via drizzle.config',
      disk: 'trouvé sur le disque',
      default: 'dossier de départ',
    },
    unreadable: 'snapshot illisible',
    nothing:
      'Rien trouvé ici. Générez une migration avec `drizzle-kit generate`, ou saisissez le chemin ' +
      'ci-dessous : un dossier Drizzle Kit v1 contient un répertoire par migration, chacun avec ' +
      'un `snapshot.json`.',
    byPath: 'Ouvrir par chemin',
    orByPath: 'Ou ouvrir par chemin',
    failed: (error) => `Impossible de chercher les dossiers de migrations : ${error}`,
    lookingUnder:
      'Recherche sous {root}. Une config Drizzle est lue comme du texte pour trouver son `out`, ' +
      'jamais exécutée : rien dans votre `.env` n’est touché.',
    lookingFor: 'Recherche des dossiers de migrations…',
  },

  path: {
    label: 'Chemin d’un dossier de migrations',
    browse: 'Parcourir',
    browseFolders: 'Parcourir les dossiers',
    hideFolders: 'Masquer les dossiers',
    open: 'Ouvrir',
    reading: 'Lecture…',
    failed: (error) => `Impossible de lister ce dossier : ${error}`,
    up: '‹ dossier parent',
    noMatch: (typed) => `Rien ici ne commence par « ${typed} ».`,
    noFolder: 'Aucun dossier ici.',
  },

  welcome: {
    pill: 'Pour les migrations Drizzle Kit v1',
    headline: 'Voyez le graphe de vos migrations.',
    headlineAccent: 'Empêchez-le de forker.',
    lead:
      'Deux branches peuvent chacune ajouter une migration, et Drizzle Kit accepte les deux tant ' +
      'qu’elles commutent. drizzle-graph dessine le résultat, comme un `git log` de votre schéma, ' +
      'et fait échouer la pull request qui laisserait votre branche cible avec deux heads.',
    example:
      'Un exemple : deux branches ont chacune ajouté une migration, et rien ne les réunit encore.',
    changelog: 'Changelog',
    drizzleDocs: 'Migrations Drizzle',
    disclaimer:
      'Un projet communautaire, ni affilié à la Drizzle Team ni approuvé par elle. La page est ' +
      'servie depuis votre machine et ne va rien chercher ailleurs.',

    catches: {
      title: 'Deux choses que rien d’autre ne vous montre',
      intro:
        'Drizzle Kit v1 garde les migrations sous forme de graphe : chaque `snapshot.json` cite ' +
        'ses parents dans `prevIds`, donc deux branches peuvent ajouter des migrations côte à ' +
        'côte. Aucun outil de la chaîne n’affiche ce graphe.',
      forkTitle: 'Un fork qui reste vert',
      fork:
        '`drizzle-kit check` sort en 0 avec plusieurs heads ouvertes tant qu’elles commutent. Une ' +
        'branche est donc mergée, laisse la cible forkée, et rien ne le dit. Dans certains cas, ' +
        'c’est la branche suivante qui paie : `check` y échoue, sur des objets qu’elle n’a jamais ' +
        'touchés.',
      parentTitle: 'Un parent qui n’existe pas',
      parent:
        'Une entrée de `prevIds` qu’aucun dossier ne déclare passe tous les checks hors postgres. ' +
        'Ici, c’est un nœud grisé dans le graphe et un avertissement du garde-fou, au lieu d’un ' +
        'lien dont personne ne voit l’absence.',
    },

    ways: {
      title: 'Trois façons de s’en servir',
      pageTitle: 'Le graphe, dans une page',
      page: [
        'Des lignes reconstruites depuis `prevIds`, comme `git log --graph` dessine les commits. ' +
          'Le trunk garde la ligne de gauche ; heads, forks et merges sont étiquetés ; chaque ' +
          'migration résume son SQL, `+2 tables`, `−1 index`, `1 écriture`.',
        'Ouvrez une migration pour voir ses parents et ses enfants, le commit qui l’a ajoutée et ' +
          'tout le `migration.sql`. La page suit le dossier : une migration que vous générez ' +
          'apparaît toute seule.',
      ],
      checkTitle: 'Un garde-fou pour les pull requests',
      check: [
        'Sort en 1 quand le graphe a plus d’une head, dessine l’endroit où les branches se sont ' +
          'séparées et affiche la commande qui les réunit.',
        'Sort en 2 quand il n’a pas pu regarder : pas de dossier, pas de migration, un snapshot ' +
          'illisible, une option inconnue. Un job vert veut dire que le graphe a été vérifié.',
      ],
      copyStep: 'Copier l’étape de CI',
      logTitle: 'Le même graphe, dans le terminal',
      log: [
        'Les plus récentes d’abord, avec ce que fait chaque migration et qui l’a commitée. Les ' +
          'longues suites linéaires se replient sur un grand graphe, `--all` affiche toutes les ' +
          'migrations et `--json` donne le graphe à un script.',
      ],
      keyboard: 'Le clavier, sur un graphe',
      keyboardNote:
        'La migration ouverte et le filtre sont dans l’URL : un lien vers une migration s’ouvre ' +
        'dessus.',
    },

    promises: [
      'Aucune dépendance à l’exécution',
      'Votre config Drizzle est lue comme du texte, jamais exécutée',
      'Pas de base de données, pas de .env',
      'Servie sur 127.0.0.1, sauf si vous demandez autre chose',
      'drizzle-kit ne tourne que si vous le demandez',
    ],
  },
})
