# DropLink

## Desktopversie 0.4.0 (preview)

Download de [installatiebestanden](https://github.com/alexevermeulen/DropLink/releases/tag/v0.4.0). Kies voor Windows de x64 EXE en voor macOS de arm64 DMG (M-serie) of x64 DMG (Intel). Open op Mac de DMG en sleep DropLink naar Programma’s. De desktopversie bevat Node.js en sluit af wanneer je het venster sluit. De pakketten hebben geen uitgeverscertificaat of Apple-notarisatie. Windows of macOS kan de app daarom blokkeren.

## Achtergrondmodus en ontvangst
Start de geïnstalleerde versie één keer. DropLink meldt zich aan als inlogonderdeel en start bij een volgende aanmelding met verborgen venster. Controleer dit onder **Instellingen en vertrouwde apparaten** en geef zo nodig toestemming in de systeeminstellingen. Er draait geen service vóór het inloggen. Sta meldingen toe om ontvangaankondigingen te zien. Klik op een melding of open DropLink via het ronde pictogram binnen 60 seconden.

- Kies een aparte ontvangstmap met voldoende vrije ruimte. Standaard is dit Downloads/DropLink. Kies geen map die automatisch scripts of programma’s uitvoert.
- Vergelijk bij ontvangst de code van de afzender met de code op diens scherm. Vink alleen bij overeenkomst de optie voor onthouden aan en accepteer het bestand. Beide apparaten hebben hiervoor versie 0.4.0 nodig.
- Automatisch accepteren staat per apparaat uit. Schakel dit alleen in voor apparaten die je beheert. Bestanden waarvan de naam met een punt begint vereisen altijd toestemming. Kies Vergeet om de koppeling te verwijderen.
- De lokale identiteit en voorkeuren staan onder ~/.droplink in je gebruikersmap. Behandel deze map als privé en kopieer hem niet naar een tweede apparaat. De TLS-verbinding gebruikt de certificaatvingerafdruk van de afzender voor herkenning, onafhankelijk van de computernaam.

## Delen vanuit de desktop
Start de app na installatie een keer. Sluit het venster om op de achtergrond bereikbaar te blijven. Kies DropLink afsluiten via het ronde icoon in de menubalk of het systeemvak om te stoppen.

- Finder: selecteer bestanden en kies Deel → DropLink. Activeer de deeluitbreiding zo nodig in Systeeminstellingen. De beschikbaarheid is afhankelijk van macOS en ondertekening. Alternatief: rechtsklik → Snelle taken of Voorzieningen → Verstuur met DropLink. Deze Automator-taak wordt bij de eerste start in ~/Library/Services geplaatst. Verwijder bij deïnstallatie ook Verstuur met DropLink.workflow.
- Verkenner: rechtsklik → Verstuur met DropLink (in Windows 11 eventueel via Meer opties weergeven).
- Kies in DropLink de ontvanger, controleer de apparaatcode en klik op Verstuur. Mappen uit het contextmenu worden tijdelijk als ZIP verpakt, inclusief verborgen bestanden. Controleer de inhoud en zorg voor voldoende vrije ruimte. De ontvanger pakt de ZIP zelf uit.
- Voor slepen in het venster gebruik je losse bestanden. Automatische detectie en inkomende verzoeken werken zolang DropLink draait.

## Uitvoeren vanuit de broncode

Een eerste proefversie voor bestandsdeling tussen macOS en Windows op hetzelfde lokale IPv4-netwerk. Geen account, centrale server of npm-pakketten nodig. De bediening draait in je browser, de overdracht in Node.js.

## Starten

1. Installeer [Node.js 24](https://nodejs.org/) op beide computers. Gebruik op Windows PowerShell 5.1 met .NET Framework 4.8. Op macOS wordt openssl gebruikt.
2. Open **Start.cmd** op Windows of **Start.command** op macOS. Vanuit de projectmap werkt ook `npm start`.
3. Laat de terminal open. Sta netwerktoegang uitsluitend op je vertrouwde privénetwerk toe.
4. Kies de ontvanger. Vergelijk de 12 tekens naast de apparaatnaam met het scherm van de ontvanger. Stop bij verschil.
5. Sleep één of meer bestanden naar het venster en klik op **Verstuur**. De ontvanger heeft per bestand 60 seconden om te accepteren of weigeren.
6. Kijk in **Downloads/DropLink** onder je gebruikersmap. Bij een dubbele naam krijgt het nieuwe bestand een willekeurig voorvoegsel.

Stop met Ctrl+C in de terminal. Alleen het tabblad sluiten stopt de service niet.

## Grenzen van de proefversie

- Gebruik deze versie op een vertrouwd netwerk. De apparaatnaam en het aanbod via UDP zijn niet geauthenticeerd. De verzender controleert de TLS-certificaatvingerafdruk uit het aanbod. De ontvanger ziet een opgegeven naam en IP-adres. Accepteer alleen verwachte bestanden.
- De code blijft gelijk zolang de lokale identiteit behouden blijft. Deel de lokale browserlink niet. Die bevat de sleutel voor de bediening.
- Detectie gebruikt UDP-broadcast op poort 45732. De TLS-verbinding gebruikt een dynamische TCP-poort. Gastwifi, VPN, meerdere netwerkkaarten of clientisolatie kunnen detectie verhinderen.
- De voortgang toont de upload naar het lokale proces. Wacht op de ontvangstbevestiging. Onderbroken bestanden moeten opnieuw worden verzonden.
- In de browser alleen losse bestanden. De doelmap moet hardlinks ondersteunen, zoals op APFS en NTFS. Geen AirDrop-compatibiliteit.

## Ontwikkeling

Gebruik Node.js 24. Met `npm test` draai je de TLS-test in geheugen en een integratietest met twee processen via localhost. Met `node --test memory.test.js` draai je alleen de eerste test. GitHub Actions voert beide uit op macOS en Windows. Automatische detectie moet apart op twee fysieke apparaten worden gecontroleerd.
