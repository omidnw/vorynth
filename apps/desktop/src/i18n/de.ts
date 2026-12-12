import type { TranslationCatalog } from "./en.js";

/** German (Deutsch) — bundled translation, type-checked against the English catalog. */
export const de: TranslationCatalog = {
	app: {
		name: "Vorynth",
		tagline: "Weniger lesen. Mehr verstehen.",
		localEngine: "Privat & lokal",
	},
	nav: {
		brief: "Zusammenfassung des Tages",
		sources: "Quellen",
		media: "Medien",
		profile: "Profil",
		settings: "Einstellungen",
		generate: "Briefing erstellen",
		user: "Lokaler Benutzer",
		archive: "Archiv",
		docs: "Dokumentation",
		changelog: "Änderungsprotokoll",
		openProfile: "Profil öffnen",
		openSettings: "Einstellungen öffnen",
		history: "Verlauf",
		openHistory: "Verlauf öffnen",
		gaming: "Spiele",
		docsPages: "Seiten",
		docsTransparency: "Transparenz",
		docsExpand: "Dokumentationsabschnitte erweitern",
		docsCollapse: "Dokumentationsabschnitte einklappen",
		archiveExpand: "Archiv-Menü erweitern",
		archiveCollapse: "Archiv-Menü einklappen",
		jobsActive_one: "{{count}} Auftrag",
		jobsActive_other: "{{count}} Aufträge",
		items: "Elemente",
		collections: "Sammlungen",
		bookmarks: "Lesezeichen",
		search: "Suche",
		trash: "Papierkorb",
		archiveSections: "Archiv-Abschnitte",
	},
	brief: {
		title: "Intelligenz-Briefing von heute",
		timer: "10-Minuten-Briefing",
		stories: "{{count}} Beiträge",
		searchPlaceholder: "Archiv durchsuchen…",
		viewSelectorAria: "Standardansicht für Geschichten",
		viewSelectorHint:
			"So öffnen Story-Karten: Auto zeigt die Einblicke, wenn vorhanden; Artikel öffnet den Artikeltext; Einblicke öffnet immer die Analyse.",
		viewAuto: "Auto",
		viewArticle: "Artikel",
		viewInsights: "Einblicke",
		sources: "{{count}} Quellen",
		intelligenceOn: "Intelligenz-Modus — KI-Anreicherung aktiv",
		newsMode: "Nachrichten-Modus — nach Aktualität & Verlässlichkeit sortiert",
		domains: "Bereiche",
		importance: "Wichtigkeit",
		all: "Alle",
		loadMore: "Weitere Beiträge laden",
		briefTab: "Briefing",
		historyTab: "Verlauf",
		empty: {
			title: "Noch keine Beiträge",
			body: "Vorynth ist bereit zum Sammeln. Klicken Sie auf Collect, um das Neueste von Ihren Quellen zu holen — ohne API-Schlüssel.",
			collect: "Jetzt sammeln",
			working: "Arbeite…",
		},
		readOn: "Lesen auf {{source}}",
		newsHint:
			"<strong>Nachrichten-Modus.</strong> Wechseln Sie in den Intelligenz-Modus in den <0>Einstellungen</0>, sobald Ihr Anbieter bereit ist.",
		intelligenceActive: "Intelligenz-Modus aktiv",
		savedStories: "Gespeicherte Beiträge",
		resetFilters: "Filter auf Standardwerte zurücksetzen",
		clear: "Leeren",
		emptyRangeTitle: "Keine Beiträge in diesem Zeitraum",
		emptyRangeBody:
			"Entweder wurden noch keine Artikel gesammelt, oder keiner fällt in den gewählten Zeitraum. Klicken Sie auf <em>Collect</em>, um frische Beiträge zu holen — ohne API-Schlüssel.",
		searchPage: "Suchseite",
		searchStories: "Diese Geschichten durchsuchen…",
		searchCount: "{{shown}} von {{total}} Geschichten",
		searchNoResults: "Keine Geschichten entsprechen deiner Suche.",
		updateBrief: "Brief aktualisieren",
		updateBriefHint:
			"Sammelt neue Geschichten und erstellt den Brief in einem Schritt neu.",
		generateHint: "Erstellt die KI-Analyse für den aktuellen Zeitraum neu.",
		generateAnalysis: "Analyse erzeugen",
		generatingAnalysis: "Wird erzeugt…",
		sectionFilters: "Filter",
		sectionStories: "Geschichten",
	},
	storyViews: {
		title: "Angesehene Geschichten",
		subtitle:
			"Geschichten, die du geöffnet hast — und ob du dabei den Einblick, den Artikel oder beides gesehen hast.",
		empty:
			"Geschichten, die du öffnest, erscheinen hier — ein Blick auf den Einblick oder den Artikel zeichnet sie auf.",
		scopeInsight: "Einblick",
		scopeArticle: "Artikel",
		scopeBoth: "Einblick + Artikel",
		markReadAria: "Als gelesen markieren",
		markUnreadAria: "Als ungelesen markieren",
	},
	why: "Warum es wichtig ist",
	impact: "Auswirkung",
	recommendedAction: "Fazit",
	sourcesLabel: "Quellen",
	settings: {
		title: "Einstellungen",
		subtitle: "Lokal zuerst. Alles auf dieser Seite läuft auf Ihrem Gerät.",
		profileTipTitle: "Personalisierung",
		profileTipBody:
			"Ihre Identität, benutzerdefinierte Anweisung, Sprache und Lese-Präferenzen finden Sie auf der Profilseite.",
		engine: "Engine-Status",
		version: "Version",
		sourcesCount: "{{on}}/{{total}} an",
		articles: "Artikel",
		llm: "LLM",
		mode: "Modus",
		modeIntelligence: "Intelligenz",
		modeNews: "Nachrichten",
		modeIntelligenceHint:
			"Einsichten, Bedeutung, Auswirkung und empfohlene Maßnahmen werden von Ihrem LLM-Anbieter erzeugt.",
		modeHint:
			"Der Intelligenz-Modus nutzt Ihren Anbieter, um Einsichten zu erzeugen. Der Nachrichten-Modus zeigt den sortierten Feed ohne KI-Anreicherung.",
		intelligence: "Intelligenz-Anbieter",
		intelligenceHint:
			"Optional. Ohne Anbieter bleibt Vorynth im Nachrichten-Modus.",
		verify: "Prüfen",
		addProvider: "Anbieter hinzufügen",
		appearance: "Darstellung",
		theme: "Design",
		themeHint: "Hell (Precision Minimalism) / Dunkel (Obsidian Intelligence)",
		themeToggleAria: "Design wechseln",
		switchToLight: "Zu Hell wechseln",
		switchToDark: "Zu Dunkel wechseln",
		language: "Sprache",
		languageMovedToProfile:
			"Die Spracheinstellungen befinden sich jetzt auf Ihrer Profilseite, zusammen mit Ihrer Identität und Personalisierung.",
		languageHint:
			"Vorynth enthält 10 Sprachen — English, فارسی, العربية, 한국어, 日本語, 中文, עברית, Español, Deutsch, Русский — jede in der richtigen Ausrichtung (RTL für Arabisch, Persisch, Hebräisch, …). Um eine andere Sprache hinzuzufügen, exportieren Sie den englischen Katalog, übersetzen Sie ihn und importieren Sie ihn wieder.",
		active: "Aktiv",
		import: "Katalog importieren",
		export: "Englisch exportieren",
		remove: "Entfernen",
		builtIn: "Eingebaut",
		custom: "Benutzerdefiniert",
		languageSearchPlaceholder: "Sprachen suchen…",
		languageExportNote:
			"Der Export liefert Ihnen vorynth-en.json. Übersetzen Sie jeden Wert, behalten Sie die Schlüssel, speichern Sie z. B. als fr.json und importieren Sie — Vorynth wendet das RTL-Layout automatisch an.",
		importedTranslations: "Importierte Übersetzungen",
		importDialogTitle: "Ungültiges Katalog-JSON",
		importDialogBody:
			"Stellen Sie sicher, dass es eine von Ihnen übersetzte Vorynth-en.json ist.",
		removeLanguageTitle: "Sprache entfernen?",
		removeLanguageBody:
			"Diese benutzerdefinierte Übersetzung wird entfernt. Vorynth wechselt zurück zur eingebauten Übersetzung dieser Sprache — oder zu Englisch. Ihre eigenen Dateien bleiben unberührt.",
		ok: "OK",
		close: "Schließen",
		dataOwnership: "Datenhoheit",
		dataHint: "Ihre Daten liegen in einer lokalen SQLite-Datei.",
		exportBackup: "Sicherung exportieren",
		restore: "Wiederherstellen",
		delete: "Alle Daten löschen",
		recollect: "Alle Quellen neu sammeln",
		recollectHint:
			"Ruft jeden Artikel von jeder Quelle erneut ab und aktualisiert vorhandene Einträge direkt. Verwenden Sie dies, wenn Sie wissen, dass sich Artikel an ihrer Quelle geändert haben, oder beim Testen einer neuen Sammel-Funktion. Für eine einzelne Quelle nutzen Sie die Quellen-Seite. Generell nicht empfohlen.",
		recollectButton: "Alle neu sammeln",
		recollectConfirm:
			"Sind Sie sicher? Dadurch wird jede aktive Quelle erneut abgerufen und vorhandene Artikel werden aktualisiert. Zugehörige Einsichten und Medien bleiben erhalten.\n\nDies wird nur empfohlen, wenn sich Artikel an ihrer Quelle geändert haben oder Sie eine neue Sammel-Funktion testen.",
		recollectBusy: "Sammle neu…",
		regenerateInsights: "Alle Einsichten neu erzeugen",
		regenerateInsightsHint:
			"Erzeugt die KI-Triade (Warum es wichtig ist, Auswirkung, Empfohlene Maßnahme) für jeden Beitrag mit Ihrer aktuellen KI-Ausgabesprache. Bestehende Einsichten werden direkt aktualisiert.",
		regenerateInsightsButton: "Alle Einsichten neu erzeugen",
		regenerateInsightsConfirm:
			"Sind Sie sicher? Dadurch werden die KI-Details aller vorhandenen Beiträge mit Ihrer gewählten Ausgabesprache neu erzeugt. Jeder Beitrag wird zur erneuten Analyse an Ihren LLM-Anbieter gesendet.\n\nJe nach Anzahl der Beiträge in Ihrer Datenbank kann dies eine beträchtliche Anzahl von API-Tokens verbrauchen.",
		regenerateInsightsBusy: "Erzeuge neu…",
		translateTitles: "Beiträge übersetzen",
		translateTitlesHint:
			"Übersetzt Titel UND Text jedes Beitrags in Ihre gewählte KI-Ausgabesprache — 5 Beiträge pro Anfrage. Die Originale bleiben erhalten und ein Original/Übersetzt-Umschalter erscheint neben den Titeln und neben dem Text im Leser.",
		translateTitlesButton: "Alle Beiträge übersetzen",
		translateTitlesConfirm:
			"Sind Sie sicher? Dadurch werden Titel und Text jedes Beitrags in Ihre gewählte Ausgabesprache übersetzt, 5 Beiträge pro Anfrage. Die Originale bleiben erhalten und können im Leser umgeschaltet werden.\n\nJe nach Anzahl der unübersetzten Beiträge können API-Tokens verbraucht werden.",
		translateTitlesBusy: "Übersetze Beiträge…",
		dataHealthTitle: "Daten-Gesundheitscheck",
		dataHealthAutoLabel: "Automatische Tagesprüfung",
		dataHealthAutoHint:
			"Einmal täglich repariert Vorynth Ihre gespeicherten Beiträge leise: Es holt den Volltext von Beiträgen, die nur einen Feed-Ausschnitt haben, übersetzt (oder entfernt) Übersetzungen, die nach einer Quellen-Aktualisierung veraltet sind, und — wenn der Intelligenz-Modus aktiv ist — erzeugt es die fehlende KI-Analyse. Es läuft als sichtbarer Job im Tray. Schalten Sie dies aus, um den automatischen Lauf zu stoppen; die Schaltfläche unten funktioniert weiterhin.",
		dataHealthBusy: "Prüfe…",
		dataHealthRun: "Datencheck jetzt ausführen",
		dataHealthConfirm:
			"Den Daten-Gesundheitscheck jetzt ausführen? Er holt den Volltext von Beiträgen mit nur einem Ausschnitt, repariert veraltete Übersetzungen und — wenn der Intelligenz-Modus aktiv ist — erzeugt er fehlende KI-Einsichten. Die LLM-Teile verbrauchen API-Tokens und beachten das Ratelimit; der Job erscheint im Tray und kann abgebrochen werden.",
		welcome: "Willkommen & Einrichtung",
		showWelcome: "Willkommensbildschirm beim Start von Vorynth anzeigen",
		showWelcomeHint:
			"Der Willkommensbildschirm stellt Vorynth vor und lässt Sie KI hinzufügen. Schalten Sie ihn aus, um ihn zu überspringen — Sie können ihn jederzeit von hier aus wieder öffnen.",
		openWelcome: "Willkommensbildschirm öffnen",
		welcomeStatusPending: "Noch nicht eingerichtet",
		welcomeStatusDone: "Einrichtung abgeschlossen",
		welcomeStatusSkipped:
			"Willkommen übersprungen — jederzeit von hier aus öffnen",
		sourceListsTitle: "Quellenlisten",
		hideAdultLists: "18+-Listen ausblenden",
		hideAdultListsHint:
			"Nur Community-Quellenlisten mit 18+-Kennzeichnung werden von der Quellen-Seite ausgeblendet, bis Sie eine anzeigen. Beiträge, Einsichten und Suchergebnisse werden dadurch nie gefiltert — und es wird nie etwas gelöscht.",
		summaryLanguageTitle: "Originalsprache der Zusammenfassung",
		summaryOriginalLanguage: "Originalsprache",
		summaryOriginalLanguageHint:
			"Die Zusammenfassung von „Briefing erstellen“ wird in Ihrer KI-Ausgabesprache verfasst; dies wählt die Sprache ihrer ORIGINAL-Version. Auto verwendet die Mehrheitssprache der Beiträge in der Zusammenfassung — oder legen Sie eine fest. Die übersetzte Version folgt immer Ihrer KI-Ausgabesprache.",
		mediaTitle: "Medien",
		showMediaDownloadWarning: "Medien-Download-Warnung anzeigen",
		showMediaDownloadWarningHint:
			"Vor dem ersten Download bestätigen, dass die Datenschutzrichtlinie des Blogs ihn einschränken könnte. Ausschalten, um die Warnung zu überspringen; jederzeit wieder einschaltbar.",
		launchTitle: "Start & Hintergrund",
		launchAtLogin: "Beim Anmelden starten",
		launchHintMac:
			"Fügt Vorynth den Anmeldeobjekten hinzu — es startet automatisch, wenn Sie sich bei Ihrem Mac anmelden.",
		launchHintWindows:
			"Fügt Vorynth den Start-Apps hinzu — es startet automatisch, wenn Sie sich bei Windows anmelden.",
		launchHintLinux:
			"Fügt Vorynth den Start-Anwendungen hinzu — es startet automatisch, wenn Sie sich anmelden.",
		startHiddenLabel: "Ohne Fenster starten",
		startHiddenHint:
			"Vorynth startet direkt in die Menüleiste — kein Fenster öffnet sich. Klicken Sie auf das Tray-Symbol, um es zu öffnen. Passt zu „Beim Anmelden starten“, damit das Anmelden nicht stört. Wirkt beim nächsten Start.",
		backgroundLabel: "Im Hintergrund ausführen",
		backgroundHint:
			"Vorynth nach dem Schließen des Fensters weiterarbeiten lassen — es verlässt das Dock und bleibt in der Menüleiste, das Sammeln geht weiter.",
		backgroundTip:
			"Wenn das Fenster geschlossen ist, läuft Vorynth im Hintergrund weiter: Es verlässt das Dock vollständig (nichts Totes zum Klicken) und lebt in der Menüleiste, Ihre Quellen werden weiter gesammelt, sodass das Briefing bereit ist, wenn Sie zurückkehren, und „Beenden“ aus dem Tray beendet vollständig.",
		advancedTitle: "Erweitert",
		showHeaderLabels: "Text neben den Kopf-Icons anzeigen",
		showHeaderLabelsHint:
			"Text neben den Verlaufs-, Design- und Benachrichtigungs-Icons in der oberen Leiste. Für einen kompakten Kopf ausschalten.",
		navigationTitle: "Navigation",
		navIconsTitle: "Symbole",
		navIconsHint:
			"Wähle, welche Symbole in der Seitenleiste und im Seiteninhalt erscheinen. Einstellungen und Profil werden getrennt konfiguriert; Seitenleisten-Symbole sind standardmäßig ausgeblendet, Inhalts-Symbole sichtbar.",
		sidebarIconsTitle: "Seitenleisten-Symbole",
		contentIconsTitle: "Inhalts-Symbole",
		navLayoutTitle: "Abschnittsmenü",
		navLayoutHint:
			"Wähle, wie das Abschnittsmenü jeder Seite erscheint: Seitenleiste, Aktionsschaltflächen oder automatisch (Seitenleiste bei breiten Fenstern, Schaltflächen bei schmalen). Einstellungen und Profil werden getrennt konfiguriert.",
		navLayoutAuto: "Automatisch",
		navLayoutSidebar: "Seitenleiste",
		navLayoutButtons: "Aktionsschaltflächen",
		chipsTip:
			"Tipp: 1,5 Sekunden über einem Abschnitt verweilen, um seine Unterabschnitte anzuzeigen.",
		chipsTipReset: "Tipp zum Abschnittsmenü erneut anzeigen",
		searchBehaviorTitle: "Abschnittssuche",
		searchBehaviorHint:
			"Wähle das Suchverhalten in Einstellungen und Profil. „Ergebnisse folgen“ heftet das Suchfeld an und wechselt mit Enter durch die Treffer; „Zum ersten Treffer springen“ scrollt einmal und lässt das Feld stehen.",
		searchBehaviorFollow: "Ergebnisse folgen",
		searchBehaviorJump: "Zum ersten Treffer springen",
		searchMatchCounter: "{{current}} von {{total}}",
		navIconsSettingsPage: "Einstellungsseite",
		navIconsProfilePage: "Profilseite",
		navIconsNone: "Keine",
		navIconsMain: "Haupttitel",
		navIconsSub: "Untertitel",
		navIconsBoth: "Beide",
		navExpand: "{{label}} ausklappen",
		navCollapse: "{{label}} einklappen",

		navSidebar: "Seitenleiste",
		navInpage: "Auf der Seite",
		navigationHint:
			"Wo die Archiv-Unterseiten (Elemente, Sammlungen, Lesezeichen, Suche, Papierkorb) erscheinen — ein Untermenü in der Seitenleiste oder die Tab-Zeile in der Archiv-Seite.",
		showAdvancedFeatures: "Erweiterte Funktionen anzeigen",
		showAdvancedFeaturesHint:
			"Macht die Plugins-Seite sichtbar — die Quellen-Connectors und UI-Plugins, die Vorynth ausführt. Die meisten Menschen brauchen das nie: Connectors für Ihre Quellen werden automatisch aufgelöst. Schalten Sie es nur ein, wenn Sie die Mechanik selbst sehen und verwalten möchten.",
		showPlugins: "Plugins-Seite anzeigen",
		showPluginsHint:
			"Getrennt von den Entwickler-Einstellungen — deaktiviere dies, wenn du erweiterte Funktionen nur für den Entwickler-Bereich aktiviert hast.",
		developerTitle: "Entwickler",
		developerHint:
			"Entwickeln gegen die lokale Engine — der API-Endpunkt und die App, die sie ausliefert, sowie wer sie über das Netzwerk aufrufen darf.",
		backendUrl: "Backend-URL",
		frontendUrl: "Frontend-URL",
		sameOriginNote:
			"Die Engine stellt die App unter derselben Adresse bereit — in jedem Browser öffnen.",
		networkAccess: "Netzwerkzugriff",
		accessLocal: "Nur lokal",
		accessLocalHint:
			"127.0.0.1 — die Engine antwortet nur auf diesem Gerät. Standard.",
		accessAll: "Allen erlauben",
		accessAllHint:
			"0.0.0.0 — von jedem Gerät im Netzwerk erreichbar (Backend und Frontend); CORS für jede Herkunft offen.",
		accessCustom: "Eigene IPs",
		accessCustomHint:
			"Nur die von dir gelisteten IPs (plus 127.0.0.1) dürfen die Engine aus einem Browser aufrufen.",
		allowedIps: "Erlaubte IPs",
		allowedIpsHint:
			"Kommagetrennt — z. B. 192.168.9.160,10.0.0.5. Zusätzlich zu 127.0.0.1 erlaubt.",
		reachableAt: "Erreichbar unter",
		networkSecurityNote:
			"Vorynth hat keine Anmeldung. Wenn du es in dein Netzwerk öffnest, kann jeder in diesem Netzwerk deine Daten lesen und steuern. Aktiviere dies nur in einem vertrauenswürdigen Netzwerk.",
		networkRestartNote:
			"Die Hör-Adresse wird beim nächsten Start von Vorynth angewendet; CORS- und IP-Regeln gelten sofort.",
		searchPlaceholder: "Einstellungen durchsuchen…",
		searchHint:
			"Zum Filtern tippen — Abschnitte ohne Übereinstimmung werden abgedunkelt.",
		searchButton: "Suchen",

		categoryGeneral: "Allgemein",
		categoryIntelligence: "Intelligenz",
		categoryData: "Daten und Gesundheit",
		categorySources: "Quellen",
		categoryPlugins: "Plugins",
		searchGeneral:
			"motor status version modus nachrichten intelligenz erscheinungsbild design willkommen einrichtung start sprache erweitert plugins update benachrichtigung engine status mode theme",
		searchIntelligence:
			"anbieter llm gemini openai claude ollama api schlüssel nutzung tokens anfragen ratenlimit zusammenfassung originalsprache regenerieren einblicke übersetzen stories ai",
		searchData:
			"aufbewahrung löschen papierkorb daten gesundheit prüfung reparatur eigentum sicherung wiederherstellen export sammeln verlauf medien download speicher platz leeren retention delete backup storage",
		searchSources: "quellenlisten ausblenden erwachsene 18+",
		searchPlugins: "plugin plugins extensionen",
		searchCrossLanguage: "sprache sprachen app sprache ui sprache language",
		searchCrossAi:
			"ai ausgabe ausgabe sprache intelligenz sprache ai sprache ai output",
		searchCrossIdentity:
			"identität wer du bist interessen verhaltenszusammenfassung identity",
		searchCrossReading:
			"lesen leser schriftart schriftgröße kartenklick reading font",
		searchCrossSettings:
			"update design erscheinungsbild speicher nutzung benachrichtigung modus updates theme storage",
		updatesTitle: "Updates",
		updatesHint:
			"Vorynth prüft die offiziellen GitHub-Releases auf eine neuere Version und aktualisiert sich im Hintergrund selbst. Jetzt prüfen — oder einfach warten: Eine neue Version wird dir automatisch angezeigt.",
		updatesCurrent: "Aktuelle Version",
		updatesLastChecked: "Zuletzt geprüft",
		updatesNever: "Nie",
		updatesCheck: "Nach Updates suchen",
		updatesChecking: "Suche…",
		updatesUpToDate: "Du bist auf dem neuesten Stand",
		updatesInstall: "{{version}} installieren",
		updatesError: "Update-Prüfung fehlgeschlagen:",
		updatesDevHint:
			"Automatische Updates gibt es nur in der installierten App — diese Entwicklungsversion kann sich nicht selbst ersetzen.",
		storageTitle: "Speicher & Verbrauch",
		storageHint:
			"Was Vorynth auf deiner Festplatte hält und was die Engine gerade nutzt.",
		storageLoading: "Messe…",
		storageTotal: "Gesamtdaten",
		storageApp: "App",
		storageRefresh: "Aktualisieren",
		storageLibraryDatabase: "Datenbank (Stories & alles)",
		storageLibraryMedia: "Medienbibliothek",
		storageLibraryBackups: "Backups",
		storageLibraryPlugins: "Plugins",
		storageItems: "{{count}} Elemente",
		storageStoriesLabel: "{{count}} Stories",
		storageStoriesSize: "≈ {{size}} Story-Text",
		storageClearStories: "Alle Stories löschen",
		storageClearStoriesBody:
			"Dadurch werden alle {{count}} Stories dauerhaft aus deiner Datenbank gelöscht.",
		storageClearStoriesKept:
			"Lesezeichen-Stories und Stories in Sammlungen bleiben immer erhalten.",
		storageClearStoriesRecommend:
			"Nicht empfohlen — nutze besser die Auto-Löschung oben, damit alte Stories automatisch gehen, während neue weiter ankommen.",
		storageClearStoriesConfirmLabel: "Alle Stories löschen",
		storageMediaLabel: "{{count}} Medien-Elemente",
		storageMediaSize: "{{size}} lokal gespeichert",
		storageClearMedia: "Medien löschen",
		storageClearMediaBody:
			"Dadurch werden {{count}} lokal gespeicherte Medien-Elemente ({{size}}) dauerhaft von der Festplatte entfernt.",
		storageClearMediaHint:
			"Medien bleiben auf den Quellseiten verfügbar — Vorynth streamt sie von dort erneut. Sichere vorher, was du brauchst.",
		storageClearMediaConfirmLabel: "Medien löschen",
		storageClearing: "Lösche…",
		storageMeasured: "Gemessen um {{at}}",
		storageSystemTitle: "Systemverbrauch",
		storageRam: "RAM in Benutzung",
		storageHeap: "Heap",
		storageCpu: "CPU",
		storageUptime: "Laufzeit",
		storageSystemMemory: "Frei / Gesamtspeicher",
		themeImport: "Theme importieren",
		themeCustomizeAi: "Mit KI anpassen",
		themeExportCurrent: "Aktuelles Theme exportieren",
		themeExport: "Exportieren",
		themeEdit: "Bearbeiten",
		themeDelete: "Löschen",
		themeCustomThemes: "Eigene Themes",
		themeImportDialogTitle: "Theme importieren",
		themeImportBody:
			"Füge das Theme-JSON ein oder wähle eine .json-Datei. Importierte Themes werden auf diesem Gerät gespeichert und können jederzeit bearbeitet, exportiert oder gelöscht werden.",
		themePastePlaceholder:
			'{"id":"aurora", "name":"Aurora", "light":{...}, "dark":{...}}',
		themePickFile: "Datei auswählen",
		themeImportAction: "Importieren",
		themeErrorInvalidJson: "Die Datei ist kein gültiges JSON.",
		themeErrorNotObject: "Das Theme muss ein JSON-Objekt sein.",
		themeErrorBadId:
			'"id" muss ein Kleinbuchstaben-Slug sein (Buchstaben, Ziffern, Bindestriche).',
		themeErrorReservedId: '"id" darf nicht "light" oder "dark" sein.',
		themeErrorBadName: '"name" ist erforderlich.',
		themeErrorNoTokens: "Das Theme hat keine --color-*-Tokens.",
		themeErrorBadTokens: '"light" und "dark" müssen Objekte sein.',
		themeErrorBadTokenValue: "Jeder Token-Wert muss eine Zeichenkette sein.",
		themeErrorBadTriplet:
			'Jeder --color-*-Wert muss ein "r g b"-Tripel sein (z. B. "255 87 51").',
		themeErrorBadIcon: '"icon" muss eine Zeichenkette sein.',
		themeErrorBadBackground:
			'"background" muss ein Objekt mit optionalen "light"/"dark"-Zeichenketten sein.',
		themeAiDialogTitle: "Mit KI anpassen",
		themeAiBody:
			"Kopiere die Anweisung, füge das Theme-JSON ein und sende sie an ChatGPT oder ein anderes LLM. Es antwortet mit neuem Theme-JSON — füge das über Import wieder ein.",
		themeAiPromptLabel: "Anweisung",
		themeAiJsonLabel: "Dein Theme-JSON",
		themeAiCopy: "Anweisung kopieren",
		themeAiCopied: "Kopiert!",
		themeEditDialogTitle: "Theme bearbeiten",
		themeEditBody:
			"Bearbeite das JSON und speichere — das Theme aktualisiert sich überall.",
		themeEditSave: "Speichern",
		themeDeleteConfirm:
			"Dieses eigene Theme löschen? Es kann nicht wiederhergestellt werden (exportiere es zuerst, wenn du eine Kopie willst).",
		notificationsTitle: "Benachrichtigungen",
		notificationsHint:
			"Was die Glocke in der oberen Leiste meldet. Optional Ereignisse auch im System-Benachrichtigungszentrum spiegeln.",
		notificationsEnabled: "Benachrichtigungen aktivieren",
		notificationsEnabledHint:
			"Benachrichtigungen in der Glocke anzeigen, wenn ein Job fertig ist oder eine neue Version verfügbar ist.",
		notificationsOs: "Systembenachrichtigungen",
		notificationsOsHint:
			"Auch an das Benachrichtigungszentrum des Betriebssystems senden. macOS fragt beim ersten Mal nach der Erlaubnis.",
		notificationsJobFinished: "Job fertig",
		notificationsJobFinishedHint:
			"Benachrichtigung, wenn ein Hintergrundjob abgeschlossen ist oder fehlschlägt — Sammeln, Generieren, Übersetzen und mehr.",
		notificationsUpdateAvailable: "Neue Version verfügbar",
		notificationsUpdateAvailableHint:
			"Benachrichtigung, wenn ein neueres Vorynth verfügbar ist.",
		crossPageHint: "Auf der Seite {{page}} zu finden — {{section}}",
		crossPageGo: "Zur Seite {{page}}",
		fontFamily: "Schriftart",
		fontDefault: "Standard (Geist)",
		fontSize: "Textgröße",
		fontSizeHint:
			"Die globale Größe gilt für alle Fenstergrößen. Im erweiterten Modus lässt sich jede Fenstergröße einzeln einstellen; eine Änderung löst sie vom globalen Wert.",
		fontSizeCompact: "Kompakt (< 640px)",
		fontSizeTablet: "Tablet (640–1023px)",
		fontSizeDesktop: "Desktop (1024–1919px)",
		fontSizeLarge: "Groß (1920px und mehr)",
		fontFamilyTip:
			"Die globale Schrift gilt für alle Oberflächensprachen. Im erweiterten Modus kann jede Sprache ihre eigene Schrift erhalten; sie folgt dann nicht mehr der globalen Auswahl.",
		fontAdvanced: "Erweiterte Schriften pro Sprache",
		fontAdvancedHint:
			"Zeigt eine eigene Schrift für jede mitgelieferte Oberflächensprache.",
		fontLanguageOverrides: "Sprachschriften",
		fontUseGlobal: "Globale Schrift verwenden",
		fontSizeGlobal: "Globale Textgröße",
		fontPx: "{{px}} px",
		fontPxInput: "Grundtextgröße in Pixeln",
		fontSizeAdvanced: "Erweiterte Größen pro Fenstergröße",
		fontSizeAdvancedHint:
			"Zeigt eine eigene Textgröße für jeden Fensterbereich.",
		fontFollowingGlobal: "Folgt global",
		fontCustom: "Eigene",
		fontResetGlobal: "Global zurücksetzen",
		fontSearch: "Schriftarten suchen…",
		fontImport: "Eigene Schriftart importieren",
		fontReset: "Zurücksetzen",
		fontImportFailed: "Schriftdatei konnte nicht geladen werden.",
		briefActionsTitle: "Story-Karten-Aktionen",
		briefActionsHint:
			"Ordne die Schaltflächen jeder Story-Karte und wähle, welche hinter dem Menü „Mehr“ liegen. Ziehen zum Umsortieren.",
		briefAction: {
			readSource: "Quelle lesen",
			viewToggle: "Ansicht",
			save: "Speichern",
			inMore: "Im Menü „Mehr“ anzeigen",
		},
		readerActionsTitle: "Reader-Aktionen",
		readerActionsHint:
			"Ordnen Sie die Schaltflächen der unteren Leserleiste per Ziehen und wählen Sie, welche hinter dem Menü „⋮ Mehr“ liegen. Gilt für die Artikel- und Einblicksseiten — nichts wird ausgeblendet.",
		readerInBar: "In der Leserleiste",
		readerInMore: "Hinter „⋮ Mehr“",
		briefInBar: "In der Kartenleiste",
		briefInMore: "Hinter „⋮ Mehr“",
		readerSettings: "Leser-Einstellungen",
		supportReminder: "Erinnerung „Autor unterstützen“ anzeigen",
		supportReminderHint:
			"Lenkt Sie vor dem Öffnen des integrierten Lesers zur Originalseite.",
		keepMediaLocal: "Medien standardmäßig lokal speichern",
		keepMediaLocalHint:
			"Wenn aktiv, werden Medien aus geöffneten Artikeln für Offline-Lesen heruntergeladen. Standardmäßig aus — Medien werden aus der Quelle gestreamt.",
		cardClick: "Kartenklick",
		cardClickHint:
			"Wie eine Beitragskarte reagiert, wenn Sie sie drücken und darüber ziehen.",
		dragSelectsText: "Ziehen wählt Text aus",
		dragSelectsTextHint:
			"Wenn aktiv (Standard), wählt das Ziehen der Maus über einen Beitrag den Text aus, ohne ihn zu öffnen — ein sauberer Klick ist zum Öffnen erforderlich. Schalten Sie es aus, wenn Sie nie Text mit der Maus auswählen und möchten, dass jedes Drücken-Loslassen den Beitrag öffnet.",
		resetAll: "Alles zurücksetzen",
		resetting: "Setze zurück…",
		confirmDialogs: "Bestätigungsdialoge",
		confirmDialogsHint:
			"Setzt alle „Nicht mehr fragen“-Auswahl zurück, damit Vorynth vor destruktiven Aktionen wieder nachfragt.",
	},
	provider: {
		label: "Bezeichnung",
		model: "Modell",
		apiKey: "API-Schlüssel",
		baseUrl: "Basis-URL",
		cancel: "Abbrechen",
		save: "Anbieter speichern",
		saving: "Speichere…",
		active: "Aktiv",
		setActive: "Als aktiv festlegen",
		switchToIntelligence: "Zum Intelligenz-Modus wechseln",
		switchToNews: "Zum Nachrichten-Modus wechseln",
		keyStored: "Schlüssel gespeichert",
		noKey: "kein Schlüssel",
		keyUndecryptable: "Schlüssel kann nicht entschlüsselt werden",
		undecryptableHint:
			"Dieser Schlüssel kann nicht entschlüsselt werden — der lokale Verschlüsselungsschlüssel ging wahrscheinlich verloren, als Ihre Daten wiederhergestellt oder bereinigt wurden. Entfernen Sie diesen Anbieter und fügen Sie ihn mit Ihrem API-Schlüssel erneut hinzu.",
		labelPlaceholder: "Mein Gemini-Schlüssel",
		apiKeyPlaceholder: "Schlüssel einfügen…",
		baseUrlPlaceholder: "http://localhost:11434",
		openaiBaseUrlHint:
			"Leer lassen, um die offizielle OpenAI-API zu verwenden (https://api.openai.com/v1).",
		ollamaMode: "Modus",
		ollamaLocal: "Lokal",
		ollamaCloud: "Cloud",
		ollamaLocalHint:
			"Dein eigener Ollama-Server — läuft auf diesem Gerät, kein API-Schlüssel nötig.",
		ollamaCloudHint:
			"Ollamas gehosteter Dienst — große Modelle ohne lokale GPU. Erfordert einen API-Schlüssel von ollama.com/settings/keys.",
		removeAria: "Entfernen",

		editTitle: "Anbieter bearbeiten",
		editModel: "Modell bearbeiten",
		editAria: "{{label}} bearbeiten",
		apiKeyKeep: "Leer lassen, um den gespeicherten Schlüssel zu behalten",
		saveChanges: "Änderungen speichern",
		browseModels: "Modelle durchsuchen",
		browseModelsHint: "Modellliste dieses Anbieters abrufen",
		browseModelsSaveFirst:
			"Speichere den Anbieter zuerst und durchsuche dann seine Modelle.",
		loadingModels: "Wird geladen…",
		hideModels: "Modelle ausblenden",
		modelHintLabel: "Beispiel:",
		modelsUnavailable:
			"Die Modellliste konnte nicht geladen werden. Gib die Modell-ID manuell ein.",
		modelCatalog: "{{count}} Modelle · {{text}} erzeugen Text",
		refreshModels: "Aktualisieren",
		modelsFallback:
			"Live-Liste nicht verfügbar — bekannte stabile Modelle werden gezeigt. Jede ID kann eingegeben werden.",
		pickModel: "Modell wählen",
		modelSearch: "Modelle suchen",
		modelSearchEmpty: "Kein passendes Modell",
		pickModelHint: "Wähle ein Modell, um Tags und Limits zu sehen.",
		textGenerationYes: "Textgenerierung",
		textGenerationNo: "Keine Textgenerierung",
		deprecatedModel: "Veraltet",
		contextWindow: "Kontext {{tokens}} Tokens",
		maxOutput: "Max. Ausgabe {{tokens}} Tokens",
		noTextGeneration: "kein Text",
		modelRequired: "Gib den Modellnamen ein.",
		geminiDocs: "Gemini-Modelle: ",
		geminiFreeTip:
			"Seit dem 10. August 2026 ist gemini-3.1-flash-lite mit 500 Anfragen pro Tag kostenlos.",
		openaiDocs: "OpenAI-Modelle: ",
		anthropicDocs: "Claude-Dokumentation: ",
		ollamaDocs: "Ollama-Dokumentation: ",
		ollamaHostTip:
			"Ollama fungiert als HOST-Anbieter — seine Modelle können sich jederzeit ändern; sieh in der Dokumentation nach der aktuellen Liste.",
		opencodeDocs: "OpenCode-Modelle: ",
		opencodePlan: "Tarif",
		opencodeZen: "Zen",
		opencodeGo: "Go",
		opencodeZenHint:
			"Nutzungsbasierter Zugriff auf Console-Modelle. Guthaben im OpenCode Console kaufen.",
		opencodeGoHint:
			"Abo mit monatlichen Limits. Die Nutzung wird von deinem Go-Kontingent abgezogen.",
		opencodeFreeHint:
			"Kostenlose Zen-Modelle funktionieren nur innerhalb von OpenCode; bezahlte Modelle und Go funktionieren hier.",
		test: "Testen",
		testing: "Teste…",
		testOk: "Erreichbar",
		testFail: "Nicht erreichbar — Schlüssel/Netzwerk prüfen",
		reasoningEffort: "Denkaufwand",
		reasoningEffortHint:
			"Der Standard sendet keinen Aufwand. Nur Reasoning-Modelle nutzen dies.",
		effortDefault: "Standard",
		effortMinimal: "Minimal",
		effortLow: "Niedrig",
		effortMedium: "Mittel",
		effortHigh: "Hoch",
		effortXHigh: "Sehr hoch",
		effortMax: "Maximal",
	},
	onboarding: {
		welcome: "Willkommen bei Vorynth",
		welcomeBody:
			"Vorynth ist eine lokal-orientierte persönliche Intelligenz-Engine für die Tech-Welt — Softwareentwicklung, Sicherheit, KI, Cloud. Es sammelt die Flut aus Ihren vertrauenswürdigen Quellen, ordnet sie zu einem kurzen Tagesbriefing und erklärt jeden Beitrag mit KI-Kontext: warum er wichtig ist, was er betrifft und was zu tun ist. Alles bleibt auf diesem Gerät — kein Konto, nichts wird geteilt.",
		privacy: "Privat durch Design",
		privacyBody:
			"Ihre Quellen, Beiträge und Ihr Leseverlauf bleiben auf diesem Gerät. Kein Konto, kein Tracking, kein Teilen.",
		begin: "Loslegen",
		config: "Machen Sie es intelligenter (optional)",
		configBody:
			"Verbinde einen optionalen KI-Dienst und Vorynth schreibt zu jeder Geschichte eine kurze, einfache Notiz — warum sie wichtig ist, was sich geändert hat und was du tun kannst. Du kannst das überspringen: Das tägliche Briefing funktioniert auch so.",
		selectProvider: "Einen KI-Dienst wählen",
		apiKey: "API-Schlüssel",
		apiKeyHint:
			"Wird verschlüsselt auf diesem Gerät gespeichert und nur an den von Ihnen gewählten Dienst gesendet.",
		newsOnly: "Vorerst überspringen — Nachrichten-Modus",
		newsOnlyBody:
			"Der Nachrichten-Modus sammelt und sortiert Beiträge ohne KI. Sie können jederzeit in den Einstellungen einen KI-Dienst hinzufügen.",
		continue: "Weiter",
		modelHint: "Leer lassen, um das Standardmodell des Anbieters zu verwenden.",
		back: "Zurück",
		savingProvider: "Speichere…",
		topics: "Was ist Ihnen wichtig?",
		topicsBody:
			"Wählen Sie einige Bereiche, damit Ihr Briefing die Beiträge zeigt, die Sie interessieren.",
		topicsHint:
			"Diese formen den Schwerpunkt Ihres Briefings — jederzeit im Profil änderbar.",
		ready: "Alles ist bereit",
		readyBody:
			"Vorynth holt gleich die neuesten Beiträge von Ihren Quellen. Das dauert einen Moment.",
		initialize: "Mein erstes Briefing starten",
		initializing: "Vorbereitung…",
		systemReady: "Ihre Daten verlassen dieses Gerät nie.",
		skip: "Einrichtung überspringen",
		skipHint:
			"Überspringen Sie die Einrichtung und starten Sie mit den Standardeinstellungen — Sie können den Willkommensbildschirm jederzeit aus den Einstellungen öffnen.",
		ollamaLocal: "Ollama (lokal)",
		apiKeyPlaceholder: "sk-...",
		appLanguage: "Anwendungssprache",
		aiLanguage: "KI-Ausgabesprache",
		languageSearch: "Sprachen suchen…",
		emptyTopicsBody:
			"Keine Themen ausgewählt — die offiziellen Quellen von Vorynth werden standardmäßig aktiviert, damit dein Brief nicht leer ist. Behalten?",
		emptyTopicsKeep: "Offizielle Quellen behalten",
		emptyTopicsDisable: "Deaktivieren",
		recapMode: "Modus",
		recapIntelligence: "Intelligenz",
		recapNews: "Nachrichten",
		recapTopics: "Themen",
		recapNoTopics: "Keine — offizielle Quellen",
		recapNoTopicsOff: "Keine — offizielle Quellen aus",
		recapUiLanguage: "App-Sprache",
		recapAiLanguage: "KI-Sprache",
		officialSources: "Offizielle Quellen aktiviert lassen",
		officialSourcesHint:
			"Vorynths offizielle Entwickler-News-Liste füllt dein Briefing standardmäßig. Schalte sie ab, wenn du nur eigene Themen willst.",
		previewOfficialSources: "Offizielle Quellen anzeigen",
		officialSourcesListName: "Vorynths offizielle Entwicklerliste",
		modesTitle: "Nachrichtenmodus vs. Intelligenzmodus",
		newsModeBody:
			"Der Nachrichtenmodus sammelt und ordnet Geschichten ohne KI — kein Schlüssel nötig, vollständig privat, funktioniert auf jedem Gerät.",
		intelModeBody:
			"Der Intelligenzmodus fügt jeder Geschichte KI-Kontext hinzu — warum sie wichtig ist, ihre Auswirkung und eine empfohlene Aktion. Er braucht einen der Anbieter unten.",
		whyKeyTitle: "Warum fragen wir nach einem Schlüssel?",
		whyKeyBody:
			"Deine Geschichten verlassen dieses Gerät nie. Der Schlüssel wird verschlüsselt gespeichert und deine Daten gehen nur an den von dir gewählten Anbieter — für die Analyse.",
		localTitle: "Datenschutz zuerst? Lokal ausführen.",
		localBody:
			"Wenn du gute Hardware hast, empfehlen wir ein starkes lokales Modell — DeepSeek oder ein anderes gutes offenes Modell — über Ollama. Nichts verlässt deinen Rechner.",
		cloudTitle: "Geschwindigkeit zuerst?",
		cloudBody:
			"Gemini, OpenAI oder Claude sind die empfohlenen Optionen, wenn Geschwindigkeit zählt und du dich mit einem Cloud-Anbieter wohlfühlst.",
		futureProvidersTip:
			"Tipp: Diese Liste wird mit der Zeit um weitere Anbieter erweitert — wirf immer einen Blick ins Changelog.",
		recapNote:
			"Alles kann jederzeit in Einstellungen und Profil geändert werden.",
		modelRequired: "Gib den Modellnamen ein, um fortzufahren.",
	},
	analyzing: {
		title: "Intelligenz destillieren",
		body: "Die lokale Engine verarbeitet Ihre Quellen. Das dauert einen Moment.",
		collecting: "Quellen sammeln",
		normalizing: "Inhalte normalisieren",
		dedup: "Duplikate erkennen",
		classifying: "Themen klassifizieren",
		ranking: "Wichtigkeit sortieren",
		analyzing: "Auswirkung analysieren",
		localizing: "Ausgabe lokalisieren",
		report: "Briefing zusammenstellen",
		running: "Läuft…",
		done: "Fertig",
		starting: "Starte die Engine…",
		generationFailed: "Erzeugung fehlgeschlagen.",
	},
	tiers: {
		signal: "Signal",
		trend: "Trend",
		"low-noise": "Geringes Rauschen",
	},
	docs: {
		searchPlaceholder: "Doku durchsuchen…",
		noResults: "Keine Doku passt zu „{{q}}“.",
	},
	common: {
		collect: "Sammeln",
		collecting: "Sammle…",
		generate: "Briefing erstellen",
		generating: "Erzeuge…",
		back: "Zurück",
		cancel: "Abbrechen",
		close: "Schließen",
		noResults: "Keine Treffer",
		dontShowAgain: "Nicht mehr anzeigen",
	},
	search: {
		title: "Suche",
		subtitle:
			"Durchsuchen Sie alles, was Vorynth gesammelt hat. Stichwort ist immer verfügbar; „Frage die KI“ nutzt RAG über Ihre Beiträge.",
		placeholder: "Beiträge durchsuchen…",
		search: "Suchen",
		searching: "Suche…",
		newsModeHint:
			"Nachrichten-Modus — fügen Sie einen LLM-Anbieter hinzu, um „Frage die KI“ zu nutzen",
		modeKeyword: "Stichwort",
		modeAskAi: "Frage die KI",
		advanced: "Erweiterte Suche",
		hideAdvanced: "Erweiterte Suche ausblenden",
		askingBackground:
			"Die KI antwortet im Hintergrund — Sie können weg navigieren; die Antwort erscheint hier, sobald sie bereit ist (auf 5 Anfragen/Min. begrenzt).",
		answer: "Antwort",
		citedCount: "{{count}} zitiert",
		tokensUsed: "{{count}} Tokens",
		openCitation: "Öffnen: {{title}}",
		moreCitations: "+{{count}} mehr",
		showLess: "Weniger anzeigen",
		expandInline: "Inline erweitern",
		export: "Exportieren",
		viewFullResult: "Vollständiges Ergebnis anzeigen",
		savingToHistory: "Wird im Verlauf gespeichert…",
		fullResultUnavailable: "Vollständiges Ergebnis nicht verfügbar",
		saving: "Speichere…",
		exportSourcesHeader: "Quellen",
		matches_one: "{{count}} Treffer",
		matches_other: "{{count}} Treffer",
		showingOf: "zeige {{shown}} von {{total}}",
		viewAllResults: "Alle {{count}} Ergebnisse anzeigen",
		score: "Punktzahl {{value}}",
		readSource: "Quelle lesen",
		advancedHint:
			"Strukturierte Filter über den gesammelten Korpus — für recherche-taugliche Abfragen.",
		keywords: "Stichwörter",
		fullTextTermsPlaceholder: "Volltextbegriffe (optional)",
		author: "Autor",
		authorPlaceholder: "z. B. BrianKrebs",
		source: "Quelle",
		filterBySourceAria: "Nach Quelle filtern",
		allSources: "Alle Quellen",
		collectedFrom: "Gesammelt ab",
		to: "bis",
		domains: "Domains",
		hasAiAnalysis: "Hat KI-Analyse",
		searchWithFilters: "Mit Filtern suchen",
		clearFilters: "Filter zurücksetzen",
		emptyTitleAi: "Fragen Sie alles",
		emptyTitleKeyword: "Beiträge finden",
		emptyAiEnabled:
			"Stellen Sie eine Frage in natürlicher Sprache — Vorynth antwortet aus Ihren gesammelten Beiträgen, mit Zitaten.",
		emptyAiNeedsProvider:
			"„Frage die KI“ benötigt einen LLM-Anbieter. Fügen Sie einen in den Einstellungen hinzu oder wechseln Sie für sofortige Ergebnisse zu Stichwort.",
		emptyKeyword:
			"Die Stichwortsuche läuft sofort über jeden Titel und Text, den Vorynth gesammelt hat. Drücken Sie Enter oder klicken Sie auf Suchen.",
	},
	categories: {
		ai: "KI",
		"software-engineering": "Softwareentwicklung",
		"programming-languages": "Programmiersprachen",
		"web-development": "Webentwicklung",
		backend: "Backend",
		devops: "DevOps",
		cloud: "Cloud",
		security: "Sicherheit",
		"open-source": "Open Source",
		other: "Sonstiges",
	},
	archive: {
		deleteTitle: "Endgültig löschen?",
		deleteMessage:
			"Dies entfernt das Element für immer — seine Notiz, Tags und jedes Lesezeichen gehen mit. Das kann nicht rückgängig gemacht werden.",
		deleteConfirm: "Löschen",
		title: "Archiv",
		subtitle:
			"Alles, was Vorynth gesammelt hat — Beiträge, gespeicherte Elemente, Zusammenfassungen, Suchen und KI-Antworten — in einem durchsuchbaren Bereich.",
		filterPlaceholder: "Nach Titel oder Notiz filtern…",
		filterAria: "Elemente filtern",
		filterAll: "Alle",
		editNoteAria: "Notiz bearbeiten",
		unarchiveAria: "Aus dem Archiv holen",
		archiveAria: "Archivieren",
		deletePermanentlyAria: "Endgültig löschen",
		notePlaceholder: "Notiz schreiben…",
		moveToCollectionAria: "In Sammlung verschieben",
		uncategorize: "Aus der Kategorie entfernen",
		moveTo: "Verschieben nach…",
		archived: "Archiviert",
		item_one: "Eintrag",
		showMore: "{{count}} weitere anzeigen ({{remaining}} übrig)",
		item_other: "Einträge",
		showArchived: "Archivierte anzeigen",
		showingArchived: "Archivierte werden angezeigt",
		itemsTitle: "Einträge",
	},
	article: {
		loading: "Lädt…",
		notFound: "Artikel nicht gefunden",
		back: "Zurück",
		backToBrief: "Zurück zum Briefing",
		by: "von",
		unknownSource: "Unbekannte Quelle",
		readOriginal: "Originalartikel lesen",
		readFullArticle: "Den vollständigen Artikel lesen",
		insightExplainer:
			"Dies ist die KI-Einsicht — die Analyse und was man dagegen tun kann. Für die ganze Geschichte öffnen Sie den Artikel-Leser.",
		openArticleReader: "Artikel-Leser öffnen",
		noContent: "Für diesen Artikel wurde kein Text gespeichert.",
		/** v1.8.3 — arXiv Story Renderer eyebrow above the abstract. */
		rendererArxivAbstract: "Zusammenfassung",
		translated: "Übersetzt",
		showOriginalTitle: "Originaltitel anzeigen",
		showTranslatedTitle: "Übersetzten Titel anzeigen",
		showOriginalBody: "Originaltext anzeigen",
		showTranslatedBody: "Übersetzten Text anzeigen",
		media: "Medien",
		mediaFromSource: "aus der Quelle gestreamt",
		releaseAll: "Alle freigeben",
		fromSource: "remote · aus der Quelle",
		keptLocal: "lokal gespeichert",
		keepLocal: "Lokal speichern",
		releaseLocal: "Lokale Kopie freigeben",
		zoom: "Zoom",
		close: "Schließen",
		markRead: "Als gelesen markieren",
		read: "Gelesen",
		save: "Speichern",
		saved: "Gespeichert",
		share: "Teilen",
		original: "Original",
		translate: "Übersetzen",
		translating: "Übersetze…",
		translateHint:
			"Übersetzen Sie Titel und Text dieses Beitrags in Ihre Intelligenz-Sprache.",
		translateFailed:
			"Übersetzung fehlgeschlagen — prüfen Sie Ihren LLM-Anbieter und versuchen Sie es erneut.",
		noInsightNews:
			"„Warum es wichtig ist / Auswirkung / Empfohlene Maßnahme“ erscheinen, wenn ein LLM-Anbieter konfiguriert ist — Vorynth befindet sich im Nachrichten-Modus.",
		noInsightPending:
			"Die KI-Analyse wurde für diesen Beitrag noch nicht ausgeführt.",
		generateInsight: "Erzeugen",
		generateInsightBusy: "Erzeuge…",
		generateInsightHint:
			"Die KI-Analyse dieses Beitrags erzeugen (Warum es wichtig ist / Auswirkung / Empfohlene Maßnahme).",
		generateInsightFailed:
			"Die Analyse konnte nicht erzeugt werden — versuchen Sie es erneut.",
		noInsightNoContent:
			"Dieser Beitrag kann nicht analysiert werden — er hat keinen Text. Sammeln Sie die Quelle zuerst neu, um den vollständigen Artikel zu holen.",
		recollect: "Neu sammeln",
		recollecting: "Sammle neu…",
		recollectHint:
			"Den Originalartikel dieses Beitrags neu abrufen, den Volltext aktualisieren, bei Bedarf neu übersetzen und die KI-Analyse erzeugen.",
		recollectFailed:
			"Neusammlung fehlgeschlagen — prüfen Sie die Verbindung und versuchen Sie es erneut.",
		retranslate: "Neu übersetzen",
		retranslating: "Übersetze neu…",
		retranslateHint:
			"Eine frische Übersetzung mit neuer KI-Ausgabe ausführen — nützlich nach einem Sprachwechsel oder wenn die aktuelle Übersetzung falsch aussieht.",
		retranslateFailed:
			"Neuübersetzung fehlgeschlagen — versuchen Sie es erneut.",
		more: "Mehr",
		moreAria: "Weitere Beitragsaktionen",
		viewArticle: "Artikelansicht",
		viewInsights: "Einsichten-Ansicht",
		viewArticleHint:
			"Den Artikel-Beitrag dieses Beitrags statt der KI-Einsichten anzeigen.",
		viewInsightsHint:
			"Die KI-Einsichten dieses Beitrags (Warum es wichtig ist / Auswirkung / Empfohlene Maßnahme) statt des rohen Artikels anzeigen.",
		contentCorruptedNote:
			"Der Text dieses Beitrags sieht aus, als wäre er aus der Oberfläche der Seite erfasst worden, nicht aus dem Artikel selbst. Sammeln Sie neu, um das Original von der Quelle zu holen.",
		export: "Exportieren",
		exportTitle: "Diesen Beitrag exportieren",
	},
	export: {
		exportTitle: "Exportieren",
		closeAria: "Export-Dialog schließen",
	},
	// v1.8.4 — per-table download (reader tables rendered from markdown
	// pipe-blocks). Real Excel/Word files, generated locally.
	tableExport: {
		downloadTable: "Tabelle herunterladen",
		excel: "Excel (.xlsx)",
		word: "Word (.docx)",
	},
	reader: {
		supportTitle: "Unterstützen Sie den Autor",
		supportBody:
			"Das kanonische Zuhause dieses Beitrags ist die Seite, die ihn veröffentlicht hat — dort erhält der Autor Anerkennung und Aufrufe. Erwägen Sie, das Original zu öffnen. Sie können hier trotzdem lesen, wenn Sie möchten.",
		article: "Artikel",
		openOriginal: "Original öffnen",
		readInVorynth: "In Vorynth lesen",
		changeInProfile: "später im Profil ändern.",
		dontShowAgain: "Dies nicht mehr zeigen —",
	},
	profile: {
		title: "Profil",
		subtitle:
			"Wie Vorynth Sie kennt. Ihre Identität, benutzerdefinierte Anweisung und Ihr Leseverhalten — alles lokal.",
		settingsTipTitle: "App-Einstellungen",
		settingsTipBody:
			"Engine-Status, LLM-Anbieter, Design und Datenverwaltung befinden sich auf der Einstellungen-Seite.",
		loading: "Profil lädt…",
		localUser: "Lokaler Benutzer",
		localEngine: "Lokale Engine",
		identity: "Identität",
		firstName: "Vorname",
		firstNamePlaceholder: "Vorname",
		lastName: "Nachname",
		lastNamePlaceholder: "Nachname",
		alias: "Alias",
		aliasPlaceholder: "Ein Name, unter dem Sie bevorzugt angesprochen werden",
		educationTitle: "Bildung & Erfahrung",
		fieldOfStudy: "Studienfach",
		fieldOfStudyPlaceholder: "z. B. Informatik",
		degreeLevel: "Abschluss",
		degreeNone: "Nicht festgelegt",
		experienceLevel: "Erfahrungsstufe",
		experienceNone: "Nicht festgelegt",
		educationTip:
			"Vorynth wird bald Quellen, Kategorien und Tags vorschlagen, die zu deinem Fach und Abschluss passen — alles andere bleibt zugänglich.",
		degree: {
			"high-school": "Abitur",
			associate: "Associate",
			bachelor: "Bachelor",
			master: "Master",
			phd: "Promotion",
			other: "Sonstiges",
		},
		experience: {
			beginner: "Anfänger",
			intermediate: "Fortgeschritten",
			advanced: "Erweitert",
			expert: "Experte",
		},
		saveIdentity: "Identität speichern",
		saving: "Speichere…",
		saved: "Gespeichert",
		saveFailed:
			"Speichern fehlgeschlagen. Prüfen Sie, ob die Engine läuft, und versuchen Sie es erneut.",
		customInstruction: "Benutzerdefinierte Anweisung",
		customInstructionHint:
			"Eine Anweisung, die die Antworten der KI von Vorynth ausrichtet — Ton, Tiefe, Sprache, was betont oder vermieden werden soll. Angewendet auf Ask-AI-Suche und Erzeugungsvorgänge.",
		customInstructionPlaceholder:
			"z. B. Sei prägnant und technisch. Bevorzuge Beispiele gegenüber Theorie. Vermeide Marketing-Sprache.",
		improve: "Verbessern",
		improving: "Verbessere…",
		improvedPreview: "Verbesserte Vorschau",
		restoreOriginal: "Entwurf wiederherstellen",
		apply: "Anwenden",
		discard: "Verwerfen",
		save: "Speichern",
		needProvider:
			"Fügen Sie in den Einstellungen einen LLM-Anbieter hinzu, um KI-gestützte Funktionen zu nutzen.",
		improveFailed:
			"Die Anweisung konnte nicht verbessert werden. Versuchen Sie es erneut.",
		behaviorSummary: "Verhaltenszusammenfassung",
		generate: "Erzeugen",
		regenerate: "Neu erzeugen",
		generating: "Erzeuge…",
		generateFailed:
			"Die Zusammenfassung konnte nicht erzeugt werden. Versuchen Sie es erneut.",
		generatedAt: "Erzeugt am",
		noSummary:
			"Noch keine Zusammenfassung. Erzeugen Sie eine aus Ihrem Such- und Briefing-Verlauf — sie beschreibt, was Sie tendenziell lesen und suchen.",
		interests: "Interessen & Themen",
		interestsHint:
			"Aus Ihrem Verlauf abgeleitet — die Kategorien und Suchanfragen, die in Ihren Briefings und Suchen am häufigsten vorkommen.",
		topCategories: "Top-Kategorien",
		recentSearches: "Letzte Suchen",
		noActivity:
			"Noch keine Aktivität. Führen Sie eine Suche aus oder lesen Sie ein Briefing, um dies zu füllen.",
		aiLanguage: "KI-Ausgabesprache",
		aiLanguageHint:
			"Die Sprache, die die KI von Vorynth verwendet, wenn sie Ihre Fragen beantwortet, Briefings erzeugt und Zusammenfassungen schreibt. Wählen Sie die Sprache, in der Sie Einsichten möchten.",
		aiLanguageAria: "KI-Ausgabesprache",
		categoryIdentity: "Wer Sie sind",
		categoryAi: "Wie die KI schreibt",
		categoryLanguages: "Sprachen",
		searchIdentity:
			"identität vorname nachname alias verhaltenszusammenfassung interessen themen identity",
		searchAi:
			"eigene anweisung ai ausgabe sprache schreiben custom instruction",
		searchLanguages:
			"sprache ui englisch persisch arabisch koreanisch japanisch chinesisch hebräisch spanisch deutsch russisch language",
	},
	media: {
		title: "Lokale Medien",
		subtitle:
			"Artikelmedien, die Sie auf diesem Gerät behalten möchten. Nichts wird ohne Ihre ausdrückliche Zustimmung gespeichert — geben Sie hier alles frei oder leeren Sie es.",
		back: "Zurück",
		loading: "Lädt…",
		totalSize: "Gesamtgröße",
		articles: "Artikel",
		items: "Elemente",
		itemsUnit: "Elemente",
		empty: "Nichts lokal gespeichert",
		emptyBody:
			"Öffnen Sie einen beliebigen Artikel und tippen Sie auf das Speichern-Symbol an einem Medienelement, um es hier für Offline-Lesen zu speichern.",
		release: "Freigeben",
		purgeAll: "Alles leeren",
		purgeConfirm:
			"Alle lokal gespeicherten Mediendateien löschen? Die Artikel selbst sind nicht betroffen.",
		unknownSource: "Unbekannte Quelle",
		download: "Herunterladen",
		downloadAria: "{{caption}} herunterladen",
		image: "Bild",
		video: "Video",
		downloadWithAttribution: "Mit Quellenangabe herunterladen",
		downloadWithAttributionHint:
			"Den Blog, den Artikeltitel und die Quellen-URL im Bild selbst nennen.",
		downloadOriginal: "Original herunterladen",
		downloadOriginalHint:
			"Die Datei genau wie gespeichert, ohne hinzugefügte Quellenangabe.",
		videoDownloadsAsIs:
			"Quellenangaben können nur in Bilder eingefügt werden — Videos werden als Originaldatei heruntergeladen.",
		viaVorynth: "Über Vorynth heruntergeladen",
		downloadFailed:
			"Der Download ist fehlgeschlagen — versuchen Sie es erneut.",
		downloadDisclaimerTitle: "Prüfen Sie die Richtlinie dieses Blogs",
		downloadDisclaimerBody:
			"Die Datenschutzrichtlinie dieses Blogs könnte das Herunterladen von Inhalten einschränken. Vorynth erlaubt Ihnen, trotzdem zu speichern — Sie sind dafür verantwortlich, wie Sie das Heruntergeladene verwenden. Sie können diese Warnung jederzeit unter Einstellungen → Medien wieder aktivieren.",
		previewAria: "{{caption}} in der Vorschau",
		close: "Schließen",
	},
	plugins: {
		title: "Plugins",
		subtitle:
			"Die Adapter, mit denen Vorynth Quellen sammelt — und die UI-Plugins, die eigene Dokumentation, Einstellungen, Menüeinträge und Designs hinzufügen. Jedes Plugin kann ausgeschaltet werden, außer Icon Pack, das die eigenen Symbole und Schriften der App antreibt und immer aktiv ist. Das Ausschalten eines Adapters pausiert seine Quellen, und sie kehren genau so zurück, wie sie waren, wenn Sie ihn wieder einschalten.",
		back: "Zurück",
		loading: "Plugins laden…",
		core: "Kern",
		coreHint:
			"Kern — wird mit Vorynth mitgeliefert. Das Ausschalten pausiert seine Quellen; jede Quelle behält ihren eigenen Zustand, sodass sie genau so fortgesetzt werden, wie sie waren, wenn Sie es wieder einschalten.",
		official: "Offiziell",
		officialHint:
			"Ein offizieller Connector — von Vorynth gegen eine echte Referenzquelle gebaut und live getestet.",
		sectionOfficial: "Offizielle Connectors",
		ui: "UI",
		uiHint:
			"Fügt der App Dokumentation, Einstellungen, Menüeinträge und Designs hinzu.",
		alwaysOn: "Immer an",
		alwaysOnHint:
			"Vorynth braucht dieses Plugin — es treibt die eigenen Symbole und Schriften der App an und kann nicht ausgeschaltet werden.",
		badgeTheme: "Design",
		badgeThemeHint:
			"Bringt ein Design mit — wählen Sie es unter Einstellungen → Darstellung.",
		badgeIcons: "Symbole",
		badgeIconsHint:
			"Bringt Offline-Symbolsätze mit, die andere Plugins verwenden können.",
		badgeFonts: "Schriften",
		badgeFontsHint:
			"Bringt Offline-Schriften mit, die andere Plugins verwenden können.",
		badgeRenderer: "Beitrags-Renderer",
		badgeRendererHint:
			"Exportiert Beiträge als Markdown, gestyltes HTML oder einen Screenshot.",
		badgeCopyright: "Urheberrecht",
		badgeCopyrightHint: "Fügt Urheberrechts-Angaben zu Mediendownloads hinzu.",
		on: "An",
		off: "Aus",
		disabledDependency:
			"Eine Abhängigkeit ist aus — dieses Plugin ist pausiert.",
		enabled: "Aktiviert",
		disabled: "Deaktiviert",
		active: "In Verwendung",
		activeHint:
			"Mindestens eine aktivierte Quelle sammelt gerade über diesen Connector.",
		idle: "Leerlauf",
		idleHint:
			"Keine aktivierte Quelle nutzt diesen Connector derzeit — er ist bereit, sammelt aber nicht.",
		toggleError:
			"Das Plugin konnte nicht geändert werden. Versuchen Sie es erneut.",
		dependencies: "Hängt ab von",
		version: "v{{version}}",
		empty: "Keine Plugins",
		docs: "Wie Plugins funktionieren",
		settingsSectionTitle: "{{name}}-Einstellungen",
		disabledTitle: "Plugin {{id}} ist aus",
		disabledBody:
			"Aktivieren Sie es auf der Plugins-Seite, um seine Seite und Beiträge zu sehen.",
		notLoadedTitle: "Plugin {{id}} ist nicht geladen",
		notLoadedBody:
			"Das Plugin-Paket wurde nicht gefunden oder konnte nicht geladen werden. Es wird mit der App mitgeliefert — installieren Sie es neu oder aktualisieren Sie es, um es wiederherzustellen.",
		readDocs: "Anleitung lesen",
		noView:
			"Dieses Plugin hat keine eigenständige Seite — seine Beiträge leben in Einstellungen und Docs.",
		installed: "Installiert",
		installedHint: "Aus Ihrem data/plugins-Ordner hinzugefügt — entfernbar.",
		searchPlaceholder: "Plugins durchsuchen…",
		searchLabel: "Plugins durchsuchen",
		noSearchResults: "Keine Plugins passen zu „{{q}}“.",
		sectionCore: "Kern",
		sectionInstalled: "Installiert",
		sectionBuiltIn: "Eingebaut",
		showCore: "Kern-Plugins anzeigen",
		hideCore: "Kern-Plugins ausblenden",
		showCoreHint:
			"Kern-Plugins werden mit Vorynth mitgeliefert. Das Ausblenden hält die Liste auf das fokussiert, was Sie hinzugefügt haben.",
		coreHidden: "Kern-Plugins sind ausgeblendet — {{count}} angezeigt.",
		scan: "Plugins scannen",
		scanHint:
			"Nach Plugin-Ordnern suchen, die in das data/plugins-Verzeichnis gelegt wurden.",
		scanning: "Scanne…",
		scanResultAdded: "{{count}} Plugin(s) installiert",
		scanResultRemoved: "{{count}} Plugin(s) entfernt",
		scanError:
			"Plugins konnten nicht gescannt werden. Versuchen Sie es erneut.",
		checkConnectors: "GitHub nach Connectors durchsuchen",
		checkConnectorsHint:
			"Ruft das offizielle Connector-Register aus dem Vorynth-GitHub-Repository ab — stellt offizielle Connectors (wie arXiv) bereit, sodass sie wie eingebaute aufgelöst werden.",
		connectorsChecking: "Prüfe…",
		connectorsAdded: "{{count}} offizieller(n) Connector(s) bereitgestellt",
		connectorsUpdated: "{{count}} Connector(s) aktualisiert",
		connectorsSkipped:
			"{{count}} Connector(s) übersprungen (erfordert ein neueres Vorynth)",
		connectorsUpToDate: "Die offiziellen Connectors sind aktuell.",
		connectorsError:
			"Das Connector-Register war nicht erreichbar. Versuchen Sie es erneut.",
		install: "Plugin installieren",
		installHint:
			"Wählen Sie eine .vorynth-plugin-Datei (ein Paket mit Code und Manifest des Plugins) — kein Ordnerstöbern nötig.",
		installing: "Installiere…",
		installResult: "{{name}} v{{version}} installiert",
		installError:
			"Dieses Plugin konnte nicht installiert werden. Die Datei ist möglicherweise beschädigt, oder ihre id gehört zu einem eingebauten Plugin.",
		pluginsDirLabel: "Plugin-Ordner",
		openFolder: "Ordner öffnen",
		openFolderHint:
			"Zeigt den Plugin-Ordner in Ihrem Dateimanager (Finder, Datei-Explorer oder Ihrem Linux-Dateimanager).",
		openInTerminal: "Im Terminal öffnen",
		openTerminalHint:
			"Öffnet den Plugin-Ordner in einem Terminal mit diesem Ordner als Arbeitsverzeichnis (PowerShell, Terminal.app oder Ihrem Linux-Terminal).",
		openFolderError:
			"Der Ordner konnte nicht geöffnet werden. Versuchen Sie es erneut.",
		openTerminalError:
			"Das Terminal konnte nicht geöffnet werden. Versuchen Sie es erneut.",
		desktopOnly: "Nur in der Vorynth-Desktop-App verfügbar.",
		remove: "Entfernen",
		removeTitle: "{{name}} entfernen?",
		removeBody:
			"Entfernt dieses Plugin und sein Paket aus Vorynth. Ihre Daten sind nicht betroffen.",
		removing: "Entferne…",
		removeError:
			"Das Plugin konnte nicht entfernt werden. Versuchen Sie es erneut.",
		securityHigh: "Sicherheitswarnung",
		securityMedium: "Sicherheitsprüfung",
		securityBadgeHint:
			"Der Code dieses Plugins wurde vom automatischen Sicherheitsscan markiert. Für Details klicken.",
		securityDetailsTitle: "Was der Scan gefunden hat",
		securityDetailsHint:
			"Der Scan meldet nur Muster — er führt nie Code aus. Aktivieren Sie es nur, wenn Sie diesem Plugin vertrauen.",
		securityRepeated: "×{{count}}",
		severityHigh: "Hoch",
		severityMedium: "Mittel",
		severityLow: "Niedrig",
		enableRiskyTitle: "{{name}} aktivieren?",
		enableRiskyBody:
			"Der Sicherheitsscan hat den Code dieses Plugins markiert. Das Aktivieren führt diesen Code innerhalb von Vorynth aus — fahren Sie nur fort, wenn Sie diesem Plugin vertrauen.",
		enableAnyway: "Trotzdem aktivieren",
	},
	// v1.8.3 — Story Renderer + source lifecycle strings (source form + Sources page).
	source: {
		rendererLabel: "Story-Renderer",
		rendererHint:
			"Wie die Geschichten dieser Quelle im Reader dargestellt werden. Auto = Auswahl nach Quellentyp; Plugins können eigene Renderer hinzufügen.",
		rendererAria: "Story-Renderer",
		rendererAuto: "Automatisch (nach Quellentyp)",
		rendererDocsLink: "Wie funktioniert der Story-Renderer?",
		rendererName: {
			generic: "Allgemein",
			"github-release": "GitHub-Release",
			arxiv: "arXiv-Papier",
		},
		extractionLabel: "Inhaltsextraktion",
		extractionHint:
			"Wie die Engine den gespeicherten Text aus dem Feed zusammensetzt. Auto = bevorzugt den vollständigen Feed-Text und holt die Seite nur, wenn der Text kurz ist.",
		extractionAria: "Inhaltsextraktion",
		extractionMode: {
			auto: "Automatisch",
			feed: "Nur Feed-Text",
			page: "Immer die Originalseite holen",
			snippet: "Nur Zusammenfassung",
		},
		status: {
			discovered: "Neu",
			fetch_test: "Teste",
			structure_analysis: "Wartet auf Bestätigung",
			verified: "Verifiziert",
			deprecated: "Veraltet",
		},
		confirm: "Bestätigen & aktivieren",
		confirmAria: "Strukturanalyse für {{name}} bestätigen",
		reactivate: "Reaktivieren",
		reactivateAria: "{{name}} reaktivieren",
		structureTitle:
			"Feed-Analyse: {{count}} von {{total}} Feldern gefunden — unten wird ein Story-Renderer vorgeschlagen.",
		structureField: {
			title: "Titel",
			description: "Beschreibung",
			contentEncoded: "Voller HTML-Text",
			images: "Bilder",
			author: "Autor",
			publishedAt: "Datum",
			categories: "Kategorien",
		},
		structureBodyLength: "Repräsentative Textlänge: {{length}} Zeichen.",
		structureSuggestion: "Vorschlag",
		structureApply: "Vorschlag übernehmen",
		structurePreview: "Vorschau — wie Geschichten dargestellt werden",
	},
	sources: {
		back: "Zurück",
		test: "Testen",
		testing: "Teste…",
		testOk: "Funktioniert — {{count}} Element(e) gefunden",
		testMissingFields: "Der Test braucht diese Felder: {{fields}}",
		fieldName: "Name",
		testFail: "Abruf fehlgeschlagen — {{message}}",
		configLabel: "{{label}}",
		testHint:
			"Ruft einige Elemente ohne Speichern ab, damit Sie Ihre Konfiguration prüfen können.",
		addSource: "Quelle hinzufügen",
		editSource: "Quelle bearbeiten",
		saveChanges: "Änderungen speichern",
		saving: "Speichere…",
		adding: "Füge hinzu…",
		searchPlaceholder: "Quellen durchsuchen…",
		searchAria: "Quellen nach Name, URL oder Kategorie durchsuchen",
		editAria: "{{name}} bearbeiten",
		nameLabel: "Name",
		namePlaceholder: "OpenAI Blog",
		editTitle: "Quelle bearbeiten",
		addTitle: "Neue Quelle hinzufügen",
		editSubtitle: "Ein Feed, aus dem Vorynth Beiträge sammelt.",
		cancel: "Abbrechen",
		enableAria: "{{name}} aktivieren",
		disableAria: "{{name}} deaktivieren",
		deleteAria: "{{name}} löschen",
		groupByAria: "Quellen gruppieren nach",
		groupList: "Liste",
		groupCategory: "Kategorie",
		groupCountry: "Land",
		groupCity: "Stadt",
		groupLanguage: "Sprache",
		groupUntagged: "Unmarkiert",
		groupedBy: "Alle Quellen nach {{dimension}}",
		groupHint:
			"Jede Gruppe hat einen Hauptschalter — eine ganze Kategorie, ein Land, eine Stadt oder Sprache auf einmal an/aus schalten oder einzelne Quellen umlegen. Jede Quelle zeigt ihr Sprachabzeichen (EN, ES, …).",
		groupEmpty: "Keine Quellen in dieser Ansicht.",
		groupSourceCount: "{{count}} Quellen",
		groupToggleOn: "Alle {{label}}-Quellen aktivieren",
		groupToggleOff: "Alle {{label}}-Quellen deaktivieren",
		countryLabel: "Land",
		countryHint: "Wo ist diese Quelle ansässig?",
		countryPlaceholder: "Beliebiges Land",
		cityLabel: "Stadt / Region",
		cityHint: "Optional — gruppiert Quellen in der Länderansicht nach Region.",
		cityPlaceholder: "z. B. Berlin",
		languageLabel: "Sprache",
		languageHint: "In welcher Sprache wird sie veröffentlicht?",
		languagePlaceholder: "Beliebige Sprache",
		scopeLabel: "Umfang",
		scopeHint:
			"Wie breit ist die Bedeutung dieser Quelle? Global betrifft alle (Cloudflare), Lokal ist städtisch.",
		scopePlaceholder: "Nicht klassifiziert",
		authorityLabel: "Autorität",
		authorityHint:
			"Wie glaubwürdig ist sie? Offiziell = die Organisation selbst, Forschung = Papiere, Medien = Journalismus, Community = Foren, Persönlich = der Blog einer Einzelperson.",
		authorityPlaceholder: "Nicht klassifiziert",
		impactAreasLabel: "Wirkungsbereiche",
		impactAreasHint:
			"Durch Kommas getrennte Kleinbuchstaben-Slugs — welche Felder diese Quelle berührt. Tippen Sie auf einen Vorschlag, um ihn hinzuzufügen.",
		impactAreasPlaceholder: "z. B. ai, security, cloud",
		deleteTitle: "Quelle löschen?",
		deleteMessage:
			'Die Quelle <0>"{{name}}"</0> und alle ihre gesammelten Beiträge werden endgültig entfernt. Das kann nicht rückgängig gemacht werden.',
		deleteMessageNoName:
			"Diese Quelle und alle ihre gesammelten Beiträge werden endgültig entfernt. Das kann nicht rückgängig gemacht werden.",
		deleteConfirm: "Quelle löschen",
		deleteTooltip: "Diese Quelle löschen",
		disableTooltip: "Diese Quelle deaktivieren",
		enableTooltip: "Diese Quelle aktivieren",
		timeRangeAria: "Zeitraum für {{name}}",
		timeRangeDaysAria: "Zeitraum in Tagen für {{name}}",
		fromDateAria: "Startdatum für {{name}}",
		toDateAria: "Enddatum für {{name}}",
		categoryAria: "Quellenkategorie",
		categoryLabel: "Kategorie",
		categoryHint:
			"Was für eine Quelle ist das? Wird zum Sortieren und Filtern verwendet.",
		countryAria: "Quellenland",
		languageAria: "Quellensprache",
		scopeAria: "Quellenumfang",
		authorityAria: "Quellenautorität",
		customCategoryPlaceholder: "z. B. hardware, robotics, quantum",
		tags: "Tags",
		tagsHint:
			"Labels wie „cloud“ oder „ai“ — tippen zum Suchen, Enter oder + zum Hinzufügen.",
		tagsPlaceholder: "cloud, ai, …",
		tagsAria: "Tags",
		tagsAdd: "Tag hinzufügen",
		categorySearchPlaceholder: "Kategorien suchen…",
		daysPlaceholder: "z. B. 45",
		exportList: "Als Liste exportieren",
		exportSelected: "{{count}} Quellen exportieren",
		selectedCount: "{{count}} ausgewählt",
		selectSourceAria: "{{name}} auswählen",
		exportDialogTitle: "Meine Quellen exportieren",
		exportDialogBody:
			"{{count}} Quellen werden als my-sources.json exportiert — im selben Format wie Vorynths Community-Quellenlisten, sodass sie jeder (oder jedes Gerät) importieren kann und du sie teilen oder ins Repo legen kannst.",
		exportName: "Listenname",
		exportNamePlaceholder: "z. B. Meine Lieblingsblogs",
		exportDescription: "Beschreibung",
		exportDescriptionPlaceholder: "Worüber deckt sich diese Liste?",
		exportCurator: "Kurator (optional)",
		exportCuratorPlaceholder: "z. B. dein GitHub-Benutzername",
		exportNsfw: "Diese Liste kann 18+-Inhalte enthalten",
		exportPublishHint:
			"Tipp: Lege die Datei unter sources/<curator>/<name>.json im Vorynth-GitHub-Repo ab, und sie wird zu einer Community-Liste.",
		exportDownload: "my-sources.json herunterladen",
		importList: "Liste importieren",
		importInvalidJson:
			"Diese Datei ist keine gültige Quellenliste (ungültiges JSON).",
		importInvalid:
			"Diese Datei ist keine gültige Quellenliste — jede Quelle braucht Name, URL, Typ und einen bekannten Adapter.",
		importFailed:
			"Quellenliste konnte nicht importiert werden. Versuch es erneut.",
	},
	sourceLists: {
		enabledTitle: "Quellenlisten",
		enabledSubtitle:
			"Kuratierte Gruppen von Quellen. Das Ausschalten einer Liste blendet ihre Quellen aus — nichts wird gelöscht.",
		mySources: "Meine Quellen",
		mySourcesHint:
			"Quellen, die Sie selbst erstellt haben. Sie sind Teil keiner Liste.",
		browseTitle: "Community-Listen durchstöbern",
		browseHint:
			"Listen, die über das Vorynth-GitHub-Repository beigetragen wurden. Eine Liste wird einmal heruntergeladen und funktioniert offline weiter.",
		checkGithub: "GitHub nach Listen durchsuchen",
		checkingGithub: "Prüfe…",
		checkFail:
			"Der Community-Katalog war nicht erreichbar. Ihre gespeicherten Listen sind unverändert.",
		official: "Offiziell",
		community: "Community",
		adultBadge: "18+",
		adultConfirmTitle: "Erwachseneninhalt",
		adultConfirmBody:
			"{{name}} ist als 18+ markiert und kann Inhalte enthalten, die für Minderjährige ungeeignet sind. Trotzdem hinzufügen?",
		addList: "Liste hinzufügen",
		addListAria: "Liste {{name}} hinzufügen",
		removeList: "Liste entfernen",
		hideList: "Ausblenden",
		removeConfirmTitle: "Diese Liste entfernen?",
		removeConfirmBody:
			"{{name}} wird von dieser Seite ausgeblendet. Nichts wird gelöscht — Ihre Quellen und jede geänderte Einstellung bleiben erhalten, und Sie können die Liste jederzeit wieder hinzufügen.",
		showAdult: "18+-Listen anzeigen",
		hideAdult: "18+-Listen ausblenden",
		sourceCount: "{{count}} Quellen",
		onOfTotal: "{{on}} von {{total}} an",
		offline: "Heruntergeladen — funktioniert offline",
		curatorBy: "von {{curator}}",
		noLists: "Noch keine Community-Listen.",
		noListsHint:
			"Community-Listen werden über das Vorynth-GitHub-Repository geteilt. Jetzt prüfen, um die neuesten zu holen.",
		refreshAdded: "Hinzugefügt: {{added}}",
		refreshUpdated: "Aktualisiert: {{updated}}",
		refreshUnchanged: "Unverändert: {{unchanged}}",
		refreshRemoved: "Repository verlassen: {{removed}}",
		refreshSkipped: "Übersprungen: {{skipped}}",
		listToggleAria: "{{name}} ausschalten",
		listEnableAria: "{{name}} einschalten",
		expandAria: "Quellen in {{name}} anzeigen",
		collapseAria: "Quellen in {{name}} ausblenden",
		previewAria: "{{name}} ansehen",
		previewTitle: "{{name}} — Quellen",
		previewBody: "{{count}} Websites in dieser Liste.",
		previewLoading: "Lädt…",
		previewEmpty: "Diese Liste hat noch keine Quellen.",
		previewOn: "An",
		previewOff: "Aus",
		editDisabledNote:
			"Quellen in einer Liste können nicht einzeln gelöscht werden — blenden Sie stattdessen die ganze Liste aus.",
		sourceCountLabel: "{{count}} Quellen",
		deleteListAria: "Liste {{name}} löschen",
		deleteTitle: "Diese Liste löschen?",
		deleteMessage:
			"{{name}} und alle {{count}} Quellen werden dauerhaft entfernt. Gesammelte Storys werden ebenfalls gelöscht — das kann nicht rückgängig gemacht werden.",
		deleteConfirm: "Liste löschen",
		deleteForceTitle: "Gespeicherte Storys werden gelöscht",
		deleteForceBody:
			"{{count}} gespeicherte Story(s) gehören zu dieser Liste und werden ebenfalls gelöscht. Trotzdem löschen?",
		deleteForceConfirm: "Trotzdem löschen",
		// v1.8.1 — per-list Update (downloaded community lists).
		updateListAria: "{{name}} aktualisieren",
		updateListHint:
			"Prüft das Community-Repository auf eine neuere Version dieser Liste.",
		updating: "Wird aktualisiert…",
		updated: "Aktualisiert",
		upToDate: "Aktuell",
	},
	reference: {
		greeting: "Hallo — dieses Plugin ist aktiv und trägt bei.",
		greetingOff:
			"Die Begrüßung ist in den Einstellungen dieses Plugins ausgeschaltet.",
		intro:
			"Reference Plugin v{{version}} — ein funktionierendes Beispiel für jeden Beitrag, den ein Laufzeit-Plugin leisten kann: Design, Einstellungen, Docs und einen Seitenleisten-Eintrag.",
		contributions: "Beiträge",
		theme: "Solar-Flare-Design unter Einstellungen → Darstellung",
		settings: "Persistierter Einstellungsbereich (zwei Schalter)",
		docs: "Eigener Docs-Leitfaden unter /docs#reference",
		sidebar: "Ein Seitenleisten-Eintrag, der diese Seite öffnet",
		greetingLabel: "Begrüßung anzeigen",
		greetingHint: "Schaltet die Nachricht auf der Seite dieses Plugins um.",
		compactLabel: "Kompakte Liste",
		compactHint:
			"Zeigt eine zweite persistierte Einstellung (derzeit kosmetisch).",
	},
	icons: {
		galleryTitle: "Icon-Pack-Galerie",
		gallerySubtitle:
			"Alles, was dieses Kern-Plugin mitbringt, vollständig offline — durchsuchbares Lucide, Font Awesome Solid und Brands, plus die gebündelten Schriften. Klicken Sie auf ein Symbol, um seinen SDK-Nutzungsausschnitt zu kopieren.",
		fontsTab: "Schriften",
		searchLabel: "Symbole durchsuchen",
		searchPlaceholder: "z. B. home, circle-xmark, github …",
		loading: "Lade Offline-Ressourcen…",
		showing: "Zeige {{shown}} von {{total}} ({{of}} gesamt)",
		truncated:
			"Zeige die ersten {{limit}} — verfeinern Sie Ihre Suche, um sie einzugrenzen.",
		empty: "Keine Symbole passen zu dieser Suche.",
	},
	storyRenderer: {
		exportTitle: "Diesen Beitrag exportieren",
		markdown: "Markdown",
		markdownHint: "Eine .md-Datei mit Titel, Quelle und vollständigem Text.",
		html: "Gestyltes HTML",
		htmlHint:
			"Eine einzelne eigenständige .html-Datei mit einem sauberen redaktionellen Design — funktioniert offline und öffnet sich überall.",
		png: "Screenshot (PNG)",
		pngHint: "Der gestylte Beitrag als PNG-Bild, bereit zum Teilen.",
		excel: "Excel (.xlsx)",
		excelHint:
			"Eine echte .xlsx-Arbeitsmappe — die Tabellen der Geschichte, ein Blatt pro Tabelle.",
		word: "Word (.docx)",
		wordHint: "Ein echtes .docx-Dokument mit den Tabellen der Geschichte.",
		noTables: "In dieser Geschichte gibt es keine Tabellen.",
		busy: "Vorbereitung…",
		close: "Schließen",
		exportFailed: "Der Export ist fehlgeschlagen — versuchen Sie es erneut.",
		includeMetadataLabel: "Beitrags-Metadaten einbeziehen",
		includeMetadataHint: "Quelle, Autor, Datum und Link oben in jedem Export.",
		preferTranslatedLabel: "Übersetzten Text verwenden",
		preferTranslatedHint:
			"Wenn eine Übersetzung existiert, exportieren Sie sie statt des Originals.",
		viewTitle: "Beitrags-Renderer",
		viewIntro:
			"Story Renderer v{{version}} — ein Kern-Plugin, immer an, das jeden Beitrag als Markdown, gestylte HTML-Seite oder teilbaren Screenshot liest.",
		viewFormats: "Formate",
	},
	mediaCopyright: {
		includeAttributionLabel: "Urheberrechts-Angabe zu Downloads hinzufügen",
		includeAttributionHint:
			"Heruntergeladene Bilder nennen den Blog, den Artikeltitel und die Quellen-URL. Jeder Download kann weiterhin wählen.",
		originalLabel: "Originale herunterladen",
		viewTitle: "Urheberrecht & Quellenangabe",
		viewIntro:
			"Copyright & Attribution v{{version}} — ein Kern-Plugin, immer an, das Ihren Downloads eine Wo-kommt-die-Medien-her-Angabe hinzufügt.",
		viewHow: "Wie Downloads sich verhalten",
	},
	collections: {
		title: "Sammlungen",
		subtitle:
			"Ordnen Sie alles, was Sie sammeln, in Kategorien und Ordnern — wie ein Datei-Explorer.",
		breadcrumbAria: "Breadcrumb",
		createFolderInside: "Einen Ordner in diesem Ordner erstellen",
		createTopLevelCategory: "Eine Kategorie auf oberster Ebene erstellen",
		newFolder: "Neuer Ordner",
		newCategory: "Neue Kategorie",
		newFolderIn: "Neuer Ordner in „{{name}}“",
		folderEmpty: "Dieser Ordner ist leer.",
		noCollectionsYet: "Noch keine Sammlungen.",
		collection: "Sammlung",
		items: "Elemente",
		itemCount_one: "{{count}} Element",
		itemCount_other: "{{count}} Elemente",
		moveItemsInto: "Archivelemente in „{{name}}“ verschieben",
		thisFolder: "diesen Ordner",
		addItems: "Elemente hinzufügen",
		clickFolderHint:
			"Klicken Sie auf einen Ordner, um zu sehen, was darin ist — doppelklicken Sie, um hineinzugehen.",
		loadingItems: "Lade Elemente…",
		subfoldersHint:
			"Keine Elemente direkt in diesem Ordner — seine Unterordner ({{folders}}) enthalten eigene Elemente. Doppelklicken Sie einen, um hineinzugehen.",
		noItemsHere:
			"Noch keine Elemente hier. Nutzen Sie „Elemente hinzufügen“, um Archivelemente in diesen Ordner zu verschieben.",
		showMore: "Mehr anzeigen ({{remaining}} verbleibend)",
		untitled: "Ohne Titel",
		openItem: "Element öffnen",
		moveToTrashTitle: "„{{name}}“ in den Papierkorb verschieben?",
		moveToTrashMessage:
			"Die Sammlung „{{name}}“ und alle ihre Unterordner werden in den Papierkorb verschoben — Sie können sie von der Papierkorb-Seite wiederherstellen. Es werden keine Beiträge oder Daten gelöscht.",
		moveToTrashConfirm: "In den Papierkorb verschieben",
		removeFromTitle: "Aus „{{name}}“ entfernen?",
		removeFromMessage:
			"„{{title}}“ wird diese Sammlung verlassen. Das Element selbst bleibt in Ihrem Archiv — nichts wird gelöscht.",
		removeFromConfirm: "Aus der Sammlung entfernen",
		thisItem: "Dieses Element",
		namePlaceholder: "Name…",
		nameAria: "Name der Sammlung",
		create: "Erstellen",
		done: "Fertig",
		addItemsTo: "Elemente zu „{{name}}“ hinzufügen",
		searchItemsPlaceholder: "Zu hinzuzufügende Elemente suchen…",
		searchItemsAria: "Elemente suchen",
		noMatchingItems: "Keine passenden Elemente.",
		typeToSearch: "Tippen Sie, um Ihre Archivelemente zu durchsuchen.",
		add: "Hinzufügen",
		folders_one: "{{count}} Ordner",
		folders_other: "{{count}} Ordner",
		items_one: "{{count}} Element",
		items_other: "{{count}} Elemente",
		empty: "Leer",
		rename: "Umbenennen",
		delete: "Löschen",
		categoryHint: "Kategorie — Klicken zum Auswählen, Doppelklick zum Öffnen",
		folderHint: "Ordner — Klicken zum Auswählen, Doppelklick zum Öffnen",
		actionsFor: "Aktionen für {{name}}",
		renameFor: "{{name}} umbenennen",
	},
	trash: {
		title: "Papierkorb",
		subtitle:
			"Gelöschte Sammlungen und Verlaufseinträge landen hier — nichts geht verloren, bis Sie es endgültig löschen.",
		body: "Das Löschen einer Sammlung oder eines Verlaufseintrags verschiebt sie in den Papierkorb, statt sie zu zerstören. Nach dem Aufbewahrungszeitraum unten werden Einträge im Papierkorb endgültig gelöscht — gespeicherte Elemente werden nie automatisch gelöscht.",
		emptyTrash: "Papierkorb leeren",
		emptyTrashHint: "Alles im Papierkorb endgültig löschen",
		emptyTrashConfirmTitle: "Papierkorb leeren?",
		retentionOff:
			"Der Papierkorb wird aufbewahrt, bis Sie ihn leeren (automatisches Löschen ist unter Einstellungen → Papierkorb aus).",
		retentionHint:
			"Einträge werden nach {{value}} {{unit}} automatisch gelöscht (Einstellungen → Papierkorb).",
		sectionRetentionOff:
			"0 behält alles im Papierkorb, bis Sie ihn leeren. Derzeit aus.",
		sectionRetentionHint:
			"z. B. entfernt 7 Tage Einträge im Papierkorb, die älter als 7 Tage sind. Derzeit {{value}} {{unit}}.",
		keepLabel: "Gelöschte Elemente aufbewahren für",
		keepAria: "Gelöschte Elemente aufbewahren für (Wert)",
		examplePlaceholder: "z. B. 7",
		unitAria: "Einheit der Papierkorb-Aufbewahrung",
		apply: "Anwenden",
		entryCount_one: "{{count}} Eintrag",
		entryCount_other: "{{count}} Einträge",
		emptyBody:
			"Der Papierkorb ist leer. Das Löschen einer Sammlung oder eines Verlaufseintrags verschiebt sie hierher, statt sie zu zerstören.",
		deleteForeverTitle: "„{{name}}“ endgültig löschen?",
		purgeBookmarkedMessage_one:
			"{{count}} gespeichertes Element darin wird ebenfalls endgültig entfernt — einschließlich seines Lesezeichens. Das kann nicht rückgängig gemacht werden.",
		purgeBookmarkedMessage_other:
			"{{count}} gespeicherte Elemente darin werden ebenfalls endgültig entfernt — einschließlich ihres Lesezeichens. Das kann nicht rückgängig gemacht werden.",
		purgeCollectionMessage:
			"Der Ordner und seine Unterordner werden endgültig entfernt. Beiträge darin wandern in „Unkategorisiert“ — es werden keine Artikel gelöscht, aber die Struktur ist für immer verloren.",
		purgeEntryMessage:
			"Der Verlaufseintrag und seine zwischengespeicherten Daten werden endgültig gelöscht. Das kann nicht rückgängig gemacht werden.",
		deleteForeverConfirm: "Endgültig löschen",
		deleting: "Lösche…",
		emptyBookmarkedMessage_one:
			"{{count}} gespeichertes Element im Papierkorb wird ebenfalls endgültig entfernt — einschließlich seiner Lesezeichen. Das kann nicht rückgängig gemacht werden.",
		emptyBookmarkedMessage_other:
			"{{count}} gespeicherte Elemente im Papierkorb werden ebenfalls endgültig entfernt — einschließlich ihrer Lesezeichen. Das kann nicht rückgängig gemacht werden.",
		emptyMessage:
			"Jeder Eintrag im Papierkorb wird endgültig gelöscht. Das kann nicht rückgängig gemacht werden.",
		emptying: "Leere…",
		kindCollection: "Sammlung",
		kindSearch: "Suche",
		kindBrief: "Briefing",
		kindGenerated: "Erzeugt",
		typeBadgeTitle: "Typ: {{label}}",
		deletedOn: "Gelöscht",
		savedCount_one: "{{count}} gespeichertes Element",
		savedCount_other: "{{count}} gespeicherte Elemente",
		restore: "Wiederherstellen",
		restoreTitle: "Am ursprünglichen Ort wiederherstellen",
		permanentlyDelete: "Endgültig löschen",
	},
	bookmarks: {
		title: "Lesezeichen",
		subtitle:
			"Beiträge und Elemente, die Sie gespeichert haben. Das Entfernen eines Lesezeichens löscht das Element selbst nie.",
		emptyTitle: "Noch keine Lesezeichen",
		emptyBody:
			"Klicken Sie im Briefing auf das Lesezeichen-Symbol eines Beitrags, um ihn hier zu speichern.",
		goToBrief: "Zum Briefing",
		savedItems: "Gespeicherte Elemente",
		tipTitle: "Organisieren Sie Ihre gespeicherten Elemente",
		tipBody:
			"Lesezeichen erscheinen auch im Archiv — markieren, notieren und in Ordner legen Sie sie dort.",
		archiveLink: "Archiv",
		removeTitle: "Lesezeichen entfernen?",
		removeMessage:
			"Das Element wird aus den Lesezeichen entfernt. Der Beitrag selbst bleibt im Archiv — Sie können ihn jederzeit wieder mit einem Lesezeichen versehen.",
		removeConfirm: "Lesezeichen entfernen",
		untitled: "Ohne Titel",
	},
	changelogPage: {
		title: "Änderungsprotokoll",
		releaseNotes: "Versionshinweise",
		subtitle:
			"Weniger lesen. Mehr verstehen. — jede Änderung, die uns hierher gebracht hat.",
		current: "Aktuell",
		hideTechnical: "Technische Details ausblenden",
		showTechnical: "Technische Details anzeigen",
		new: "Neu",
		improved: "Verbessert",
		fixed: "Behoben",
		security: "Sicherheit",
	},
	historyBrief: {
		notFound: "Briefing nicht gefunden",
		notFoundBody:
			"Diese Zeitraum-Zusammenfassung wurde möglicherweise gelöscht oder ist nicht mehr verfügbar.",
		storyCount_one: "{{count}} Beitrag",
		storyCount_other: "{{count}} Beiträge",
		archived: "archiviert",
		showOriginalTitle:
			"Die Zusammenfassung in der Mehrheitssprache ihrer Beiträge anzeigen",
		titleToday: "Das Briefing von heute — {{count}} Beiträge",
		titleWeek: "Das Briefing dieser Woche — {{count}} Beiträge",
		titleMonth: "Das Briefing dieses Monats — {{count}} Beiträge",
		titleAll: "Das Briefing aller Zeiten — {{count}} Beiträge",
		themes: "Themen",
		takeaways: "Wichtigste Erkenntnisse",
		recommendedActions: "Empfohlene Maßnahmen",
		aiGenerated: "KI-erzeugt",
		regenerateOnBrief: "Im Briefing neu erzeugen",
		regenerate: "Neu erzeugen",
		copyHeadline: "Überschrift kopieren",
		justNow: "gerade eben",
		minAgo: "vor {{count}} Min.",
		hoursAgo: "vor {{count}} Std.",
		daysAgo: "vor {{count}} Tagen",
		monthsAgo: "vor {{count}} Mon.",
		yearsAgo: "vor {{count}} J.",
	},
	historyGenerated: {
		notFound: "Erzeugung nicht gefunden",
		notFoundBody:
			"Dieses erzeugte Ergebnis wurde möglicherweise gelöscht oder ist nicht mehr verfügbar.",
		backToProfile: "Zurück zum Profil",
		tokens: "{{count}} Tokens",
		tokensUsed: "{{count}} Tokens verwendet",
		archived: "archiviert",
		behaviorSummary: "Verhaltenszusammenfassung",
		improvedCustomInstruction: "Verbesserte benutzerdefinierte Anweisung",
		improvedInstruction: "Verbesserte Anweisung",
		instruction: "Anweisung",
		regenerate: "Neu erzeugen",
		improveAgain: "Erneut verbessern",
		copyText: "Text kopieren",
		justNow: "gerade eben",
		minAgo: "vor {{count}} Min.",
		hoursAgo: "vor {{count}} Std.",
		daysAgo: "vor {{count}} Tagen",
		monthsAgo: "vor {{count}} Mon.",
		yearsAgo: "vor {{count}} J.",
	},
	historySearch: {
		notFound: "Sucheintrag nicht gefunden",
		notFoundBody:
			"Dieses Suchergebnis wurde möglicherweise gelöscht oder ist nicht mehr verfügbar.",
		backToSearch: "Zurück zur Suche",
		hitCount_one: "{{count}} Treffer",
		hitCount_other: "{{count}} Treffer",
		tokens: "{{count}} Tokens",
		reaskQuery: "Diese Abfrage erneut an die KI stellen",
		researchQuery: "Diese Abfrage erneut suchen",
		answer: "Antwort",
		citedSources_one: "{{count}} zitierte Quelle",
		citedSources_other: "{{count}} zitierte Quellen",
		score: "Punktzahl {{value}}",
		source: "Quelle",
		reask: "Erneut KI fragen",
		research: "Erneut suchen",
		copyQuery: "Abfrage kopieren",
		keyword: "Stichwort",
		exportSourcesHeader: "Quellen",
		justNow: "gerade eben",
		minAgo: "vor {{count}} Min.",
		hoursAgo: "vor {{count}} Std.",
		daysAgo: "vor {{count}} Tagen",
		monthsAgo: "vor {{count}} Mon.",
		yearsAgo: "vor {{count}} J.",
	},
	period: {
		today: "Heute",
		thisWeek: "Diese Woche",
		thisMonth: "Dieser Monat",
		allTime: "Alle Zeit",
	},
	sort: {
		newest: "Neueste",
		mostRelevant: "Relevanteste",
		mostImportant: "Wichtigste",
	},
	types: {
		article: "Beitrag",
		summary: "Zusammenfassung",
		"keyword-search": "Suche",
		"ai-ask": "Frage die KI",
		saved: "Gespeichert",
		stories: "Beiträge",
		summaries: "Zusammenfassungen",
		searches: "Suchen",
		aiAsks: "KI-Anfragen",
	},
	scope: {
		global: "Global",
		regional: "Regional",
		national: "National",
		local: "Lokal",
		community: "Community",
	},
	authority: {
		official: "Offiziell",
		research: "Forschung",
		community: "Community",
		media: "Medien",
		aggregator: "Aggregator",
		personal: "Persönlich",
	},
	history: {
		closeAria: "Verlauf schließen",
		howItWorks: "Wie der Verlauf funktioniert",
		readDocs: "Dokumentation lesen",
		titleBrief: "Briefing-Verlauf",
		fromBrief: "aus dem Briefing von heute",
		titleGenerated: "Erzeugungsverlauf",
		fromProfile: "aus dem Profil",
		titleSearch: "Suchverlauf",
		tabViews: "Angesehene Geschichten",
		filterPlaceholder: "Verlauf filtern…",
		recordKeywordTip:
			"Stichwort-Suchen erscheinen hier nur, wenn „Stichwort-Suchen aufzeichnen“ aktiv ist — KI-Suchen und Briefings werden immer aufgezeichnet.",
		openSettings: "Einstellungen öffnen",
		fromSearch: "aus der Suche",
		entries: "{{count}} Einträge",
		select: "Auswählen",
		done: "Fertig",
		noSearches: "Noch keine Suchen",
		noSearchesBody:
			"Führen Sie eine Stichwort- oder KI-Suche aus, und sie erscheint hier. KI-Antworten werden standardmäßig gespeichert; die Aufzeichnung von Stichwortsuchen kann in den Einstellungen aktiviert werden.",
		noBriefings: "Keine Briefings gespeichert",
		noBriefingsBody:
			"Erzeugen Sie eine Zeitraum-Zusammenfassung aus dem Briefing von heute, und sie wird automatisch hier gespeichert, sodass Sie sie ohne Neuerzeugung wieder aufrufen können.",
		noGenerations: "Noch keine Erzeugungen",
		noGenerationsBody:
			"Erzeugen Sie eine Verhaltenszusammenfassung oder verbessern Sie eine benutzerdefinierte Anweisung auf der Profilseite, und jede davon wird hier gespeichert.",
		hits: "{{count}} Treffer",
		tokens: "{{count}} Tokens",
		archived: "archiviert",
		moreActions: "Weitere Aktionen",
		rename: "Umbenennen",
		renameTitle: "Eintrag umbenennen",
		unarchive: "Aus dem Archiv holen",
		archive: "Archivieren",
		delete: "Löschen",
		deleteTitle: "Eintrag löschen?",
		deleteMessage: "Diesen Eintrag endgültig löschen?",
		deleteConfirm: "Löschen",
		deleteManyTitle: "{{count}} Einträge löschen?",
		deleteManyMessage:
			"{{count}} Einträge endgültig löschen? Das kann nicht rückgängig gemacht werden.",
		selectHint: "Wählen Sie Einträge aus, um Massenaktionen zu aktivieren",
		selectedCount: "{{count}} ausgewählt",
		periodToday: "Heute",
		periodWeek: "Woche",
		periodMonth: "Monat",
		periodAll: "Alle",
		kindSummary: "Zusammenfassung",
		kindInstruction: "Anweisung",
		modeAi: "KI",
		modeKw: "Stw.",
		timeJustNow: "gerade eben",
		timeMinutesAgo: "vor {{count}} Min.",
		timeHoursAgo: "vor {{count}} Std.",
		timeDaysAgo: "vor {{count}} Tagen",
		timeMonthsAgo: "vor {{count}} Mon.",
		timeYearsAgo: "vor {{count}} J.",
		recordBody:
			"Wählen Sie, was in der Verlaufsleiste gespeichert wird. Gespeicherte Einträge können jederzeit umbenannt, archiviert oder gelöscht werden.",
		recordAi: "KI-Suchen speichern",
		recordAiHint:
			"KI-Antworten kosten Tokens — behalten Sie sie, um sie ohne erneutes Ausführen wieder aufrufen zu können.",
		recordKeyword: "Stichwort-Suchen speichern",
		recordKeywordHint:
			"Stichwort-Suchen sind schnell und kostenlos — standardmäßig aus, um den Verlauf fokussiert zu halten.",
	},
	jobs: {
		title: "Aufträge",
		running_one: "{{count}} Auftrag läuft",
		running_other: "{{count}} Aufträge laufen",
		active: "Aktiv",
		noActive: "Keine aktiven Aufträge.",
		recent: "Letzte",
		refresh: "Aktualisieren",
		cancel: "Abbrechen",
	},
	usage: {
		title: "Nutzung",
		reset: "Zurücksetzen",
		totalRequests: "Anfragen gesamt",
		failed: "{{count}} fehlgeschlagen",
		totalTokens: "Tokens gesamt",
		tokenBreakdown: "{{prompt}} eingehend · {{completion}} ausgehend",
		last30Days: "Letzte 30 Tage",
		rateLimit: "Ratelimit",
		spacing: "{{seconds}} s zwischen Anfragen",
		byOperation: "Nach Vorgang",
		byProvider: "Nach Anbieter",
		noData: "Noch keine Daten.",
		breakdownLine: "{{requests}} Anfr. · {{tokens}} Tok",
		sinceHint:
			"Zählt seit {{date}}. Tokens werden geschätzt (4 Zeichen ≈ 1 Token), wenn ein Anbieter keine Metadaten bereitstellt.",
		opencodeGoTitle: "OpenCode-Go-Kontingent",
		opencodeRolling: "5-Stunden-Fenster",
		opencodeWeekly: "Wöchentlich",
		opencodeMonthly: "Monatlich",
		opencodeResets: "Zurückgesetzt am {{date}}",
		opencodeOk: "OK",
		opencodeRateLimited: "Limit erreicht",
		opencodePercent: "{{used}}% genutzt · {{remaining}}% übrig",
		opencodeUsageUnavailable:
			"Nutzung nicht verfügbar — Anbieterverbindung prüfen.",
		opencodeZenNote:
			"Zen ist nutzungsbasiert. Prüfe dein Guthaben im OpenCode Console.",
	},
	retention: {
		title: "Alte Beiträge automatisch löschen",
		body: "Vorynth behält standardmäßig alles. Schalten Sie dies ein, um Beiträge automatisch zu entfernen, wenn sie zu alt werden — unabhängig vom Zeitraum jeder Quelle.",
		enableLabel: "Automatisch löschen",
		olderThanDays:
			"Beiträge, die älter als {{count}} Tage sind, werden entfernt (täglich geprüft).",
		offHint: "Aus — jeder gesammelte Beitrag wird behalten.",
		deleteOlderThan: "Beiträge löschen, die älter sind als",
		deleteOlderThanAria: "Beiträge löschen, die älter sind als (Tage)",
		daysPlaceholder: "z. B. 30",
		days: "Tage",
		apply: "Anwenden",
		exampleHint:
			"z. B. entfernt 30 jeden Beitrag, der vor mehr als 30 Tagen gesammelt wurde. 0 schaltet das automatische Löschen aus.",
		neverDelete: "Nie löschen",
		protectBookmarked: "Beiträge mit Lesezeichen",
		protectBookmarkedHint:
			"Ein Lesezeichen ist Ihr Eigentum an einer Referenz (R-A10).",
		protectInCollection: "Beiträge in Sammlungen",
		protectInCollectionHint:
			"Alles, was Sie in einen Ordner oder eine Kategorie gelegt haben, bleibt erhalten.",
	},
	trashUnits: {
		days: "Tage",
		weeks: "Wochen",
		months: "Monate",
		years: "Jahre",
	},
	dataOwnership: {
		body: "Ihre Daten liegen in einer lokalen SQLite-Datei. Exportieren Sie eine Sicherung, stellen Sie aus einer wieder her oder löschen Sie alles endgültig.",
		backups: "Sicherungen",
		removeBackup: "Sicherung entfernen",
		exporting: "Exportiere…",
		sure: "Sicher?",
		deleting: "Lösche…",
		deleteEverything: "Ja, alles löschen",
		exported: "Sicherung exportiert: {{path}} ({{size}} KB)",
		exportFailed: "Export fehlgeschlagen: {{message}}",
		restoreFailed: "Wiederherstellung fehlgeschlagen: {{message}}",
		deleteFailed: "Löschen fehlgeschlagen: {{message}}",
		noBackups:
			"Noch keine Sicherungen — erstelle eine mit „Exportieren“ unten.",
		download: "In Downloads speichern",
		downloading: "Speichern…",
		downloaded: "In deinem Downloads-Ordner gespeichert.",
		downloadFailed: "Download fehlgeschlagen: {{message}}",
		kindEngine: "Engine-Sicherung",
		kindSqlite: "SQLite-Kopie",
	},
	typeBadge: {
		title: "Typ: {{label}}",
	},
	docsHelp: {
		howItWorks: "So funktioniert es",
	},
	periodSummary: {
		periodToday: "heute",
		periodWeek: "diese Woche",
		periodMonth: "diesen Monat",
		recently: "kürzlich",
		title: "Zeitraum-Briefing",
		intro:
			"Eine zusammenhängende Intelligenz-Zusammenfassung über die Beiträge von {{period}}.",
		summarize: "{{period}} zusammenfassen",
		summarizing: "Fasse zusammen…",
		showOriginalHint:
			"Die Zusammenfassung in der Mehrheitssprache ihrer Beiträge anzeigen",
		runningHint:
			"Läuft im Hintergrund — Sie können weg navigieren; das Ergebnis erscheint hier.",
		takeaways: "Wichtigste Erkenntnisse",
		moreInFullBrief: "+{{count}} mehr im vollständigen Briefing",
		basedOn: "Basiert auf {{count}} Beiträgen aus {{period}}.",
		openFullBrief: "Das vollständige Briefing öffnen",
		fullBriefUnavailable: "Vollständiges Briefing nicht verfügbar",
		viewFullBrief: "Vollständiges Briefing anzeigen",
	},
	summaryLanguage: {
		auto: "Auto (Mehrheit der Beiträge)",
	},
	attribution: {
		copyright: "©",
		source: "Quelle: ",
	},
	insight: {
		sourceLanguage: "Quellensprache",
		viewInsight: "Einblicksansicht",
		viewArticle: "Artikelansicht",
		outputLanguage: "Ausgabesprache",
		generated: "Erzeugt",
		mixed: "Gemischt",
	},
	llmError: {
		notConfigured:
			"Es ist kein KI-Anbieter konfiguriert. Fügen Sie in den Einstellungen einen hinzu, um KI-Funktionen zu nutzen.",
		keyMissing:
			"Der aktive KI-Anbieter hat keinen API-Schlüssel. Geben Sie ihn in den Einstellungen erneut ein.",
		keyUndecryptable:
			"Der API-Schlüssel des KI-Anbieters kann nicht entschlüsselt werden. Entfernen Sie den Anbieter und fügen Sie ihn in den Einstellungen erneut hinzu.",
		authFailed:
			"Der KI-Anbieter hat den API-Schlüssel abgelehnt. Prüfen Sie ihn in den Einstellungen und versuchen Sie es erneut.",
		rateLimited:
			"Der KI-Anbieter begrenzt die Anzahl der Anfragen. Warten Sie einen Moment und versuchen Sie es erneut.",
		unreachable:
			"Der KI-Anbieter konnte nicht erreicht werden. Prüfen Sie Ihre Verbindung und versuchen Sie es erneut.",
		error: "Die KI-Anfrage ist fehlgeschlagen. Versuchen Sie es erneut.",
		overloaded:
			"Der AI-Anbieter ist gerade ausgelastet. Warte kurz und versuche es erneut.",
		timeout:
			"Der AI-Anbieter hat zu lange gebraucht. Er ist vielleicht ausgelastet — versuche es erneut.",
	},
	// v1.8.0 — globales Update-Banner.
	updates: {
		bannerTitle: "Update verfügbar — Vorynth {{version}} ist bereit",
		bannerAction: "Herunterladen & installieren",
		bannerDownloading: "Lade herunter…",
		bannerInstalling: "Installiere… Vorynth wird neu gestartet",
		bannerDismiss: "Schließen",
		bannerError: "Die Update-Prüfung ist fehlgeschlagen.",
	},
	notifications: {
		aria: "Benachrichtigungen",
		title: "Benachrichtigungen",
		markAllRead: "Alle als gelesen markieren",
		clear: "Leeren",
		empty: "Noch keine Benachrichtigungen",
		unread: "Ungelesen",
		justNow: "Gerade eben",
		minutesAgo: "vor {{count}} Min.",
		hoursAgo: "vor {{count}} Std.",
		daysAgo: "vor {{count}} T.",
		jobDoneTitle: "Job fertig",
		jobFailedTitle: "Job fehlgeschlagen",
		updateTitle: "Update verfügbar — Vorynth {{version}}",
		updateBody: "Eine neuere Version ist bereit zur Installation. bildung",
	},
	gaming: {
		title: "Spiele",
		subtitle:
			"Folge den Spielen, die dich interessieren, und lies ihre offiziellen Release-Notizen, Patch-Notizen und Update-Ankündigungen — lokal für Offline-Lesen gespeichert.",
		loading: "Wird geladen…",
		retry: "Erneut versuchen",
		refreshAll: "Alle aktualisieren",
		refresh: "Aktualisieren",
		refreshing: "Wird aktualisiert…",
		searchLabel: "Spiel suchen",
		searchPlaceholder: "z. B. Counter-Strike 2",
		searchHint:
			"Durchsucht Wikidata nach Titel und ordnet das Spiel seiner Steam-AppID zu. Kein Konto, kein Schlüssel.",
		searchManualHint:
			"Die Titelsuche ist aus. Füge das Spiel unten per Steam-AppID hinzu — das funktioniert immer.",
		searchButton: "Suchen",
		searching: "Wikidata wird durchsucht…",
		searchEmpty:
			"Kein passendes Spiel in Wikidata gefunden. Prüfe die Schreibweise oder gib unten die AppID ein.",
		searchUnavailable:
			"Wikidata ist gerade nicht verfügbar. Füge das Spiel unten per AppID hinzu.",
		appIdLabel: "Per Steam-AppID hinzufügen",
		appIdPlaceholder: "z. B. 730",
		appIdHint:
			"Die Zahl im Steam-Shop-Link (/app/730/). Fügt das Spiel auch hinzu, wenn die Suche fehlschlägt.",
		addGame: "Folgen",
		adding: "Wird hinzugefügt…",
		addError:
			"Das Spiel konnte nicht hinzugefügt werden. Prüfe die AppID und versuche es erneut.",
		followedTitle: "Gefolgte Spiele",
		followedCount: "{{count}} gefolgt",
		emptyTitle: "Noch keine Spiele gefolgt",
		emptyBody:
			"Suche oben ein Spiel oder füge es per Steam-AppID hinzu. Vorynth speichert hier seine offiziellen Notizen.",
		errorBody: "Die gefolgten Spiele konnten nicht geladen werden.",
		notesFor: "Notizen zu {{game}}",
		notesError: "Diese Notizen konnten nicht geladen werden.",
		noNotes: "Noch keine Notizen",
		noNotesBody:
			"Mit diesem Filter sind keine Notizen gespeichert. Aktualisiere oder wähle einen anderen Filter.",
		updated: "Aktualisiert {{when}}",
		neverUpdated: "Noch nicht aktualisiert",
		filterAll: "Alle",
		kindPatch: "Patch-Notizen",
		kindAnnouncement: "Ankündigungen",
		kindExternal: "Andere Berichte",
		offlineTitle: "Gespeicherte Notizen werden angezeigt",
		offlineBody:
			"Die letzte Aktualisierung ist fehlgeschlagen. Gespeichertes bleibt offline lesbar.",
		follow: "Folgen",
		following: "Gefolgt",
		followAria: "{{title}} folgen",
		unfollow: "Nicht mehr folgen",
		unfollowAria: "{{game}} nicht mehr folgen",
		unfollowTitle: "Diesem Spiel nicht mehr folgen?",
		unfollowMessage:
			"{{game}} sowie gespeicherte Notizen und Bilder werden von diesem Gerät entfernt. Du kannst später wieder folgen.",
		artworkFetch: "Artwork laden",
		artworkFetching: "Artwork wird geladen…",
		artworkFetchAria: "Steam-Artwork für {{game}} laden",
		artworkFetchFailed:
			"Steam-Artwork konnte nicht geladen werden. Versuche es erneut.",
		localArtworkNote:
			"Beim Import wird kein Artwork heruntergeladen. Nutze bei einem gefolgten Spiel „Artwork laden“, wenn du es möchtest (online).",
		artworkAlt: "Artwork zu {{game}}",
		artworkPreview: "Spielgrafik",
		cachedBadge: "Gespeichert",
		unknownPublisher: "Publisher nicht angegeben",
		noteCount: "{{count}} Notizen",
		openStore: "Steam-Shop",
		openOriginal: "Auf Steam lesen",
		sourceSteam: "Steam (Valve)",
		sourceWikidata: "Wikidata",
		appIdShort: "AppID {{id}}",
		cacheNote:
			"Gespeicherte Notizen bleiben bis zu {{days}} Tage auf diesem Gerät. Nichts wird hochgeladen.",
		manageCache: "Spiele-Cache verwalten",
		localTitle: "Steam auf diesem Gerät",
		localHint:
			"Nutze optional die bereits installierte Steam-Bibliothek. Nach der Zustimmung liest Vorynth nur zwei bekannte Metadatendateien — niemals Login, Sitzung oder die Steam-Oberfläche.",
		localDetected: "Steam auf diesem Gerät erkannt.",
		localNotDetected: "Steam wurde auf diesem Gerät nicht erkannt.",
		localInstallHint:
			"Installiere Steam, melde dich dort bei Bedarf an und komm zurück. Die Anmeldung erfolgt in Steam — Vorynth fragt sie nicht ab, erkennt sie nicht und steuert sie nicht.",
		localInstallLink: "Steam-Installationsseite öffnen (externer Browser)",
		localUse: "Steam auf diesem Gerät verwenden",
		localUsing: "Steam-Bibliothek dieses Geräts wird verwendet",
		localModeBadge: "Lokaler Modus",
		localNote:
			"Der lokale Modus durchsucht nur installierte Steam-Spiele. Öffentliche Suche ist aus. Ist „Im Hintergrund aktualisieren“ an, speichert Vorynth weiterhin offizielle Steam-Store-Details (Genres, Erscheinungsdatum) für Sortierung und Filter — schalte den Schalter aus, um Hintergrundanfragen zu verhindern.",
		localOnlineNotes:
			"Notizen importierter Spiele benötigen weiterhin eine Online-Anfrage an Steam.",
		localSignInNote:
			"Die Anmeldung bei Steam (falls nötig) erfolgt in Steam. Vorynth erkennt und steuert sie nicht.",
		localApps: "{{apps}} installierte Spiele in {{libraries}} Bibliotheken",
		localRescan: "Bibliothek erneut scannen",
		localDisconnect: "Steam trennen",
		localDisconnectTitle: "Steam trennen?",
		localDisconnectMessage:
			"Gaming kehrt in den öffentlichen Modus zurück. Gefolgte Spiele und gespeicherte Notizen bleiben auf diesem Gerät.",
		localInstalled: "Installiert",

		badgeTest: "Test",
		badgeDemo: "Demo",
		localInstalledNote:
			"Dies sind auf diesem Gerät installierte Spiele — keine Kauf-, Eigentums- oder vollständige Store-Liste.",
		localFilterAll: "Alle installierten",
		localFilterFollowing: "Gefolgt",
		localNoFollowing: "Keine gefolgten Spiele in der Installationsliste.",
		localDesktopRequired:
			"Lokale Steam-Steuerungen sind nur in der Vorynth-Desktop-App verfügbar.",
		recommendationTitle: "Gaming lokal mit Steam",
		recommendationBody:
			"Nutze die auf diesem Gerät installierte Steam-Bibliothek, um Spiele zu finden und zu importieren. Patch-Notizen bleiben in beiden Modi verfügbar.",
		recommendationAction: "Steam in den Einstellungen einrichten",
		localLibraryTitle: "Aus der Steam-Bibliothek importieren",
		localLibraryHint:
			"Wähle die installierten Spiele zum Folgen. Der Import nutzt nur lokale Metadaten — kein Netzwerk, keine Erkennung, kein Notiz-Download.",
		localSearchPlaceholder:
			"Installierte Spiele durchsuchen – Titel, Publisher oder Entwickler",
		localNoGames:
			"Keine installierten Spiele gefunden. Liegt Steam an einem unüblichen Ort, wird es evtl. nicht erkannt.",
		localSelected: "{{count}} ausgewählt",
		localSelectAll: "Alle angezeigten auswählen",
		localClear: "Leeren",
		localImportListAria: "Spiele zum Importieren",
		localImport: "Auswahl importieren",
		localImporting: "Importiere…",
		localImported: "Importiert",
		localImportDone: "{{imported}} importiert, {{skipped}} übersprungen.",
		localShowing: "{{shown}} von {{total}} angezeigt — Suche zum Eingrenzen.",
		localFetchNotes: "Notizen abrufen (online)",
		localSearchInSteam: "In Steam suchen",
		localSearchInSteamHint:
			"Öffnet den echten Steam-Client. Nichts startet vor dem Klick.",
		localNotEnabled: "Lokaler Steam-Modus ist nicht aktiviert.",
		localSearchEmpty: "Kein passendes Spiel in der lokalen Bibliothek.",
		storeSearchTitle: "Steam-Shop durchsuchen",
		storeSearchHint:
			"Suche bei Steam nach Name, AppID oder Shop-Link. Ergebnisse stammen aus Valves öffentlichem Shop; Folgen ist eine separate Aktion.",
		storeSuggestLabel: "Eines davon ausprobieren",
		storeSuggestionFinals: "THE FINALS",
		storeSuggestionApex: "Apex Legends",
		storeSuggestAria: "{{name}} im Steam-Shop suchen",
		storeUrlHint:
			"Auch ein Steam-Shop-Link oder eine AppID wie 730 funktioniert.",
		storeResultsCount: "{{count}} Steam-Shop-Ergebnisse",
		followingNavHint: "Wähle ein Spiel, um seine Patch-Notes zu lesen.",
		notesPlaceholderTitle: "Spiel auswählen",
		notesPlaceholderBody:
			"Wähle unter „Gefolgt“ ein Spiel, um hier seine offiziellen Patch-Notes und Ankündigungen zu lesen.",
		libraryExpand: "Spiele importieren",
		libraryHide: "Import ausblenden",
		libraryInstalledCount: "{{count}} installierte Spiele",
		notesFilterAria: "Notizen nach Typ filtern",
		storeSearchPlaceholder: "Spielname, AppID oder Steam-Link",
		storeSearchEmpty: "Keine Ergebnisse im Steam-Shop.",
		storeSearchUnavailable: "Die Steam-Shop-Suche ist derzeit nicht verfügbar.",
		storeOpenInSteam: "Steam-Shop öffnen",
		storeSourceSteam: "Steam-Shop",
		storeSourceManual: "AppID-Fallback",
		inSteamLibrary: "In der Steam-Bibliothek",
		myLibraryTitle: "Meine Bibliothek",
		myLibraryCount: "{{total}} installierte Spiele · {{shown}} angezeigt",
		myLibraryShowAll: "Alle anzeigen ({{count}})",
		ownedTitle: "In der Steam-Bibliothek (optional)",
		ownedHint:
			"Vorynth erkennt das zuletzt auf diesem Gerät verwendete Steam-Konto, sodass du nie eine SteamID64 eingeben musst. Valve verlangt für diese Abfrage einen kostenlosen persönlichen Web-API-Schlüssel: einmal eingeben, optional auf diesem Gerät merken. Das belegt Bibliothekszugehörigkeit, keinen Kauf.",
		ownedAccountLabel: "Steam-Konto: {{name}}",
		ownedAccountId: "SteamID64 {{id}}",
		ownedNoAccount:
			"Steam ist installiert, aber es konnte kein angemeldetes Konto gelesen werden. Gib die Daten manuell ein.",
		ownedUseAdvanced: "Daten manuell eingeben",
		ownedSavedKey:
			"Der auf diesem Gerät gespeicherte Steam-Web-API-Schlüssel wird verwendet.",
		ownedForgetKey: "Gespeicherten Schlüssel vergessen",
		ownedRememberKey: "Diesen Schlüssel auf diesem Gerät merken",
		ownedRememberHint:
			"Wird nur in der Vorynth-Desktop-App auf diesem Gerät gespeichert — nie in der Engine-Datenbank oder in Protokollen, und nur an Valves GetOwnedGames gesendet.",
		ownedGetKey: "Steam-Web-API-Schlüssel holen",
		ownedGetKeyHint:
			"Valve verlangt für diese Abfrage einen kostenlosen persönlichen Schlüssel. Öffne Valves Seite, erstelle einen und füge ihn hier einmal ein.",
		ownedAdvanced: "Erweitert",
		ownedAdvancedHint:
			"Andere SteamID64 oder einen anderen Schlüssel verwenden. Manuelle Werte haben Vorrang vor dem erkannten Konto.",
		ownedApiKey: "Steam-Web-API-Schlüssel",
		ownedSteamId: "SteamID64 (17 Ziffern)",
		ownedRefresh: "Bibliothek aktualisieren",
		ownedCachedHint:
			"Aus dem Cache dieses Geräts geladen — „Bibliothek aktualisieren“ holt sie neu von Steam.",
		ownedCachedAt: "Zwischengespeichert {{date}}",
		ownedLoad: "Meine Bibliothek laden",
		ownedLoading: "Wird geladen…",
		ownedCount: "{{count}} Spiele in dieser Steam-Bibliothek sichtbar",
		ownedClear: "Bibliotheksdaten löschen",
		ownedNote:
			"„In der Steam-Bibliothek“ bedeutet, dass das Spiel in der Spieleliste des Kontos erscheint; es belegt keinen Kauf.",
		ownedError:
			"Steam hat diese Bibliothek nicht zurückgegeben. Prüfe Schlüssel, SteamID64 und die öffentliche Sichtbarkeit der Spieldetails.",
		imagePreviewTitle: "Patch-Notiz-Bild",
		imageSourceLabel: "{{game}} · {{note}}",
		imagePreviewError: "Dieses Bild konnte nicht vom Steam-CDN geladen werden.",

		imageLoading: "Bild wird geladen…",
		imageSizeProgress: "{{loaded}} von {{total}} · {{percent}} %",
		imageSizeUnknown: "{{loaded}} heruntergeladen",
		imageRemaining: "{{remaining}} übrig",
		imageLoadFailed: "Dieses Bild wurde nicht geladen.",
		imageReload: "Neu laden",
		imageZoomHint:
			"Scrollen oder mit zwei Fingern zoomen · ziehen zum Verschieben · Doppelklick zum Umschalten",
		imageViewerLabel:
			"Bildvorschau. Scrollen oder mit zwei Fingern zoomen, ziehen zum Verschieben, + oder − zum Zoomen und 0 zum Zurücksetzen.",
		imageZoomIn: "Vergrößern",
		imageZoomOut: "Verkleinern",
		imageZoomReset: "Bild einpassen",
		imageCreditLine:
			"{{game}} · {{note}} — Quelle: Steam (Valve) · gespeichert mit Vorynth",
		imageSaved: "Auf diesem Gerät gespeichert",
		imageSave: "In Vorynth speichern",
		imageSaving: "Wird gespeichert…",
		imageRemove: "Gespeichertes Bild entfernen",
		imageSaveError: "Das Bild konnte gerade nicht gespeichert werden.",
		imageOpenSteam: "Original-Patch-Notiz öffnen",
		imageClose: "Bild schließen",
		imageCloseAction: "Schließen",
		imageOpenAria: "Bildvorschau von {{game}}",
		imageTipTitle: "Patch-Notiz-Bilder behalten?",
		imageTipBody:
			"Speichere Bilder auf diesem Gerät, um sie offline zu lesen. Nichts wird gespeichert, ohne dass du es wählst.",
		imageTipAlways: "Bilder immer speichern",
		imageTipDismiss: "Nicht mehr anzeigen",
		imagesTitle: "Gespeicherte Bilder",
		imagesHint:
			"Bilder, die du aus Patch-Notizen behalten hast. Jedes zeigt seine Quelle und springt zu dieser Notiz.",
		imagesMenu: "Gespeicherte Bilder",
		imagesMenuHint: "Behaltene Bilder mit ihren Quell-Patch-Notizen",
		imagesCount: "{{count}} gespeicherte Bilder",
		imagesEmptyTitle: "Keine gespeicherten Bilder",
		imagesEmptyBody:
			"Öffne eine Patch-Notiz, wähle ein Bild und drücke in der Vorschau auf Speichern. Gespeicherte Bilder bleiben auf diesem Gerät, bis du sie entfernst.",
		imagesOpenNote: "Patch-Notiz öffnen",

		imagesPreviewAria: "Gespeichertes Bild von {{game}} ansehen",
		imagesSavedAt: "Gespeichert am {{date}}",
		imagesDeleteTitle: "Dieses gespeicherte Bild entfernen?",
		imagesDeleteMessage:
			"Das Bild wird von diesem Gerät gelöscht. Die zwischengespeicherte Patch-Notiz bleibt.",
		imagesDelete: "Bild entfernen",
		imagesStorageNote:
			"Gespeicherte Bilder sind deine Daten. Cache leeren löscht sie nie.",
		settingsSaveImages: "Patch-Notiz-Bilder automatisch speichern",
		settingsSaveImagesHint:
			"Wenn aktiv, werden Bilder aktualisierter Patch-Notizen auf dieses Gerät geladen. Standardmäßig aus; Speichern aus der Vorschau funktioniert immer.",
		settingsSavedImagesTitle: "Gespeicherte Bilder",
		settingsSavedImagesHint:
			"Bleiben auf diesem Gerät, bis du sie entfernst — Cache leeren berührt sie nie.",
		settingsOpenSavedImages: "Gespeicherte Bilder verwalten",
		settingsResetImageTips: "Bildtipps erneut anzeigen",
		settingsResetImageTipsHint:
			"Zeigt den Hinweis „Patch-Notiz-Bilder behalten?“ wieder an, nachdem du ihn ausgeblendet hast.",

		externalLink: {
			openInSteam: "In Steam öffnen",
			recommended: "Empfohlen",
			steamFailed:
				"Steam konnte nicht geöffnet werden. Nutze stattdessen „Im Browser öffnen“.",
			title: "Externen Link öffnen?",
			body: "Dieser Link öffnet sich außerhalb von Vorynth im Standardbrowser.",
			steamVerified: "Verifizierte Steam-Quelle",
			steamHint:
				"Das ist eine offizielle Steam-Domain, der Link ist sicher zu öffnen.",
			miscellaneous: "Sonstige Quelle",
			miscellaneousHint:
				"Das ist keine Steam-Domain. Öffne den Link nur, wenn du der Adresse vertraust.",
			address: "Adresse",
			open: "Im Browser öffnen",
			cancel: "Abbrechen",
		},
		aiGeneratedNotice:
			"KI-generierte Analyse – kann falsch sein. Prüfe vor dem Handeln die zitierten Patch-Notes.",
		aiEarlierPatch: "Früherer Patch",
		aiLatestPatch: "Neuester Patch",
		aiOpenCitation: "Quelle öffnen: {{title}}",
		aiChanges: "Vorher & nachher",
		aiInferredDirection:
			"Buff/Nerf-Richtung ist eine KI-Interpretation; die Vorher/Nachher-Werte und Einheiten stammen aus den zitierten Notes.",
		aiKeyPoints: "Wichtige Änderungen",
		aiImplications: "Build & Spielstil",
		aiFixes: "Fixes, Performance & Modi",
		aiSources: "Zitierte Patch-Notes",
		aiComparison: "Neuester vs. früherer",
		aiBefore: "Vorher",
		aiAfter: "Nachher",
		aiMissingValue: "Wert in der zitierten Note nicht genannt",
		aiDelta: "Änderung",
		aiDirectionBuff: "Buff",
		aiDirectionNerf: "Nerf",
		aiDirectionMixed: "Gemischt",
		aiDirectionNeutral: "Neutral",
		aiDirectionUnknown: "Unklar",
		aiEvidenceFact: "Dokumentiert",
		aiEvidenceInference: "Schlussfolgerung",
		aiEvidenceDesign: "Mögliche Designabsicht",
		aiPanelTitle: "KI-Patch-Analyse",
		aiPanelHint:
			"Erzeuge ein kurzes Briefing, eine ausführliche Zusammenfassung oder vergleiche zwei Patches. Nichts läuft, bis du wählst; wiederholte Anfragen öffnen dasselbe gespeicherte Ergebnis.",
		aiDesktopOnly:
			"Die KI-Patch-Analyse ist in der Vorynth-Desktop-App verfügbar.",
		aiError: "Die Analyse konnte nicht erzeugt werden. Versuche es erneut.",
		aiNoModel:
			"Es ist kein KI-Modell konfiguriert. Füge eines in den Einstellungen hinzu.",
		aiOpenSettings: "KI-Einstellungen öffnen",
		aiNoPatchNotes:
			"Noch keine Patch-Notes gespeichert. Aktualisiere das Spiel, um seine offiziellen Notes zu laden.",
		aiBrief: "Briefing",
		aiSummary: "Zusammenfassung",
		aiCompare: "Vergleichen",
		aiBriefHint: "Die Kurzfassung: was sich geändert hat und warum es zählt.",
		aiSummaryHint:
			"Eine ausführliche, strukturierte Lesart des neuesten Patches.",
		aiCompareHint:
			"Vergleiche zwei gespeicherte Notizen im gewählten Bereich; beide Seiten wählst du selbst.",
		aiCompareSides: "Zwei Notizen vergleichen",
		aiLatestLabel: "Erste Notiz",
		aiBaselineLabel: "Vergleichen mit",
		aiNoEarlier:
			"Für den Vergleich wird eine zweite gespeicherte Notiz in diesem Bereich benötigt. Aktualisiere das Spiel oder wähle einen anderen Bereich.",
		aiCompareMixedTip:
			"Du kannst hier eine Patch-Notiz mit einer Ankündigung vergleichen, aber das ergibt selten Sinn — wähle zwei Notizen desselben Typs für einen sinnvollen Vergleich.",
		aiInvalidSelection:
			"Wähle gespeicherte Notizen dieses Spiels im ausgewählten Bereich.",
		aiGenerating: "Wird erzeugt…",
		aiGeneratedAt: "Erzeugt am {{when}}",

		aiRegenerate: "Neu generieren",
		aiRegenerating: "Wird neu generiert…",
		aiRegenerateHint:
			"Die KI erneut auf genau diese Notizen anwenden und einen neuen Verlaufseintrag speichern.",
		aiRegenerateFailed:
			"Diese Analyse konnte nicht neu generiert werden. Versuche es erneut.",
		aiNoEvidence:
			"Die KI lieferte keine Aussagen, die anhand der zitierten Notes prüfbar sind.",
		aiHistoryTitle: "Gaming-Verlauf",
		aiHistoryHint:
			"Gespeicherte zitierte Analysen auf diesem Gerät. Öffne eine, um Quellen und Vergleichsbasis zu sehen.",
		aiFilterGame: "Nach Spiel filtern",
		aiFilterGamePlaceholder: "Spielname, AppID oder Steam-URL",
		aiFilterProvider: "Anbieter",
		aiFilterType: "Typ",
		aiHistoryError: "Der Gaming-Verlauf konnte nicht geladen werden.",
		aiHistoryEmpty: "Noch keine Gaming-Analysen",
		aiHistoryEmptyBody:
			"Öffne die Patch-Notes eines Spiels und erzeuge ein Briefing, eine Zusammenfassung oder einen Vergleich. Gespeicherte Ergebnisse erscheinen hier.",
		aiGoToGaming: "Zu Gaming",
		aiHeadlineFallback: "Patch-Analyse",
		aiHistoryLatest: "Neuester: {{title}} ({{date}})",
		aiHistoryBaseline: "Früherer: {{title}} ({{date}})",
		aiHistoryBack: "Zurück zum Gaming-Verlauf",
		aiHistoryNotFound: "Diese gespeicherte Analyse wurde nicht gefunden",
		aiHistoryNotFoundBody:
			"Vielleicht wurde sie entfernt. Öffne den Gaming-Verlauf und wähle eine andere.",
		aiLanguage: "KI-Sprache: {{language}}",
		moreActions: "Weitere Gaming-Aktionen",
		historyMenu: "Gaming-Verlauf",
		historyMenuHint:
			"Gespeicherte zitierte Briefing-, Zusammenfassungs- und Vergleichsergebnisse.",
		aiOpenCitedPassage: "Zitierte Stelle in {{title}} öffnen",
		aiCitationActionHint:
			"Klicken, um die zitierte Stelle im Reader hervorzuheben →",
		aiCitationUnavailableTitle:
			"Die genaue Stelle konnte nicht hervorgehoben werden",
		aiCitationMissingRecord:
			"Die gespeicherte Analyse konnte nicht erneut geöffnet werden.",
		aiCitationWrongIdentity:
			"Dieses Zitat gehört zu einem anderen Spiel oder Patch.",
		aiCitationMissingCitation:
			"Die zitierte Stelle ist nicht Teil dieser gespeicherten Analyse.",
		aiCitationMissingNote: "Diese Patch-Notiz ist nicht mehr im lokalen Cache.",
		aiCitationMissingSnapshot:
			"Die Analyse hat keinen Quell-Snapshot für diese Notiz behalten.",
		aiCitationEdited:
			"Die gespeicherte Notiz hat sich nach dieser Analyse geändert.",
		aiCitationMissingAnchor:
			"Diese Analyse wurde gespeichert, bevor genaue Stellen erfasst wurden.",
		aiCitationAmbiguous:
			"Die genaue Stelle konnte nicht eindeutig bestimmt werden.",
		aiCitationOpenSource: "Original-Steam-Beitrag öffnen",
		aiCitationArchived: "Archivierte Evidenz aus der gespeicherten Analyse",
		aiHighlightedPassage: "Hervorgehobene zitierte Stelle",
		aiCitationLoading: "Zitierte Stelle wird geöffnet…",
		followingSearchPlaceholder:
			"Titel, AppID, Publisher oder Entwickler suchen",
		followingShowing: "{{shown}} von {{total}} werden angezeigt",

		favorites: "Favoriten",
		favoritesOnly: "Nur Favoriten",
		favoritesEmpty:
			"Noch keine Favoriten. Markiere ein Spiel mit dem Stern, um es hier anzuheften.",
		favoriteFilterOn: "{{game}} zu den ausgewählten Favoriten hinzufügen",
		favoriteFilterOff: "{{game}} aus den ausgewählten Favoriten entfernen",
		favoriteFilterActive:
			"Die ausgewählten Favoriten ({{count}}) werden angezeigt. Erneut klicken entfernt einen, oder Filter löschen zeigt alle Spiele.",
		favoriteFilterHint:
			"Klicke mehrere Favoriten an, um sie gemeinsam auszuwählen. Die Auswahl bleibt bis zum Löschen erhalten.",
		favoriteFilterNoMatch:
			"Die ausgewählten Favoriten sind durch die aktuelle Suche oder Filter ausgeblendet.",
		favoritesMultiTipTitle: "Mehrere Favoriten auswählen",
		favoritesMultiTipBody:
			"Klicke auf einen Favoriten-Chip, um ihn zur Ansicht hinzuzufügen, und erneut, um ihn zu entfernen. Mehrere können gleichzeitig ausgewählt bleiben; die Auswahl bleibt beim Navigieren und nach einem Neustart erhalten, bis du die Filter löschst oder „Alle Spiele anzeigen“ wählst.",
		favoritesNoMatch:
			"Keine Favoriten passen zur aktuellen Suche oder den Filtern.",
		favoritesShowAll: "Alle Spiele anzeigen",
		favoriteAdd: "{{game}} zu Favoriten hinzufügen",
		favoriteRemove: "{{game}} aus Favoriten entfernen",
		followingSearchEmpty: "Kein gefolgtes Spiel passt zu dieser Suche.",
		loadMore: "Mehr laden",
		localCombinedCount:
			"{{installed}} installiert · {{account}} weitere in der Steam-Bibliothek — {{shown}} von {{total}} angezeigt",
		localSearchCombinedPlaceholder:
			"Installierte oder Steam-Bibliothek-Spiele durchsuchen – Titel, Publisher oder Entwickler",
		localOwnedSearchHint:
			"Nicht installierte Spiele aus deiner Steam-Bibliothek erscheinen ebenfalls in der Suche. Beim Folgen werden die Steam-Shop-Metadaten verwendet (online).",
		noteImageAlt: "Patch-Notiz-Bild von {{game}}",
		settingsTitle: "Spiele",
		settingsHint:
			"Eine mitgelieferte Systemfunktion — folge Steam-Spielen und lies ihre offiziellen Notizen offline. Kein Schlüssel, kein Entwicklermodus.",
		settingsEnable: "Spiele anzeigen",
		settingsEnableHint:
			"Fügt Spiele zur Seitenleiste hinzu und hält Notizen aktuell. Ausschalten blendet die Seite aus und stoppt Anfragen, behält aber gespeicherte Daten bis zum Löschen.",
		settingsAutoRefresh: "Im Hintergrund aktualisieren",
		settingsAutoRefreshHint:
			"Prüft gefolgte Spiele alle 30 Sekunden im Hintergrund; jedes Spiel wird höchstens alle 30 Minuten aktualisiert, und Steam-Details werden zwischengespeichert, damit Filter und Sortierung funktionieren. Aus = nur die Aktualisieren-Schaltfläche lädt Daten.",
		settingsTitleSearch: "Spiele nach Titel finden (Wikidata)",
		settingsTitleSearchHint:
			"Ordnet einen Titel über Wikidata der Steam-AppID zu (kein Schlüssel). Aus = nur per AppID hinzufügen.",
		settingsDisabledNote:
			"Spiele ist aus. Seite und Seitenleisteneintrag sind ausgeblendet und es gehen keine Anfragen raus. Gespeicherte Notizen bleiben bis zum Löschen.",
		settingsCache: "Gespeicherte Inhalte",
		settingsCacheStats:
			"{{games}} Spiele · {{notes}} Notizen · {{files}} Bilder ({{size}})",
		settingsRetention:
			"Notizen bleiben {{days}} Tage; bis zu {{max}} Bilder werden gespeichert, die ältesten zuerst entfernt.",
		settingsClearCache: "Cache leeren",
		clearing: "Wird geleert…",
		settingsClearTitle: "Spiele-Cache leeren?",
		settingsClearMessage:
			"Gespeicherte Notizen und Bilder werden von diesem Gerät entfernt. Gefolgte Spiele bleiben und ihre Notizen werden bei der nächsten Aktualisierung erneut geladen.",
		navGamingExpand: "Gaming-Menü öffnen",
		navGamingCollapse: "Gaming-Menü schließen",
		tabGaming: "Gaming",
		titleGaming: "Gaming-Verlauf",
		fromGaming: "aus Gaming",
		tipDismiss: "Nicht mehr anzeigen",
		detailsTitle: "Details",
		detailsHint: "Öffentliche Steam-Store-Informationen zu diesem Spiel.",
		detailsShow: "Details anzeigen",
		detailsHide: "Details ausblenden",
		detailsLoading: "Steam-Details werden geladen…",
		detailsError:
			"Steam-Details sind gerade nicht verfügbar. Versuche es gleich noch einmal.",
		detailsTipTitle: "Woher das kommt",
		detailsTipBody:
			"Details werden nur beim Öffnen dieses Bereichs von der öffentlichen Steam-Store-Seite geladen. Kein Konto, kein Schlüssel nötig.",
		detailsType: "Typ",
		detailsReleased: "Erscheinungsdatum",
		detailsComingSoon: "Demnächst",
		detailsDevelopers: "Entwickler",
		detailsPublishers: "Publisher",
		detailsGenres: "Genres",
		detailsCategories: "Funktionen",
		detailsPlatforms: "Plattformen",
		detailsPrice: "Preis",
		detailsFree: "Kostenlos",
		detailsLanguages: "Sprachen",
		detailsMetacritic: "Metacritic",
		detailsRecommendations: "Steam-Bewertungen",
		detailsWebsite: "Offizielle Website",
		detailsScreenshots: "Screenshots",
		detailsScreenshotAlt: "Screenshot aus {{game}}",

		detailsScreenshotOpen: "Screenshot von {{game}} ansehen",
		detailsAbout: "Über dieses Spiel",
		detailsAboutVideo: "Video",
		detailsFetched: "Abgerufen {{when}}",
		detailsSource: "Quelle: Steam Store (Valve)",
		detailsFacts: "Shop-Daten",
		detailsPriceRegionTitle: "Preise nach Region",
		detailsPriceRegionHint:
			"Öffentlicher Steam-Shop-Preis je Region. Preise und Verfügbarkeit ändern sich.",
		detailsPriceAddRegion: "Weitere Region hinzufügen…",
		detailsPriceSearchRegion: "Regionen suchen…",
		detailsPriceNoRegion: "Keine passende Region",
		detailsPriceUnavailable: "In dieser Region nicht erhältlich",
		detailsPriceFailed: "Preis nicht verfügbar",
		detailsPriceLocal: "Deine Region",
		detailsReviews: "Bewertungen & Rezensionen",
		detailsAchievements: "Erfolge",
		detailsController: "Controller-Unterstützung",
		detailsControllerFull: "Vollständig",
		detailsControllerPartial: "Teilweise",
		detailsAgeRating: "Altersfreigabe",
		detailsDlcCount: "{{count}} DLC",
		detailsRequirements: "Systemanforderungen",
		detailsVideos: "Videos",
		detailsPlayVideo: "Video abspielen",
		videoPlay: "Abspielen",
		videoPause: "Pause",
		videoMute: "Stummschalten",
		videoUnmute: "Ton einschalten",
		videoVolume: "Lautstärke",
		videoSeek: "Spulen",
		videoFullscreen: "Vollbild",
		videoExitFullscreen: "Vollbild beenden",
		detailsHelpAbout: "Über {{field}}",
		detailsFactsHelp:
			"Steams offizielle Metadaten zu diesem Spiel: Typ, Erscheinungsdatum, Studios, Genres, Features, Plattformen, Controller-Unterstützung, Erfolge und Altersfreigabe.",
		detailsTypeHelp:
			"Was Steam auf dieser Shop-Seite verkauft — ein Spiel, DLC, eine Demo oder Ähnliches.",
		detailsReleasedHelp:
			"Steams Erscheinungsdatum für diese Seite und ob es noch erscheint.",
		detailsDevelopersHelp: "Die Studios, die das Spiel entwickelt haben.",
		detailsPublishersHelp: "Die Unternehmen, die das Spiel veröffentlichen.",
		detailsGenresHelp:
			"Steams Genre-Tags — für Stöbern, Filtern und Empfehlungen.",
		detailsCategoriesHelp:
			"Steams Feature-Tags, etwa Einzelspieler, Koop, Erfolge oder Cloud-Speicher.",
		detailsPlatformsHelp:
			"Die Betriebssysteme, auf denen diese Version laut Steam läuft.",
		detailsControllerHelp:
			"Ob Steam volle oder teilweise Controller-Unterstützung meldet.",
		detailsAchievementsHelp: "Die Anzahl der Steam-Erfolge des Spiels.",
		detailsAgeRatingHelp:
			"Steams erforderliches Alter für diese Seite. Die Stellen unten vergeben nationale Altersfreigaben.",
		detailsDlcCountHelp:
			"Zusätzliche herunterladbare Inhalte, die Steam für dieses Spiel listet — kostenlos oder kostenpflichtig.",
		detailsReviewsHelp:
			"Kritikerwertungen, Spielerempfehlungen und offizielle Altersfreigaben. Sie messen Verschiedenes und werden deshalb getrennt gezeigt.",
		detailsMetacriticHelp: "Metacritics aggregierte Kritikerwertung von 100.",
		detailsRecommendationsHelp:
			"Wie viele Steam-Nutzer das Spiel empfohlen haben — eine Anzahl, kein Prozentsatz.",
		detailsRatingsLabel: "Altersfreigaben",
		detailsRatingsHelp:
			"Offizielle Altersfreigaben nationaler Stellen. USK ist Deutschland, DEJUS ist Brasilien und Steam Germany ist Steams eigene deutsche Freigabe.",
		detailsContentNotes: "Inhaltshinweise",
		detailsContentNotesHelp:
			"Inhaltshinweise zu den Altersfreigaben, etwa Gewalt oder starke Sprache.",
		detailsLanguagesHelp:
			"Sprachen, die Steam für Oberfläche und Untertitel listet; ein Lautsprecher-Symbol markiert vollständige Sprachausgabe.",
		detailsRequirementsHelp:
			"Die minimale und empfohlene Hardware, die Steam je Plattform listet.",
		detailsScreenshotsHelp:
			"Offizielle Screenshots von Steams Shop-Seite. Klicke auf einen, um ihn anzusehen und herunterzuladen.",
		detailsVideosHelp:
			"Offizielle Trailer von Steam. Sie laufen in Vorynths Player, mit Vollbild.",
		detailsEditionsHelp:
			"Die Kaufoptionen, die Steam listet — das Basisspiel und alle Editionen im Shop.",
		detailsAboutHelp:
			"Die Beschreibung des Spiels durch den Publisher, wie sie auf Steam erscheint.",
		detailsSupportHelp:
			"Wo es Hilfe zum Spiel gibt, dazu Steams rechtliche Hinweise, DRM- und Kontohinweise.",
		detailsPriceRegionsHelp:
			"Steams öffentlicher Preis in jeder Region. Preise gelten je Region und können vom Preis an deiner Kasse abweichen.",
		detailsEditions: "Kaufoptionen",
		detailsSupport: "Support",
		detailsNotices: "Hinweise",
		detailsLegalNotice: "Rechtlicher Hinweis",
		detailsDrmNotice: "DRM-Hinweis",
		detailsAccountNotice: "Kontohinweis",
		detailsFullAudio: "Vollständige Audiospur",
		detailsVideoStreamOnly:
			"Steam liefert diesen Trailer als adaptiven Stream; öffne die Shop-Seite, um ihn zu speichern.",
		detailsVideoUnavailable:
			"Dieser Trailer konnte hier nicht abgespielt werden.",
		settingsPriceRegion: "Preisregion",
		settingsPriceRegionHint:
			"Wird in den Spieldetails verwendet, um den öffentlichen Steam-Preis für deine Region anzuzeigen und zu markieren. Steam-Preise variieren je nach Land.",
		settingsPriceRegionSearch: "Regionen suchen…",
		detailsPriceTooltip:
			"US ist der Steam-Basispreis. Die Tabelle markiert deine Region ({{region}}); ändere sie unter Einstellungen → Gaming.",
		detailsPriceTooltipLabel: "Über Preis und Region",
		platformWindows: "Windows",
		platformMac: "macOS",
		platformLinux: "Linux",
		aiJobTipTitle: "Analysen laufen im Hintergrund",
		aiJobTipBody:
			"Briefing, Zusammenfassung und Vergleich starten einen Gaming-Job, damit du weiterlesen kannst. Das Ergebnis wird mit seinen Quellen im Gaming-Verlauf gespeichert.",
		aiScope: "Umfasst: {{scope}}",

		aiCoversLabel: "Umfasst",
		aiScopeNewest: "Neueste Notiz",
		aiWillAnalyze: "Analysiert: {{title}} · {{date}}",
		aiBriefScoped: "Briefing ({{scope}})",
		aiSummaryScoped: "Zusammenfassung ({{scope}})",
		aiScopeEmpty:
			"Noch keine gespeicherten Notizen dieses Typs. Wähle einen anderen Filter oder aktualisiere.",
		aiInvalid:
			"Die AI-Antwort war unvollständig. Versuche es erneut — der zweite Versuch klappt meistens.",
		sortLabel: "Spiele sortieren",
		sortTitleAsc: "Name A → Z",
		sortTitleDesc: "Name Z → A",
		sortReleaseNew: "Neueste Veröffentlichung",
		sortReleaseOld: "Älteste Veröffentlichung",
		sortFollowedNew: "Zuletzt gefolgt",
		sortNotesDesc: "Meiste Notizen",
		sortPublisherAsc: "Publisher A → Z",

		sortInstalledFirst: "Installierte zuerst",
		sortMostPlayed: "Meistgespielt",
		sortGenreLabel: "Nach Genre filtern",
		sortGenreAll: "Alle Genres",

		filtersTitle: "Filter",
		filtersActive: "{{count}} aktiv",
		filtersClear: "Filter zurücksetzen",
		filtersMissingMeta:
			"Für {{count}} Spiele fehlen noch gespeicherte Details; sie sind bei aktiven Metadatenfiltern ausgeblendet.",
		filtersSearch: "Werte suchen",

		filtersFree: "Kostenlos",
		filtersPaid: "Kostenpflichtig",
		filtersRelease2y: "In den letzten 2 Jahren erschienen",
		filtersRelease5y: "In den letzten 5 Jahren erschienen",
		filtersRelease10y: "In den letzten 10 Jahren erschienen",
		sortTipTitle: "Spiele sortieren und filtern",
		sortTipBody:
			"Ordne nach Name, Erscheinungsdatum oder Notizanzahl und grenze nach Genre ein, wenn Steam es kennt.",
		libraryFirstThreeTitle: "Nur die ersten drei werden angezeigt",
		libraryFirstThreeBody:
			"Deine Bibliothek hat hier {{total}} Spiele. Wähle die sichtbaren aus oder nutze Alle anzeigen für die vollständige Liste.",
		localImportAll: "Alle importieren ({{count}})",
		localImportAllTitle: "Alle installierten Spiele importieren?",
		localImportAllMessage:
			"{{count}} noch nicht gefolgte Spiele werden zu Gaming hinzugefügt. Installierte Spiele nutzen lokale Daten; Spiele aus deiner Steam-Kontobibliothek werden über den Steam Store (online) gefolgt.",
		localImportFollowed: "{{count}} aus deiner Steam-Bibliothek gefolgt.",
		localImportAllConfirm: "{{count}} Spiele importieren",
		steamLibraryTipTitle: "Um deine ganze Bibliothek zu laden",
		steamLibraryTipBody:
			"Vorynth kann alle Spiele deines Steam-Kontos auflisten, nicht nur installierte — dafür braucht es aber einen kostenlosen persönlichen Steam-Web-API-Schlüssel von Valve.",
		ownedExplain:
			"Lädt deine vollständige Steam-Kontobibliothek, damit du auch nicht installierte Spiele findest und folgst.",
		ownedValveBold:
			"Valve verlangt für diese Abfrage einen kostenlosen persönlichen Steam-Web-API-Schlüssel.",
		settingsDataTitle: "Gaming-Daten",
		settingsDataHint:
			"Allen Spielen entfolgen oder eine Art von Gaming-Daten einzeln löschen. Löschen ist dauerhaft.",
		settingsUnfollowAll: "Allen Spielen entfolgen",
		settingsUnfollowAllTitle: "Allen Spielen entfolgen?",
		settingsUnfollowAllMessage:
			"Alle gefolgten Spiele sowie ihre Notizen und Bilder werden von diesem Gerät entfernt. Gespeicherte Bilder und der Gaming-Verlauf bleiben, bis du sie löschst.",
		settingsDeleteHistory: "Analyseverlauf löschen",
		settingsDeleteImages: "Gespeicherte Bilder löschen",
		settingsDeleteOwned: "Geladene Steam-Bibliothek löschen",
		settingsDeleteAll: "Alle Gaming-Daten löschen",
		settingsDeleteTitle: "Diese Gaming-Daten löschen?",
		settingsDeleteConfirm: "Löschen",
		settingsDeleteMessage_history:
			"Gespeicherte Briefing-, Zusammenfassungs- und Vergleichsanalysen werden von diesem Gerät entfernt.",
		settingsDeleteMessage_images:
			"Alle gespeicherten Patch-Notiz-Bilder werden von diesem Gerät entfernt.",
		settingsDeleteMessage_owned:
			"Die gespeicherte Spieleliste deines Steam-Kontos wird entfernt. Gefolgte Spiele bleiben.",
		settingsDeleteAllTitle: "Alle Gaming-Daten löschen?",
		settingsDeleteAllMessage:
			"Jedes gefolgte Spiel, jede Notiz, jedes Bild, jede Analyse und die Steam-Bibliotheksliste werden von diesem Gerät entfernt. Das lässt sich nicht rückgängig machen.",
		settingsDeleteDone:
			"Gelöscht. Die Gaming-Daten sind von diesem Gerät entfernt.",
		settingsDeleteFailed:
			"Die Gaming-Daten konnten nicht gelöscht werden. Versuche es erneut.",
		settingsResetTips: "Gaming-Tipps wieder anzeigen",
	},
};
