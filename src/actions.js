// What a result can do right in the list. Anything that opens the house or can't be undone asks first.
// -> { type: "toggle" | "button", on?, label, call: [domain, service, data], ask?: "question" } or null: it opens.
import { norm } from "./match.js";

// A pattern of entity ids, * for anything. A walk, not a regular expression: no pattern can make it slow. And as it
// was written in the card's options: with a capital letter or a space at its end it still means the entity.
const fits = (p, s) => {
  let i = 0, j = 0, star = -1, from = 0;
  while (i < s.length) {
    if (j < p.length && p[j] === "*") { star = j++; from = i; } else if (j < p.length && p[j] === s[i]) { i++; j++; } else if (star < 0) return false; else { j = star + 1; i = ++from; }
  }
  while (p[j] === "*") j++;
  return j === p.length;
};
export const listed = (patterns, id) => typeof id === "string" && [].concat(patterns || []).some((p) => typeof p === "string" && fits(p.trim().toLowerCase(), id));

const TOGGLE = ["light", "switch", "input_boolean", "fan", "humidifier"];
const OPENS_HOUSE = ["garage", "gate", "door"];
// A name is read without accents, lower case, between spaces (norm): " haustur offnen ".
const said = (...words) => new RegExp(` (${words.join("|")}) `);
// A gate or a garage door, by name: what a switch called so opens, and a cover called so is, whatever kind it says.
const GATES = ["gates?", "garage ?doors?", "garagentor", "garagentur", "tor", "hoftor", "gartentor", "einfahrtstor", "zufahrtstor", "rolltor", "schiebetor", "sektionaltor", "(garagen)?torantrieb", "pforte", "gartenpforte", "portail", "portillon", "porte d[eu] garage",
  "(?!netwerk|laad|usb)\\w*poort", "garagedeur", "\\w*hek", "cancello", "cancelletto", "portone", "porta (del )?(garage|box)", "porton", "portao", "verja", "puerta (del |de )?garaje", "porta (da |de )?garagem",
  "garageport", "garasjeport", "garagedorr", "garasjedør", "garagedør", "(infarts)?grind(en)?", "havelage", "bram(a|y|e|ie)", "furtk[aieo]"];
// Not the gate itself: the light or the plug at it ("Gate light", "Licht am Tor", "Luce cancello").
const LAMP = "lights?|lamps?|lampe|lampen|licht|lichter|beleuchtung|leuchten?|lumieres?|eclairages?|luce|luci|luz|luces|lampada|lampara|lampa|lampka|lampor|lys|ljus|belysning|verlichting|swiat[lł][oa]|oswietlenie|spots?|leds?|floodlights?|lanterns?|laternen?", PLUG = "plugs?|sockets?|outlets?|steckdosen?|prises?|presa|enchufes?|tomadas?|stopcontact", LIT = `${LAMP}|${PLUG}`;
const HAS_LAMP = new RegExp(` (${LAMP}) `), HAS_LIT = new RegExp(` (${LIT}) `), AT_GATE = new RegExp(` (${GATES.join("|")}) (${LIT})(?= )| (${LIT}) ((am|an|vom|du|de la|del|della|de|da|do|van de|van het|van|bij|by the|at the|pa|ved|vid|przy) )?(${GATES.join("|")})(?= )`, "g");
// Switches, buttons, scripts and scenes whose name says they let someone in, shut the water off or turn the alarm
// off: a door opener is often only a relay. In English and, as far as a list can go, in the languages most homes
// use; anything else is what the card's `confirm` option is for.
const ALARM = "(alarm\\w*|allarme|larm(?!oire)\\w*)";
const LETS_IN = said("unlock", "unlocks", "unlatch", "unlatches", "open", "opens", "\\w*opener", "buzzer", "buzz", "intercom", "door (release|strike|relay)s?", "electric strikes?", "garage (relay|remote)", "disarm", "disarms", "armed",
  "(water|gas|main|emergency) shut ?off", "shut ?off valve", "(shut ?off|turn off|switch off|close|shut|cut( off)?) (the )?(water|gas)(?! (heat\\w*|boiler|pump|softener|filter|tank|cooler|fountain|feature|fireplace|fire|grill|stove|oven|hob|cooker|lamp|lights?|sensor|meter|plug|kettle|bottle) )", "(water|gas) off", "water main(?! sensor| pressure| temperature| leak| meter)", "main water(?! heater| pump| tank| boiler| softener| filter| meter| sensor| temperature| pressure| leak)", "(main|water|gas) valves?", ...GATES,
  // the alarm turned off, in any of them: "Alarm off", "Alarmanlage aus", "Désactiver l'alarme", "Larm av", "Wyłącz alarm"
  `${ALARM} (off|aus|uit|av|fra|disable\\w*|dea[ck]tiv\\w*|desactiv\\w*|desativ\\w*|disattiv\\w*|ausschalten|abschalten|abstellen|uitschakelen|uitzetten|afzetten|wy[lł]acz\\w*)`, `(turn off|switch off|disable|dea[ck]tiv\\w*|desactiv\\w*|desativ\\w*|disattiv\\w*|spegn\\w*|apag\\w*|quitar?|deslig\\w*|coup(er?|ez)|etein\\w*|arret\\w*|wy[lł]acz|dezaktyw\\w*|sluk|koble? fra|ausschalten|uitschakelen|stang av|sla av|sla fra|skru av|koppla fran|koppla ur|frakobl\\w*) ([^ ]+ ){0,2}l?${ALARM}`, `sla ${ALARM} fra`, "avlarm\\w*",
  "offne", "offnen", "offnet", "\\w*offner", "aufsperren", "entriegel\\w*", "entsperr\\w*", "unscharf", "entscharf\\w*", "(haus)?tursummer", "(haupt)?(wasser|gas)(haupt|absperr)?ventil", "hauptventil", "absperr\\w*", "(wasser|gas) (ab|aus|ausschalten|abstellen|abdrehen|abschalten|zu|zudrehen|schliessen)", "(wasser|gas)?haupthahn", "(haupt)?(wasser|gas)hahn", // German
  "ouvr\\w*", "ouverture", "deverrouill\\w*", "gache", "desarm\\w*", "vanne", "electrovanne", "arrivee deau", "(coup|ferm|arret)\\w* (leau|l eau|deau|d eau|eau|le gaz|du gaz|gaz)", "interphone", // French (and "desarmar")
  "openen", "opent", "ontgrendel\\w*", "ontwapen\\w*", "hoofdkraan", "waterkraan", "gaskraan", "\\w*afsluit\\w*", "(water|gas) (uit|dicht|dichtdraaien)", "deurzoemer", // Dutch
  "apri", "apre", "aprire", "apertura", "apri(porta|cancello)", "sblocca\\w*", "disinser\\w*", "valvola", "elettrovalvola", "elettroserratura", "(chiu|spegn|stacc)\\w* (lacqua|l acqua|acqua|il gas|gas)", "citofono", // Italian
  "abrir", "abre", "abrepuertas?", "desbloque\\w*", "destranc\\w*", "valvula", "electrovalvula", "llave de paso", "(cort(ar?|e)|cerrar|cierra|fechar?|apagar?|desligar?) ((de|el|del|la|o|a|da) )?(agua|gas)", "registro ((de|da|do) )?(agua|gas)", "portero", "porteiro", // Spanish, Portuguese
  "oppna", "oppne", "[^ ]*oppnare?", "[^ ]*apner", "[^ ]*abner", "apne", "abn", "abne", "avaa", "las (upp|op|opp)", "(vatten|vand|vann|gas|huvud|hoved)ventil", "huvudkran", "hovedkran", "stoppekran", "hovedhane", "stophane", "stang (av )?(vattnet|vatten|gasen)", "steng (av )?(vannet|vann|gassen)", "luk (for )?(vandet|vand|gassen)", "(vatten|vattnet|vann|vannet|vand|vandet|gasen|gassen) (av|fra)", "porttelefon", "dorrtelefon", "dørtelefon", // Nordic
  "otworz", "otwiera\\w*", "odblokuj\\w*", "rozbroj\\w*", "zawor", "elektrozawor", "elektrozamek", "domofon", "(zamknij|zakrec|wy[lł]acz) (wode|gaz)"); // Polish
// Not a switch that is only about a way in: a thermostat's "Open window detection", an alert, a schedule. Only a
// switch: a script or a scene is called after what it does ("Unlock the door and notify").
const ABOUT = said("detection", "detect", "detectie", "detektion", "erkennung", "rilevamento", "deteccion", "detecao", "wykrywanie", "deteksjon", "detektering", "registrering", "alerts?", "notifications?", "notify", "reminders?", "warnings?", "schedules?", "benachrichtigung\\w*", "warnung\\w*", "zeitplan", "melding(en)?", "notifica\\w*");
// Nor what only sounds like it: an open window or an open-plan room, the hot water, a coffee grinder ("grind" is a gate in Sweden).
const SOUNDS_LIKE = / ((open windows?|windows? open)(?!.* (doors?|garage|gates?) )|open (plan|concept|space)|(hot|warm) water(?! (valves?|shut ?off|main|supply) )|l?eau chaude|agua (caliente|quente)|l?acqua calda|grind (the )?(coffee|beans)|(coffee|kaffe\w*) grind)(?= )/g;
// A switch or a button called a door or the garage and nothing more ("Front door", "Haustür", "Garage"; "Porte
// d'entrée", where the thing comes first) is taken for a relay on it. Not what is only at the door ("Front door light").
const A_DOOR = / (door|doors|garage|tur|haustur|eingangstur|wohnungstur|hintertur|kellertur|nebentur|gartentur|deur|voordeur|achterdeur|dorr|ytterdorr|dør|ytterdør) $|^ (porte|porta|puerta|drzwi) /;
// Or called nothing but what it is: the alarm, the water, the gas, the gate ("Port" in Norway; a network port has a number).
const BARE = /^ (alarm\w*|allarme|larm\w*|security( system)?|gas|water|wasser|eau|agua|acqua|vatten|vand|vann|woda|port|porten|lage|lagen|slot) $/;
// A switch or a button that is a lock: off, or a press, may unlock it. Not the child lock of an appliance, nor a lock's own settings.
const LOCKS = said("lock", "locks", "maglocks?", "deadbolt", "deadbolts", "latch", "schloss", "turschloss", "riegel", "turriegel", "serrure", "verrou", "cerradura", "cerrojo", "serratura", "chiavistello", "fechadura", "trinco", "ferrolho", "\\w*deurslot", "slot \\w*deur", "\\w*deur slot", "(garage|schuur|kluis|tuin|berging|poort|hek|kelder|kast|fiets) ?slot", "slot (garage|schuur|kluis|tuin|berging|poort|hek|kelder|kast)", "(elektrisch|elektronisch|slim|smart) ?slot", "grendel", "\\w*zamek", "dorrlas", "dørlas", "dorlas", "las(?= $)", "lukko"), NOT_A_LOCK = / (child|kid|kids|keypad|button|buttons|panel|key|keys|screen|control|controls|display|touch|auto|scroll|rotation|orientation) ?lock(?= )| lock (screen|rotation|orientation|sound|beep|volume|led|light)(?= )/g;
// A cover that is a way into the house whatever its kind says: some garage doors come as shutters.
const WAY_IN = said("garage", ...GATES);
// What cannot be taken back, also inside a longer word ("Werksreset", "Systemneustart"; a "Preset" is no reset). A
// button that restarts, deletes or resets; of scripts only the ones that restart or delete: many a script is called
// "Reset ..." and harms nothing, and "Licht löschen" puts a light out.
const ENDS = "restart|reboot|factory|delete|shut ?down|unpair|neustart|neu starten|werkseinstellung|redemarr|supprim|reinici|elimin|borrar|riavvi|herstart|opnieuw opstarten|verwijder|omstart|starta om|genstart|start pa nytt|uruchom ponownie|usun", RESETS = "reset|loschen|zurucksetz|reinitialis|restablec|restaurar|redefinir|ripristin|fabrieksinstelling|aterstall|tilbakestill|nulstil|przywroc";
const NO_WAY_BACK = new RegExp(`${ENDS}|${RESETS}`), ENDS_IT = new RegExp(ENDS), NO_RESET = /preset\w*|morgenstart\w*/g; // ("genstart" is a restart in Danish)
const nameOf = (id, a) => ` ${norm(`${id.replace(/[._]+/g, " ")} ${a.friendly_name || ""}`)} `, ownName = (id, a) => ` ${norm(a.friendly_name || id.split(".")[1].replace(/_+/g, " "))} `;
// What a group switches and a scene sets: its members.
const parts = (a) => [].concat(a.entity_id || []).filter((e) => typeof e === "string");
// A scene says which things it sets, not to what: one with a lock, an alarm, a valve or a way into the house in it asks.
const reaches = (a, hass) => parts(a).some((e) => { const d = e.split(".")[0], c = hass?.states?.[e]?.attributes?.device_class; return d === "lock" || d === "valve" || d === "alarm_control_panel" || (d === "cover" && (!c || OPENS_HOUSE.includes(c))); });
const SWITCHED = [...TOGGLE, "cover", "valve"];

// The devices that are a lock or a way into the house: their switches and buttons ask too.
export const doorDevices = (hass) => { const out = new Set(), E = hass.entities || {}; for (const id in E) { const dev = E[id]?.device_id, d = id.split(".")[0]; if (dev && (d === "lock" || (d === "cover" && OPENS_HOUSE.includes(hass.states?.[id]?.attributes?.device_class)))) out.add(dev); } return out; };

/**
 * confirm: patterns of entity ids that ask first. hass: to see what a scene sets and a group switches. doors: ids of
 * the devices that are a lock or a way into the house; a switch or a button of such a device asks too, whatever it is
 * called. (deep: how far inside groups this is; a group in a group is followed three deep.)
 */
export function controlOf(state, { confirm, hass, doors, deep = 0 } = {}) {
  if (!state) return null;
  const id = state.entity_id, d = id.split(".")[0], s = state.state, a = state.attributes || {}, data = { entity_id: id }, name = nameOf(id, a);
  const off = s === "unavailable" || (s === "unknown" && !["scene", "button", "input_button", "script"].includes(d));
  const must = (c) => (c && listed(confirm, id) && !c.ask ? { ...c, ask: `${c.label}?` } : c);
  let c = null;
  if (TOGGLE.includes(d)) c = { type: "toggle", on: s === "on", label: s === "on" ? "Turn off" : "Turn on", call: [d, s === "on" ? "turn_off" : "turn_on", data] };
  else if (d === "scene") c = { type: "button", label: "Activate", call: ["scene", "turn_on", data] };
  else if (d === "script") c = s === "on" ? { type: "button", label: "Stop", call: ["script", "turn_off", data] } : { type: "button", label: "Run", call: ["script", "turn_on", data] };
  else if (d === "automation") c = { type: "button", label: "Run", ask: "Run now?", call: ["automation", "trigger", data] };
  else if (d === "button" || d === "input_button") c = { type: "button", label: "Press", call: [d, "press", data], ...(["restart", "update"].includes(a.device_class) || NO_WAY_BACK.test(name.replace(NO_RESET, " ")) ? { ask: "Press it?" } : {}) };
  else if (d === "lock") c = s === "unlocked" || s === "open" ? { type: "button", label: "Lock", call: ["lock", "lock", data] } : s === "locked" ? { type: "button", label: "Unlock", ask: "Unlock?", call: ["lock", "unlock", data] } : null;
  else if (d === "cover" || d === "valve") {
    const open = s === "open" || s === "opening", big = d === "valve" || !a.device_class || OPENS_HOUSE.includes(a.device_class) || WAY_IN.test(name) || A_DOOR.test(ownName(id, a)), label = open ? "Close" : "Open";
    c = { type: "button", label, call: [d, `${label.toLowerCase()}_${d}`, data], ...(big ? { ask: `${label}?` } : {}) };
  } else if (d === "media_player" && ["playing", "paused"].includes(s)) c = { type: "button", label: s === "playing" ? "Pause" : "Play", call: ["media_player", "media_play_pause", data] };
  else if (d === "vacuum") c = ["cleaning", "returning", "paused"].includes(s) ? (s === "cleaning" ? { type: "button", label: "Dock", call: ["vacuum", "return_to_base", data] } : null) : { type: "button", label: "Start", ask: "Start?", call: ["vacuum", "start", data] };
  if (c && !c.ask && ["switch", "input_boolean", "button", "input_button", "script", "scene"].includes(d)) {
    const toggle = d === "switch" || d === "input_boolean", thing = d !== "script" && d !== "scene", own = ownName(id, a), setting = toggle && ABOUT.test(own), lit = HAS_LIT.test(own); // a setting, a lamp or a plug at the door: not the way in itself (but the plug of a lock is the lock: without power many open)
    const lets = !setting && LETS_IN.test(name.replace(SOUNDS_LIKE, " ").replace(AT_GATE, " ")), lock = thing && !setting && !HAS_LAMP.test(own) && LOCKS.test(name.replace(NOT_A_LOCK, " "));
    const relay = thing && ((!lit && (A_DOOR.test(own) || BARE.test(own))) || !!doors?.has(hass?.entities?.[id]?.device_id));
    if (lets || lock || relay || (d === "script" && ENDS_IT.test(name.replace(NO_RESET, " "))) || (d === "scene" && reaches(a, hass))) c = { ...c, ask: `${c.label}?` };
  }
  // A group switches its members and a scene sets them: it asks when one of them would, alone.
  if (c && !c.ask && hass?.states && deep < 3 && parts(a).some((e) => e !== id && (listed(confirm, e) || (SWITCHED.includes(e.split(".")[0]) && !!controlOf(hass.states[e], { confirm, hass, doors, deep: deep + 1 })?.ask)))) c = { ...c, ask: `${c.label}?` };
  return c && off ? { ...c, off: true } : must(c);
}

export const canDim = (state) => { const m = (state?.entity_id.startsWith("light.") && state.state !== "unavailable" && state.attributes.supported_color_modes) || []; return m.length > 0 && !(m.length === 1 && m[0] === "onoff"); };
// A light that is on and can dim: its brightness in percent.
export const dimOf = (state) => {
  if (!state?.entity_id.startsWith("light.") || state.state !== "on") return null;
  const m = state.attributes.supported_color_modes || [];
  return m.length && !(m.length === 1 && m[0] === "onoff") && state.attributes.brightness != null ? Math.max(1, Math.round(state.attributes.brightness / 2.55)) : null;
};
