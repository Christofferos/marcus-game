// Every spoken line in "En dag i Marcus liv", in story order.
//
// A recorded take is found by speaker name + exact text (getLineKey in ./engine/audio/audio.js), so editing a line here
// means recording it again. `scripts/build-manuscript.mjs` (in this folder) turns this file into the recording manuscript,
// grouped per voice. A `note` is direction for whoever records the line; the game ignores it.
//
// This module is plain data with no imports, so Node can read it to build the manuscript.

export const MARCUS = "Marcus";
export const KRISS = "Kriss";
export const MAMMA = "Mamma";
export const PAPPA = "Pappa";
export const MIKAEL = "Mikael";
export const ERIK = "Erik";
export const ELIN = "Elin";
export const OMAR = "Omar";
export const SAGA = "Saga";
export const HUGO = "Hugo";
export const ANNOUNCER = "Speakerrösten";
export const SUBWAY_VOICE = "Tunnelbanan";
export const KNITTER = "Stickande dam";
export const TOURIST = "Turisten";
export const BUSKER = "Dragspelaren";
export const TEEN = "Tonåringen";
export const CYCLIST = "Cyklisten";
export const INSPECTOR = "Kontrollanten";
export const COMMUTER = "Pendlaren";
export const SLEEPER = "Sovande man";
export const GYM_GUY = "Gymkillen";
export const PENSIONER = "Pensionären";
export const TOWEL_MAN = "Mannen i handduk";

// Fallback voices for lines without a recording: g is gender for the synthetic voice, p pitch, r rate.
export const VOICE_PROFILES = {
	[MARCUS]: { p: 0.9, r: 1.05, g: "m" },
	[KRISS]: { p: 1.0, r: 1.12, g: "m" },
	[MAMMA]: { p: 1.2, r: 1.02, g: "f" },
	[PAPPA]: { p: 0.65, r: 0.92, g: "m" },
	[MIKAEL]: { p: 0.8, r: 1.0, g: "m" },
	[ERIK]: { p: 0.95, r: 1.1, g: "m" },
	[ELIN]: { p: 1.35, r: 1.1, g: "f" },
	[OMAR]: { p: 1.0, r: 1.12, g: "m" },
	[SAGA]: { p: 1.4, r: 1.05, g: "f" },
	[HUGO]: { p: 0.95, r: 1.0, g: "m" },
	[ANNOUNCER]: { p: 0.6, r: 0.85, g: "m", robot: true },
	[SUBWAY_VOICE]: { p: 1.0, r: 0.86, g: "f", robot: true },
	[KNITTER]: { p: 1.3, r: 0.9, g: "f" },
	[TOURIST]: { p: 1.0, r: 1.0, g: "m" },
	[BUSKER]: { p: 0.75, r: 0.95, g: "m" },
	[TEEN]: { p: 1.1, r: 1.2, g: "m" },
	[CYCLIST]: { p: 0.85, r: 1.0, g: "m" },
	[INSPECTOR]: { p: 1.15, r: 1.0, g: "f" },
	[COMMUTER]: { p: 1.2, r: 1.1, g: "f" },
	[SLEEPER]: { p: 0.6, r: 0.8, g: "m" },
	[GYM_GUY]: { p: 0.8, r: 1.05, g: "m" },
	[PENSIONER]: { p: 0.6, r: 0.85, g: "m" },
	[TOWEL_MAN]: { p: 0.75, r: 1.0, g: "m" },
	_: { p: 1, r: 1.02, g: "m" },
};

const line = (who, text, note) => ({ who, text, note });

export const CHAPTERS = [
	{
		id: "night",
		title: "Kapitel 1 – Bara en match till (00:41, Marcus rum)",
		lines: {
			intro1: line(KRISS, "Marcus, du är kvar va? En match till.", "i headsetet, peppad"),
			intro2: line(MARCUS, "En. Sen sover jag. Jag har lektion kvart över åtta."),
			intro3: line(KRISS, "Det har du sagt fyra matcher i rad."),
			intro4: line(MARCUS, "Den här gången menar jag det."),

			mobaGo: line(KRISS, "Gå mitt. Jag täcker dig. Typ."),
			mobaHint: line(KRISS, "Klicka dit du vill gå. Du slår automatiskt."),
			mobaNexusOpen: line(ANNOUNCER, "Fiendens nexus är sårbar."),
			mobaNexusKriss: line(KRISS, "Nexus är öppen! Slå på den!"),
			mobaNexusMarcus: line(MARCUS, "Det här är bara vinklar och avstånd. Ren matte."),
			mobaVictory: line(ANNOUNCER, "Seger."),

			after1: line(KRISS, "GG! Vi bar hela laget.", "jublar"),
			after2: line(MARCUS, "Vi var hela laget. Vi var två mot fem."),
			after3: line(KRISS, "De spelade bra för att ha ett sånt övertag."),
			after4: line(MARCUS, "Såg du när jag stod exakt på rätt avstånd? Pythagoras, baby."),
			after5: line(KRISS, "Du dog flera gånger, Pythagoras."),
			after6: line(MARCUS, "Strategiska dödsfall."),
			after7: line(KRISS, "En till?"),
			after8: line(MARCUS, "Nej. Nu sover jag. Vad är klockan ens?"),

			gasp: line(MARCUS, "Klockan är ETT?!", "flämtar, händerna på huvudet"),
			panic: line(MARCUS, "Jag har lektion om sju timmar. Och jag har inte planerat någonting."),
			sleepFast: line(KRISS, "Sov snabbt då."),

			alarm: line(MARCUS, "Fem minuter till...", "halvsovande, mumlar"),
			noBreakfast: line(MARCUS, "Frukost? Hinner inte. Kaffe på jobbet."),
		},
	},
	{
		id: "school",
		title: "Kapitel 2 – Lektionen (08:15, klassrummet)",
		lines: {
			hello: line(MARCUS, "God morgon allihopa. Idag: derivator.", "trött men proffsig"),
			question: line(ELIN, "Vad är derivatan av x upphöjt till två?", "räcker upp handen"),
			nextExam: line(MARCUS, "Bra fråga. Den kommer på nästa prov."),
			dontKnow: line(OMAR, "Så du vet inte?"),
			secret: line(MARCUS, "Jag vet. Men det är hemligt."),
			guess: line(SAGA, "Är det två x?"),
			confirm: line(MARCUS, "Det kan jag varken bekräfta eller dementera."),
			hugo: line(HUGO, "Han vet inte."),
			classOver: line(MARCUS, "Okej, lektionen är slut! Lämna läxan på min kateder!", "över ringklockan"),
			can1: line(ELIN, "Här är läxan. Och en burk."),
			can2: line(HUGO, "Pant är också en sorts läxa."),
			notHomework: line(MARCUS, "Det där är inte en läxa. Det är en energidryck."),

			checkIntro: line(MARCUS, "Nu ska vi se vem som faktiskt gjorde läxan själv."),
			checkGood: line(MARCUS, "Ingen lurar en mattelärare.", "nöjd"),
			checkBad: line(MARCUS, "Hmm. AI:n blir bättre. Jag blir tröttare."),

			pantIntro: line(MARCUS, "Åtta burkar och två flaskor. Det är ju pengar."),
			pantDone: line(MARCUS, "Tolv kronor. Fikat för klassen är räddat. Nästan."),
			toGym: line(MARCUS, "Nu gymmet. Mamma dödar mig om jag är sen."),
			route: line(
				MARCUS,
				"Från Thorildsplans gymnasium till Stadshagen. Gröna linjen till Fridhemsplan, sen blå. Lätt.",
			),
		},
	},
	{
		id: "subway",
		title: "Kapitel 3 – Blå linjen (16:05, tunnelbanan)",
		lines: {
			next: line(SUBWAY_VOICE, "Blå linjen mot Hjulsta. Nästa: Stadshagen.", "lugn utroparröst"),
			arriving: line(SUBWAY_VOICE, "Stadshagen. Dörrarna öppnas på vänster sida."),

			knitter: line(KNITTER, "Den här platsen är upptagen. Av min väska. Den har också åkkort."),
			tourist1: line(TOURIST, "Excuse me, is this the train to the ABBA museum?", "engelska, glad"),
			tourist2: line(MARCUS, "Nej. Men sjung Waterloo så kommer du fram till slut."),
			tourist3: line(TOURIST, "Thank you! Very helpful!"),
			busker1: line(BUSKER, "En slant till musiken, kompis?"),
			busker2: line(MARCUS, "Jag har tolv kronor i pant."),
			busker3: line(BUSKER, "Perfekt. Det räcker till halva refrängen."),
			teen1: line(TEEN, "Lyssna, det här är världens bästa låt."),
			teen2: line(MARCUS, "Det låter som ett modem."),
			teen3: line(TEEN, "Vad är ett modem?"),
			cyclist: line(CYCLIST, "Cykeln har också betalat."),
			inspector1: line(INSPECTOR, "Biljetten, tack."),
			inspector2: line(MARCUS, "Den sitter i mobilen. Mobilen har tre procent."),
			inspector3: line(INSPECTOR, "Visa snabbt, då."),
			sleeper: line(SLEEPER, "Mmh... är vi framme?", "yrvaken"),
			sleeperKing: line(SLEEPER, "Don't threaten my king!", "pratar i sömnen, engelska"),
			sleeperCheck: line(SLEEPER, "Check! You're under attack!", "pratar i sömnen, engelska"),
		},
		barks: {
			commuterBump: [
				line(COMMUTER, "Ur vägen, din fastfrusna snigel! Det är rusningstid!"),
				line(COMMUTER, "Fattar inte din encellshjärna att du inte kan mosa ihjäl min fot?"),
				line(COMMUTER, "Ja, ja, ja, din fettoelefant! Har du ögonen i rumpan, eller?"),
			],
			cyclistBump: [line(CYCLIST, "Akta däcket!"), line(CYCLIST, "Hon är nylagad.")],
			inspectorBump: [line(INSPECTOR, "Biljetten, tack."), line(INSPECTOR, "Ingen springer ifrån mig.")],
		},
	},
	{
		id: "gym",
		title: "Kapitel 4 – Coach Marcus (16:30, gymmet)",
		lines: {
			hi1: line(PAPPA, "Där är han! Vår personliga tränare.", "glad, hög röst"),
			hi2: line(MAMMA, "Har du ätit något idag, Marcus?"),
			hi3: line(MARCUS, "Jag har pantat. Det räknas som kardio."),
			hi4: line(KRISS, "Tre övningar. Du visar, vi härmar. Jag filmar."),
			hi5: line(MARCUS, "Okej, lyssna. Teknik är som matte: gör rätt i varje steg, så blir svaret rätt.", "lärarröst"),

			curlStart: line(MARCUS, "Pappa, bicepscurls. Armbågarna stilla, upp på två, ner på tre. Titta nu."),
			squatStart: line(MARCUS, "Mamma, knäböj. Rumpan bakåt, bröstet upp, knäna ut. Så här."),
			pressStart: line(MARCUS, "Kriss, axelpress. Spänn magen och pressa rakt upp. Kolla noga."),

			curlCopy: line(PAPPA, "Sådär? Jag har curlat sen -89."),
			curlFeedback: line(MARCUS, "Armbågarna, pappa. Du gungar som en båt."),
			squatCopy: line(MAMMA, "Rumpan bakåt... Marcus, det knakar.", "ansträngt"),
			squatFeedback: line(MARCUS, "Det är bara knäna som applåderar. Snyggt, mamma."),
			pressCopy: line(KRISS, "Lätt. ... Okej, inte lätt.", "först kaxig, sen pressad"),
			pressFeedback: line(MARCUS, "Fem kilo mer nästa gång. Det kommer på nästa prov."),

			faint1: line(MARCUS, "Jag behöver... en frukost.", "utmattad"),
			faint2: line(MAMMA, "Jag sa ju det. Vila lite och kör igen."),

			done1: line(PAPPA, "Bästa passet på år! Du borde ta betalt, Marcus."),
			done2: line(MAMMA, "Ta en dusch nu. Du luktar tunnelbana."),
			done3: line(KRISS, "Spelkväll hos mig ikväll. Clank Catacombs. Kom inte sent."),
		},
		barks: {
			pain: [
				line(MARCUS, "Aj! Ryggen!", "smärta"),
				line(MARCUS, "Det där var ingen rep. Det var en olycka."),
				line(MARCUS, "Min axel!"),
				line(MARCUS, "Jag ser mina förfäder.", "ansträngt"),
			],
			fail: [
				line(PAPPA, "Ska vi också göra så där?"),
				line(MAMMA, "Andas, Marcus!"),
				line(KRISS, "Det där lägger jag upp."),
			],
			good: [
				line(PAPPA, "Snyggt, coachen!"),
				line(MAMMA, "Där satt den!"),
				line(KRISS, "Okej, det där var faktiskt starkt."),
			],
			gymGuyBump: [line(GYM_GUY, "Bro, jag filmar ett set här."), line(GYM_GUY, "Akta pumpen, bro.")],
		},
	},
	{
		id: "locker",
		title: "Kapitel 5 – Omklädningsrummet (17:20)",
		lines: {
			where: line(MARCUS, "Vänta. Var är mina kläder?"),
			shirt: line(MARCUS, "Tröjan! Den luktar... okej."),
			pants1: line(PENSIONER, "Är det här dina byxor? Jag trodde det var en sittdyna."),
			pants2: line(MARCUS, "Ja, det är mina. Kan jag få dem?"),
			pants3: line(PENSIONER, "Varsågod. De är förvärmda."),
			shoes: line(MARCUS, "Skorna. Värdigheten är tillbaka."),
			gymGuy: line(GYM_GUY, "Kolla, bro. Jag har tränat ben en gång. 2019."),
			out: line(MARCUS, "Nu spelkväll."),
		},
		barks: {
			towelBump: [
				line(TOWEL_MAN, "Akta handduken!"),
				line(TOWEL_MAN, "Personligt utrymme, kompis."),
				line(TOWEL_MAN, "Vi har inte setts sen gymnasiet, va?"),
				line(TOWEL_MAN, "Bastun är åt andra hållet."),
			],
			pensionerBump: [line(PENSIONER, "Unga människor. Alltid så bråttom."), line(PENSIONER, "Jag sitter ju här.")],
		},
	},
	{
		id: "boardgame",
		title: "Kapitel 6 – Spelkväll (19:00, hos Kristopher)",
		lines: {
			hi1: line(KRISS, "Äntligen. Vi har väntat i en timme."),
			hi2: line(MIKAEL, "Vi har hunnit packa upp spelet tre gånger."),
			hi3: line(ERIK, "Clank Catacombs."),
			hi3b: line(ERIK, "Draken är redan hungrig."),
			hi4: line(MARCUS, "Hur svårt kan det vara? Det är sannolikhetslära. Jag är mattelärare."),
			hi5: line(MIKAEL, "Det säger du varje gång. Och varje gång äter draken dig."),

			luckMikael: line(MIKAEL, "DET ÄR BARA TUR!", "skriker, frustrerad"),
			luckKriss: line(KRISS, "Det heter skicklighet, Mikael.", "nöjd"),
			robotWin: line(ANNOUNCER, "Marcus vinner!", "robotröst över spelhögtalarna"),
			winMarcus: line(MARCUS, "Sannolikhetslära, mina herrar.", "överlägsen"),
			loseMarcus: line(ERIK, "Draken tackar för maten."),

			end1: line(KRISS, "En match till?"),
			end2: line(MIKAEL, "Klockan är mycket nu."),
			end3: line(MARCUS, "Vad är klockan?"),
			end4: line(MARCUS, "Ett. Igen.", "uppgivet"),
			end5: line(KRISS, "Du har väl prov imorgon? Vad är derivatan av x i kvadrat?"),
			end6: line(MARCUS, "Det kommer på nästa prov."),
		},
		barks: {
			deeper: [line(MARCUS, "Ett rum till. Oddsen är på min sida."), line(MARCUS, "Statistiskt sett är jag odödlig.")],
			noise: [
				line(ERIK, "Det där hördes ända till Uppsala."),
				line(MIKAEL, "Draken vaknar..."),
				line(KRISS, "Gå ut nu, Marcus. Gå ut!"),
			],
			dragon: [line(KRISS, "Draken tog dig!"), line(MIKAEL, "Aj. Det där var en hel hjärta.")],
			bank: [line(ERIK, "Fegt. Men smart."), line(KRISS, "Tråkigt, men okej.")],
		},
	},
];

// Flat lookup for the game: L.night.intro1, B.gym.pain, ...
export const L = Object.fromEntries(CHAPTERS.map((chapter) => [chapter.id, chapter.lines]));
export const B = Object.fromEntries(CHAPTERS.map((chapter) => [chapter.id, chapter.barks || {}]));
