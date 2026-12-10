import { t } from '@atlas/i18n';
import type { LangCode } from '@atlas/core';

/**
 * Every UI-chrome key this app resolves through tr(). Keys that have a
 * document-furniture equivalent in the shared @atlas/i18n catalogs map onto
 * those catalog keys; app-specific chrome (import workflow states, print
 * diagnostics, empty states) lives in the APP_STRINGS overlay below, in all
 * ten languages. Components never hardcode label text — they call tr(),
 * which narrows keys to this set at compile time.
 *
 * Parameterized keys:
 *   minutes {n} · people {n} · stepsCount {n} · partsCount {n}
 *   languagesCount {n} · stepOf {n} {total}
 */
export const UI_KEYS = [
  // shell
  'library',
  'importDoc',
  'overview',
  'steps',
  'printPreview',
  'language',
  'toggleTheme',
  'menu',
  'close',
  // overview
  'parts',
  'tools',
  'warnings',
  'difficulty',
  'estimatedTime',
  'minutes',
  'people',
  'translations',
  'optional',
  'productCode',
  'stepsCount',
  'partsCount',
  'languagesCount',
  // steps
  'stepOf',
  'previous',
  'next',
  'done',
  'progress',
  // import
  'dropOrBrowse',
  'browse',
  'pasteHere',
  'importText',
  'reading',
  'errors',
  'sourceNotes',
  'addToLibrary',
  'cancel',
  'readyToAdd',
  'blockedByErrors',
  'pdfCliOnly',
  'unknownFormat',
  'readFailed',
  // print preview
  'format',
  'columns',
  'pages',
  'fill',
  'badness',
  'hash',
  'conforming',
  'violations',
  'downloadPrintHtml',
  'downloadFailed',
  // states
  'emptyLibrary',
  'noSteps',
  'appError',
  'retry',
] as const;

export type UiKey = (typeof UI_KEYS)[number];

/** App keys that resolve to shared @atlas/i18n catalog keys. */
const CATALOG_MAP: Partial<Record<UiKey, string>> = {
  library: 'nav.library',
  importDoc: 'nav.import',
  overview: 'nav.viewer',
  steps: 'doc.steps',
  printPreview: 'nav.printPreview',
  language: 'print.language',
  toggleTheme: 'common.darkMode',
  close: 'common.close',
  parts: 'doc.parts',
  tools: 'doc.tools',
  warnings: 'doc.warnings',
  difficulty: 'doc.difficulty',
  estimatedTime: 'doc.estimatedTime',
  minutes: 'doc.minutes',
  optional: 'doc.optional',
  productCode: 'doc.productCode',
  stepOf: 'doc.stepOf',
  previous: 'common.previous',
  next: 'common.next',
  done: 'common.done',
  progress: 'doc.progress',
  cancel: 'common.cancel',
  errors: 'import.issuesFound',
  sourceNotes: 'import.notes',
  importText: 'import.import',
  pasteHere: 'import.pasteOrDrop',
  format: 'print.pageSize',
  columns: 'print.columns',
};

type AppOnlyKey =
  | 'menu' | 'translations' | 'stepsCount' | 'partsCount' | 'languagesCount' | 'people'
  | 'dropOrBrowse' | 'browse' | 'addToLibrary' | 'reading' | 'readyToAdd'
  | 'blockedByErrors' | 'pdfCliOnly' | 'unknownFormat' | 'readFailed'
  | 'pages' | 'fill' | 'badness' | 'hash' | 'conforming' | 'violations'
  | 'downloadPrintHtml' | 'downloadFailed'
  | 'emptyLibrary' | 'noSteps' | 'appError' | 'retry';

/** App-specific chrome, hand-translated for all ten languages. */
const APP_STRINGS: Record<LangCode, Record<AppOnlyKey, string>> = {
  en: {
    menu: 'Menu', translations: 'Translations', stepsCount: '{n} steps', partsCount: '{n} parts',
    languagesCount: '{n} languages', people: '{n} people',
    dropOrBrowse: 'Drop a file here or browse', browse: 'Browse', addToLibrary: 'Add to library',
    reading: 'Reading…', readyToAdd: 'Ready to add', blockedByErrors: 'Fix the errors before adding',
    pdfCliOnly: 'PDF import is available via the CLI for now', unknownFormat: 'Format not recognized',
    readFailed: 'Could not read the file',
    pages: 'Pages', fill: 'Fill', badness: 'Badness', hash: 'Hash', conforming: 'Conforming layout',
    violations: 'Violations', downloadPrintHtml: 'Download print HTML', downloadFailed: 'Download failed',
    emptyLibrary: 'No documents yet — import one to begin', noSteps: 'This document has no steps',
    appError: 'Something went wrong', retry: 'Retry',
  },
  zh: {
    menu: '菜单', translations: '翻译', stepsCount: '{n} 个步骤', partsCount: '{n} 个部件',
    languagesCount: '{n} 种语言', people: '{n} 人',
    dropOrBrowse: '将文件拖放到此处或浏览', browse: '浏览', addToLibrary: '添加到文档库',
    reading: '正在读取…', readyToAdd: '可以添加', blockedByErrors: '请先修正错误再添加',
    pdfCliOnly: 'PDF 导入暂时仅支持命令行', unknownFormat: '无法识别格式', readFailed: '无法读取文件',
    pages: '页数', fill: '填充率', badness: '劣度', hash: '哈希', conforming: '版面合规',
    violations: '违规项', downloadPrintHtml: '下载打印 HTML', downloadFailed: '下载失败',
    emptyLibrary: '还没有文档——请先导入', noSteps: '此文档没有步骤',
    appError: '出错了', retry: '重试',
  },
  es: {
    menu: 'Menú', translations: 'Traducciones', stepsCount: '{n} pasos', partsCount: '{n} piezas',
    languagesCount: '{n} idiomas', people: '{n} personas',
    dropOrBrowse: 'Suelta un archivo aquí o examina', browse: 'Examinar', addToLibrary: 'Añadir a la biblioteca',
    reading: 'Leyendo…', readyToAdd: 'Listo para añadir', blockedByErrors: 'Corrige los errores antes de añadir',
    pdfCliOnly: 'La importación de PDF está disponible por CLI por ahora', unknownFormat: 'Formato no reconocido',
    readFailed: 'No se pudo leer el archivo',
    pages: 'Páginas', fill: 'Relleno', badness: 'Penalización', hash: 'Hash', conforming: 'Maquetación conforme',
    violations: 'Infracciones', downloadPrintHtml: 'Descargar HTML de impresión', downloadFailed: 'Error al descargar',
    emptyLibrary: 'Aún no hay documentos: importa uno para empezar', noSteps: 'Este documento no tiene pasos',
    appError: 'Algo salió mal', retry: 'Reintentar',
  },
  hi: {
    menu: 'मेनू', translations: 'अनुवाद', stepsCount: '{n} चरण', partsCount: '{n} पुर्ज़े',
    languagesCount: '{n} भाषाएँ', people: '{n} लोग',
    dropOrBrowse: 'फ़ाइल यहाँ छोड़ें या ब्राउज़ करें', browse: 'ब्राउज़ करें', addToLibrary: 'लाइब्रेरी में जोड़ें',
    reading: 'पढ़ा जा रहा है…', readyToAdd: 'जोड़ने के लिए तैयार', blockedByErrors: 'जोड़ने से पहले त्रुटियाँ ठीक करें',
    pdfCliOnly: 'PDF आयात अभी केवल CLI से उपलब्ध है', unknownFormat: 'प्रारूप पहचाना नहीं गया',
    readFailed: 'फ़ाइल पढ़ी नहीं जा सकी',
    pages: 'पृष्ठ', fill: 'भराव', badness: 'खराबी-स्कोर', hash: 'हैश', conforming: 'लेआउट अनुरूप',
    violations: 'उल्लंघन', downloadPrintHtml: 'प्रिंट HTML डाउनलोड करें', downloadFailed: 'डाउनलोड विफल',
    emptyLibrary: 'अभी कोई दस्तावेज़ नहीं — शुरू करने के लिए आयात करें', noSteps: 'इस दस्तावेज़ में कोई चरण नहीं',
    appError: 'कुछ गड़बड़ हो गई', retry: 'पुनः प्रयास करें',
  },
  ar: {
    menu: 'القائمة', translations: 'الترجمات', stepsCount: '{n} خطوات', partsCount: '{n} قطع',
    languagesCount: '{n} لغات', people: '{n} أشخاص',
    dropOrBrowse: 'أسقط ملفًا هنا أو تصفّح', browse: 'تصفّح', addToLibrary: 'أضف إلى المكتبة',
    reading: 'جارٍ القراءة…', readyToAdd: 'جاهز للإضافة', blockedByErrors: 'صحّح الأخطاء قبل الإضافة',
    pdfCliOnly: 'استيراد PDF متاح حاليًا عبر سطر الأوامر فقط', unknownFormat: 'تنسيق غير معروف',
    readFailed: 'تعذّرت قراءة الملف',
    pages: 'الصفحات', fill: 'الامتلاء', badness: 'درجة السوء', hash: 'البصمة', conforming: 'تخطيط مطابق',
    violations: 'مخالفات', downloadPrintHtml: 'تنزيل HTML للطباعة', downloadFailed: 'فشل التنزيل',
    emptyLibrary: 'لا مستندات بعد — استورد واحدًا للبدء', noSteps: 'لا خطوات في هذا المستند',
    appError: 'حدث خطأ ما', retry: 'إعادة المحاولة',
  },
  fr: {
    menu: 'Menu', translations: 'Traductions', stepsCount: '{n} étapes', partsCount: '{n} pièces',
    languagesCount: '{n} langues', people: '{n} personnes',
    dropOrBrowse: 'Déposez un fichier ici ou parcourez', browse: 'Parcourir', addToLibrary: 'Ajouter à la bibliothèque',
    reading: 'Lecture…', readyToAdd: 'Prêt à ajouter', blockedByErrors: "Corrigez les erreurs avant d'ajouter",
    pdfCliOnly: "L'import PDF n'est disponible qu'en CLI pour l'instant", unknownFormat: 'Format non reconnu',
    readFailed: 'Impossible de lire le fichier',
    pages: 'Pages', fill: 'Remplissage', badness: 'Pénalité', hash: 'Empreinte', conforming: 'Mise en page conforme',
    violations: 'Infractions', downloadPrintHtml: "Télécharger le HTML d'impression", downloadFailed: 'Échec du téléchargement',
    emptyLibrary: 'Aucun document : importez-en un pour commencer', noSteps: "Ce document n'a aucune étape",
    appError: 'Une erreur est survenue', retry: 'Réessayer',
  },
  pt: {
    menu: 'Menu', translations: 'Traduções', stepsCount: '{n} passos', partsCount: '{n} peças',
    languagesCount: '{n} idiomas', people: '{n} pessoas',
    dropOrBrowse: 'Solte um arquivo aqui ou procure', browse: 'Procurar', addToLibrary: 'Adicionar à biblioteca',
    reading: 'Lendo…', readyToAdd: 'Pronto para adicionar', blockedByErrors: 'Corrija os erros antes de adicionar',
    pdfCliOnly: 'A importação de PDF está disponível via CLI por enquanto', unknownFormat: 'Formato não reconhecido',
    readFailed: 'Não foi possível ler o arquivo',
    pages: 'Páginas', fill: 'Preenchimento', badness: 'Penalidade', hash: 'Hash', conforming: 'Layout conforme',
    violations: 'Violações', downloadPrintHtml: 'Baixar HTML de impressão', downloadFailed: 'Falha no download',
    emptyLibrary: 'Nenhum documento ainda — importe um para começar', noSteps: 'Este documento não tem passos',
    appError: 'Algo deu errado', retry: 'Tentar novamente',
  },
  ru: {
    menu: 'Меню', translations: 'Переводы', stepsCount: '{n} шагов', partsCount: '{n} деталей',
    languagesCount: '{n} языков', people: '{n} чел.',
    dropOrBrowse: 'Перетащите файл сюда или выберите', browse: 'Обзор', addToLibrary: 'Добавить в библиотеку',
    reading: 'Чтение…', readyToAdd: 'Готово к добавлению', blockedByErrors: 'Исправьте ошибки перед добавлением',
    pdfCliOnly: 'Импорт PDF пока доступен только через CLI', unknownFormat: 'Формат не распознан',
    readFailed: 'Не удалось прочитать файл',
    pages: 'Страницы', fill: 'Заполнение', badness: 'Штраф', hash: 'Хеш', conforming: 'Вёрстка соответствует',
    violations: 'Нарушения', downloadPrintHtml: 'Скачать HTML для печати', downloadFailed: 'Сбой загрузки',
    emptyLibrary: 'Документов пока нет — импортируйте один, чтобы начать', noSteps: 'В этом документе нет шагов',
    appError: 'Что-то пошло не так', retry: 'Повторить',
  },
  ja: {
    menu: 'メニュー', translations: '翻訳', stepsCount: '{n} ステップ', partsCount: '{n} 部品',
    languagesCount: '{n} 言語', people: '{n} 人',
    dropOrBrowse: 'ファイルをドロップするか選択', browse: '参照', addToLibrary: 'ライブラリに追加',
    reading: '読み込み中…', readyToAdd: '追加できます', blockedByErrors: 'エラーを修正してから追加してください',
    pdfCliOnly: 'PDF の取り込みは現在 CLI のみ対応', unknownFormat: '形式を認識できません',
    readFailed: 'ファイルを読み込めませんでした',
    pages: 'ページ数', fill: '充填率', badness: 'バッドネス', hash: 'ハッシュ', conforming: 'レイアウト適合',
    violations: '違反', downloadPrintHtml: '印刷用 HTML をダウンロード', downloadFailed: 'ダウンロード失敗',
    emptyLibrary: 'まだドキュメントがありません — 取り込みから始めましょう', noSteps: 'このドキュメントにはステップがありません',
    appError: '問題が発生しました', retry: '再試行',
  },
  de: {
    menu: 'Menü', translations: 'Übersetzungen', stepsCount: '{n} Schritte', partsCount: '{n} Teile',
    languagesCount: '{n} Sprachen', people: '{n} Personen',
    dropOrBrowse: 'Datei hier ablegen oder durchsuchen', browse: 'Durchsuchen', addToLibrary: 'Zur Bibliothek hinzufügen',
    reading: 'Wird gelesen…', readyToAdd: 'Bereit zum Hinzufügen', blockedByErrors: 'Vor dem Hinzufügen Fehler beheben',
    pdfCliOnly: 'PDF-Import ist vorerst nur über die Kommandozeile verfügbar', unknownFormat: 'Format nicht erkannt',
    readFailed: 'Datei konnte nicht gelesen werden',
    pages: 'Seiten', fill: 'Füllgrad', badness: 'Strafmaß', hash: 'Hash', conforming: 'Layout konform',
    violations: 'Verstöße', downloadPrintHtml: 'Druck-HTML herunterladen', downloadFailed: 'Download fehlgeschlagen',
    emptyLibrary: 'Noch keine Dokumente – zum Start eines importieren', noSteps: 'Dieses Dokument hat keine Schritte',
    appError: 'Etwas ist schiefgelaufen', retry: 'Erneut versuchen',
  },
};

function interpolate(s: string, params?: Record<string, string | number>): string {
  if (!params) return s;
  return s.replace(/\{(\w+)\}/g, (m, k: string) => (k in params ? String(params[k]) : m));
}

/** Typed wrapper over the i18n catalog lookup + the app-local overlay. */
export function tr(
  lang: LangCode,
  key: UiKey,
  params?: Record<string, string | number>,
): string {
  const catalogKey = CATALOG_MAP[key];
  if (catalogKey) return t(lang, catalogKey, params);
  const appKey = key as AppOnlyKey;
  const s = APP_STRINGS[lang]?.[appKey] ?? APP_STRINGS.en[appKey] ?? key;
  return interpolate(s, params);
}
