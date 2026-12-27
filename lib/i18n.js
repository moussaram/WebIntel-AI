// French UI: translates interface text as it appears. Scraped content is never touched.
const FR = {
"Understand the web, faster.":"Comprenez le web plus vite.","PAGE INTELLIGENCE":"ANALYSE DE PAGE","Turn this page into":"Transformez cette page en","clear insights.":"idées claires.",
"Analyze the active tab locally. Data leaves your device only when you export it.":"Analyse locale de l'onglet actif. Vos données ne sortent que si vous les exportez ou demandez un résumé IA.",
"Analyze page":"Analyser la page","Ready when you are":"Prêt","YOUR BRIEF":"VOTRE SYNTHÈSE","Page insights":"Analyse de la page","Web page":"Page web","Words":"Mots","Read time":"Lecture","Language":"Langue","Overview":"Aperçu","Key points":"Points clés","Copy brief":"Copier la synthèse","Local analysis":"Analyse locale","● Local analysis":"● Analyse locale",
"DATA TOOLS":"OUTILS DE DONNÉES","Tables":"Tableaux","Prices":"Prix","Reviews":"Avis","Leads":"Prospects",
"Find tables & lists":"Trouver tableaux et listes","Pick an element on the page":"Choisir un élément sur la page","Track this product":"Suivre ce produit","Check prices now":"Vérifier les prix","Export tracked products":"Exporter les produits suivis","Product link (empty = this page)":"Lien du produit (vide = cette page)","Extract & summarize reviews":"Extraire et résumer les avis","AI summary (Pro)":"Résumé IA (Pro)","This directory allows extraction":"Cet annuaire autorise l'extraction","Add businesses from this page":"Ajouter les entreprises de cette page","Clear list":"Vider la liste","Audit SEO of this page":"Auditer le SEO de cette page","Pages":"Pages","Scrape multiple pages":"Extraire plusieurs pages","Stop":"Arrêter","Copy":"Copier",
"Working…":"En cours…","Something went wrong.":"Une erreur est survenue.","Open a regular website first.":"Ouvrez d'abord un site web.","No table or list found.":"Aucun tableau ni liste trouvé.","No review detected on this page.":"Aucun avis détecté sur cette page.","No business contact detected.":"Aucun contact d'entreprise détecté.","Lead list cleared.":"Liste vidée.","Confirm that the directory allows extraction.":"Confirmez que l'annuaire autorise l'extraction.","Social networks are not supported.":"Les réseaux sociaux ne sont pas pris en charge.","No structured price found on this page.":"Aucun prix lisible sur cette page.","Tracking. Checked every 6 hours.":"Suivi activé. Vérification toutes les 6 heures.","Saved, but alerts need site permission.":"Enregistré, mais les alertes exigent l'autorisation du site.","Check complete.":"Vérification terminée.","CSV downloaded.":"CSV téléchargé.","Copied. Paste into Google Sheets or Airtable.":"Copié. Collez dans Google Sheets ou Airtable.","Sent to Google Sheets / webhook.":"Envoyé à Google Sheets / webhook.","Sent to Airtable.":"Envoyé à Airtable.","Add your Google Sheets webhook in Settings.":"Ajoutez votre webhook Google Sheets dans les réglages.","Configure Airtable in Settings.":"Configurez Airtable dans les réglages.","Permission refused.":"Autorisation refusée.","Enter an http(s) link.":"Saisissez un lien http(s).","Find a table or pick an element first.":"Trouvez d'abord un tableau ou choisissez un élément.","Running in a background tab. You can close this window.":"Extraction en arrière-plan. Vous pouvez fermer cette fenêtre.","AI summaries need a Pro license (see Settings).":"Le résumé IA exige une licence Pro (voir les réglages).","Extract reviews first.":"Extrayez d'abord les avis.","AI summary ready.":"Résumé IA prêt.",
"Extension settings":"Réglages de l'extension","CONFIGURATION":"CONFIGURATION","AI connection":"Connexion au serveur","Your WebIntel server, used for license checks and AI summaries. Do not paste AI provider secrets here.":"Votre serveur WebIntel, pour les licences et les résumés IA. N'y collez aucune clé de fournisseur IA.","Backend endpoint (optional)":"Adresse du serveur (facultatif)","Save settings":"Enregistrer","Pro license":"Licence Pro","License key":"Clé de licence","Activate":"Activer","Free plan.":"Offre gratuite.","License expired.":"Licence expirée.","Exports":"Exports","Google Sheets (Apps Script) or other webhook URL":"URL Google Sheets (Apps Script) ou autre webhook","Airtable personal access token (data.records:write)":"Jeton d'accès Airtable (data.records:write)","Airtable base ID":"ID de la base Airtable","Airtable table name":"Nom de la table Airtable","Save exports":"Enregistrer les exports","Privacy":"Confidentialité","Saved on this device.":"Enregistré sur cet appareil.","Settings saved on this device.":"Réglages enregistrés sur cet appareil.",
"Scraping runs locally. Data is sent only to the destinations you configure, when you click export. The Airtable token is stored unencrypted on this device.":"L'extraction est locale. Les données ne partent que vers vos destinations, quand vous exportez ; les résumés IA envoient les avis à votre serveur. Le jeton Airtable est stocké non chiffré sur cet appareil."
};
const PATTERNS = [
[/^(\d+) rows found\.$/, "$1 lignes trouvées."],
[/^(\d+) rows from (\d+) pages\. (.*)$/, "$1 lignes sur $2 pages. $3"],
[/^CSV downloaded\. Free plan: first (\d+) rows only\.$/, "CSV téléchargé. Offre gratuite : $1 premières lignes."],
[/^(.*) Free plan: first (\d+) rows only\.$/, "$1 Offre gratuite : $2 premières lignes."],
[/^Free plan: (\d+) tracked products\. Upgrade to Pro for more\.$/, "Offre gratuite : $1 produits suivis. Passez en Pro."],
[/^Pro active until (.*)\.$/, "Pro actif jusqu'au $1."]
];
export function translate(text) {
  const s = text.trim();
  if (!s) return text;
  let out = FR[s];
  if (!out) for (const [re, to] of PATTERNS) if (re.test(s)) { out = s.replace(re, to); break; }
  return out ? text.replace(s, () => out) : text;
}
const SKIP = "#preview, #points, #overview, #summary, #products, #page-title, script, style";
function apply(node) {
  const el = node.nodeType === 1 ? node : node.parentElement;
  if (!el || el.closest(SKIP)) return;
  if (node.nodeType === 3) { const next = translate(node.data); if (next !== node.data) node.data = next; return; }
  if (node.placeholder) node.placeholder = translate(node.placeholder);
  node.childNodes.forEach(apply);
}
if (globalThis.document && chrome.i18n.getUILanguage().startsWith("fr")) {
  document.documentElement.lang = "fr";
  apply(document.body);
  new MutationObserver(list => list.forEach(m => m.type === "characterData" ? apply(m.target) : m.addedNodes.forEach(apply)))
    .observe(document.body, { subtree: true, childList: true, characterData: true });
}
