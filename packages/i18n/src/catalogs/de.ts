import type { UiKey } from '../keys.js';

/**
 * German (de) UI catalog — the +35% expansion budget; natural compounds are
 * welcome here because they stress the layout engine the way real German does.
 */
export const de: Record<UiKey, string> = {
  'app.title': 'Assembly Atlas',
  'app.tagline': 'Anleitungen, schön zusammengebaut',

  'nav.library': 'Bibliothek',
  'nav.viewer': 'Ansicht',
  'nav.import': 'Importieren',
  'nav.printPreview': 'Druckvorschau',

  'doc.parts': 'Teile',
  'doc.tools': 'Werkzeuge',
  'doc.steps': 'Schritte',
  'doc.warnings': 'Warnhinweise',
  'doc.step': 'Schritt',
  'doc.page': 'Seite',
  'doc.stepOf': 'Schritt {n} von {total}',
  'doc.pageOf': 'Seite {n} von {total}',
  'doc.estimatedTime': 'Geschätzte Dauer',
  'doc.minutes': '{n} Min.',
  'doc.difficulty': 'Schwierigkeitsgrad',
  'doc.people': 'Benötigte Personen',
  'doc.quantity': 'Stückzahl',
  'doc.optional': 'Optional',
  'doc.assembled': 'Zusammengebaut',
  'doc.progress': 'Fortschritt',
  'doc.checkOff': 'Abhaken',
  'doc.reset': 'Zurücksetzen',
  'doc.productCode': 'Produktnummer',
  'doc.version': 'Version',

  'import.pasteOrDrop': 'Text einfügen oder Datei ablegen',
  'import.formatDetected': 'Format erkannt',
  'import.import': 'Importieren',
  'import.issuesFound': 'Gefundene Probleme',
  'import.notes': 'Importhinweise',
  'import.clear': 'Leeren',

  'print.pageSize': 'Seitenformat',
  'print.orientation': 'Ausrichtung',
  'print.portrait': 'Hochformat',
  'print.landscape': 'Querformat',
  'print.columns': 'Spalten',
  'print.language': 'Sprache',
  'print.downloadPdf': 'PDF herunterladen',
  'print.proofMarks': 'Druckmarken',

  'level.note': 'Hinweis',
  'level.caution': 'Vorsicht',
  'level.danger': 'Gefahr',

  'common.next': 'Weiter',
  'common.previous': 'Vorheriger',
  'common.close': 'Schließen',
  'common.open': 'Öffnen',
  'common.back': 'Zurück',
  'common.done': 'Fertig',
  'common.cancel': 'Abbrechen',
  'common.search': 'Suchen',
  'common.settings': 'Einstellungen',
  'common.darkMode': 'Dunkelmodus',
  'common.print': 'Drucken',
  'common.export': 'Exportieren',
};
