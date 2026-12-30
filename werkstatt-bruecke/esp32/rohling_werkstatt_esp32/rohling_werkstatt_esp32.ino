// Rohling Werkstatt-Brücke für den ESP32 (Testphase)
//
// Liest Drucker im Werkstatt-WLAN und meldet ihren Status an Rohling, im selben Format wie die
// Brücke für den Raspberry Pi (werkstatt-bruecke/bruecke.js). Rohling merkt keinen Unterschied.
//   - Bambu Lab P1S, P1P, X1, A1: über MQTT im Heimnetz (Port 8883, LAN-Zugangscode)
//   - Klipper-Drucker über Moonraker, z. B. Snapmaker U1 (Port 7125)
//   - Kamerabilder der Bambu P1S/P1P/A1 (Port 6000) an Rohling, braucht ein Board mit PSRAM
//     (z. B. ESP32-S3 N8R8, beim Übersetzen „PSRAM: OPI PSRAM“ wählen)
// Die Brücke liest nur. Sie startet, stoppt oder ändert keinen Druck.
//
// Einstellungen stehen NICHT im Code. Beim ersten Start öffnet der ESP32 ein eigenes WLAN
// „Rohling-Werkstatt-XXXX“ (Passwort rohling123). Darin am Handy WLAN, Rohling-Zugang und Drucker
// eintragen. Später erreichbar unter http://rohling-werkstatt.local oder der IP-Adresse.
// Zurücksetzen: im laufenden Betrieb die BOOT-Taste 10 Sekunden gedrückt halten.
//
// Bibliotheken (nur beim Selbst-Übersetzen in der Arduino IDE nötig): PubSubClient, ArduinoJson 7.

#include <WiFi.h>
#include <NetworkClientSecure.h>
#include <HTTPClient.h>
#include <WebServer.h>
#include <DNSServer.h>
#include <ESPmDNS.h>
#include <Preferences.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>
#include <Update.h>
#include <mbedtls/base64.h>

#define BRUECKE_VERSION "1.1.0"

// Öffentliche Adresse und öffentlicher Schlüssel von Rohling (stehen auch in der App, kein Geheimnis).
static const char *STANDARD_SB_URL = "https://hhtarwvodqiszfmlrtiu.supabase.co";
static const char *STANDARD_SB_KEY = "sb_publishable_v7kFAJdFTvh2n7SiSEcRUQ_FxslVP87";

static const char *AP_PASSWORT = "rohling123";
static const char *HOSTNAME = "rohling-werkstatt";
static const int MAX_G = 4;                   // so viele Drucker passen in den Speicher
static const uint32_t MELDEN_MS = 20000;      // alle 20 s an Rohling
static const uint32_t MOONRAKER_MS = 10000;   // alle 10 s Moonraker abfragen
static const uint32_t MQTT_RETRY_MS = 20000;  // Bambu neu verbinden (wächst bis 5 min, solange der Drucker aus ist)
static const uint32_t PUSHALL_MS = 600000;    // Bambu alle 10 min komplett abfragen (P1 nicht öfter)
static const uint32_t BILD_AKTIV_MS = 60000;  // Kamerabild jede Minute, solange gedruckt wird
static const uint32_t BILD_LEER_MS = 600000;  // sonst alle 10 min
static const size_t BILD_MAX = 450000;        // Bytes, passt zur Grenze in supabase/werkstatt.sql
#if defined(CONFIG_IDF_TARGET_ESP32C3) || defined(CONFIG_IDF_TARGET_ESP32C6)
static const int BOOT_TASTE = 9;
#else
static const int BOOT_TASTE = 0;
#endif

// ---------- Einstellungen ----------
struct Geraet {
  String typ, nummer, name, ip, serien, code;  // typ: "" (aus), "bambu", "moonraker"
};
struct Einstellungen {
  String ssid, wpass, sbUrl, sbKey, email, pass, admin;  // admin: Passwort für Einstellungen (leer = ohne)
  Geraet g[MAX_G];
} cfg;
Preferences prefs;

String schluessel(int i, char feld) {
  return String("g") + i + feld;
}

void ladeEinstellungen() {
  prefs.begin("werkstatt", false);
  cfg.ssid = prefs.getString("ssid", "");
  cfg.wpass = prefs.getString("wpass", "");
  cfg.sbUrl = prefs.getString("sburl", STANDARD_SB_URL);
  cfg.sbKey = prefs.getString("sbkey", STANDARD_SB_KEY);
  cfg.email = prefs.getString("email", "");
  cfg.pass = prefs.getString("pass", "");
  cfg.admin = prefs.getString("admin", "");
  for (int i = 0; i < MAX_G; i++) {
    Geraet &g = cfg.g[i];
    g.typ = prefs.getString(schluessel(i, 't').c_str(), "");
    g.nummer = prefs.getString(schluessel(i, 'n').c_str(), "");
    g.name = prefs.getString(schluessel(i, 'm').c_str(), "");
    g.ip = prefs.getString(schluessel(i, 'i').c_str(), "");
    g.serien = prefs.getString(schluessel(i, 's').c_str(), "");
    g.code = prefs.getString(schluessel(i, 'c').c_str(), "");
  }
  prefs.end();
}

void speichereEinstellungen() {
  prefs.begin("werkstatt", false);
  prefs.putString("ssid", cfg.ssid);
  prefs.putString("wpass", cfg.wpass);
  prefs.putString("sburl", cfg.sbUrl);
  prefs.putString("sbkey", cfg.sbKey);
  prefs.putString("email", cfg.email);
  prefs.putString("pass", cfg.pass);
  prefs.putString("admin", cfg.admin);
  for (int i = 0; i < MAX_G; i++) {
    Geraet &g = cfg.g[i];
    prefs.putString(schluessel(i, 't').c_str(), g.typ);
    prefs.putString(schluessel(i, 'n').c_str(), g.nummer);
    prefs.putString(schluessel(i, 'm').c_str(), g.name);
    prefs.putString(schluessel(i, 'i').c_str(), g.ip);
    prefs.putString(schluessel(i, 's').c_str(), g.serien);
    prefs.putString(schluessel(i, 'c').c_str(), g.code);
  }
  prefs.end();
}

void loescheEinstellungen() {
  prefs.begin("werkstatt", false);
  prefs.clear();
  prefs.end();
}

// ---------- Live-Zustand je Gerät ----------
struct Spule {
  String typ, farbe;
  int rest = -1, platz = 0;
};
struct Live {
  uint32_t letzte = 0;  // millis() der letzten Antwort, 0 = noch nie
  String meldung;       // letzter Verbindungsfehler in Klartext
  // Bambu (zusammengeführt aus den Teil-Meldungen)
  String gcode, auftrag, trayNow, vtTyp, vtFarbe;
  int prozent = -1, rest = -1, schicht = -1, schichten = -1;
  uint32_t fehlerCode = 0;
  Spule spulen[8];
  int nSpulen = 0;
  uint32_t letzterVersuch = 0, letztesPushall = 0, warteMs = MQTT_RETRY_MS;
  // Moonraker
  bool mOk = false;
  String mState, mDatei, mText;
  float mProg = 0, mDauer = 0;
  int mSchicht = -1, mSchichten = -1;
  // Kamera (Bambu): letztes Bild liegt im PSRAM
  uint8_t *bild = nullptr;
  size_t bildLen = 0;
  uint32_t bildVersuch = 0, bildZeit = 0, bildGemeldet = 0;
  bool bildGeprueft = false;
  String bildFehler;
};
Live live[MAX_G];
NetworkClientSecure *tlsClient[MAX_G] = {nullptr};
PubSubClient *mqtt[MAX_G] = {nullptr};

bool istBambu(int i) {
  return cfg.g[i].typ == "bambu" && cfg.g[i].ip.length() && cfg.g[i].serien.length() && cfg.g[i].code.length();
}
bool istMoonraker(int i) {
  return cfg.g[i].typ == "moonraker" && cfg.g[i].ip.length();
}

// ---------- Bambu Lab: MQTT ----------
JsonDocument bambuFilter;

void bauBambuFilter() {
  JsonObject p = bambuFilter["print"].to<JsonObject>();
  p["gcode_state"] = true;
  p["mc_percent"] = true;
  p["mc_remaining_time"] = true;
  p["layer_num"] = true;
  p["total_layer_num"] = true;
  p["subtask_name"] = true;
  p["print_error"] = true;
  p["ams"]["tray_now"] = true;
  p["ams"]["ams"][0]["id"] = true;
  p["ams"]["ams"][0]["tray"][0]["id"] = true;
  p["ams"]["ams"][0]["tray"][0]["tray_type"] = true;
  p["ams"]["ams"][0]["tray"][0]["tray_color"] = true;
  p["ams"]["ams"][0]["tray"][0]["remain"] = true;
  p["vt_tray"]["tray_type"] = true;
  p["vt_tray"]["tray_color"] = true;
}

String farbeAusBambu(const char *c) {
  if (!c || strlen(c) < 6) return "";
  for (int k = 0; k < 6; k++)
    if (!isxdigit((unsigned char)c[k])) return "";
  String s = String("#") + String(c).substring(0, 6);
  s.toUpperCase();
  return s;
}

void bambuNachricht(char *topic, byte *payload, unsigned int len) {
  int i = -1;
  for (int k = 0; k < MAX_G; k++)
    if (istBambu(k) && strstr(topic, cfg.g[k].serien.c_str())) {
      i = k;
      break;
    }
  if (i < 0) return;
  JsonDocument doc;
  if (deserializeJson(doc, payload, len, DeserializationOption::Filter(bambuFilter))) return;
  JsonObject p = doc["print"];
  if (p.isNull()) return;
  Live &L = live[i];
  L.letzte = millis();
  L.meldung = "";
  if (p["gcode_state"].is<const char *>()) L.gcode = p["gcode_state"].as<const char *>();
  if (!p["mc_percent"].isNull()) L.prozent = p["mc_percent"].as<int>();
  if (!p["mc_remaining_time"].isNull()) L.rest = p["mc_remaining_time"].as<int>();
  if (!p["layer_num"].isNull()) L.schicht = p["layer_num"].as<int>();
  if (!p["total_layer_num"].isNull()) L.schichten = p["total_layer_num"].as<int>();
  if (p["subtask_name"].is<const char *>()) L.auftrag = p["subtask_name"].as<const char *>();
  if (!p["print_error"].isNull()) L.fehlerCode = p["print_error"].as<uint32_t>();
  JsonObject ams = p["ams"];
  if (!ams.isNull()) {
    if (!ams["tray_now"].isNull()) L.trayNow = ams["tray_now"].as<String>();
    JsonArray units = ams["ams"];
    if (!units.isNull()) {
      L.nSpulen = 0;
      for (JsonObject u : units) {
        int uid = u["id"].is<const char *>() ? atoi(u["id"].as<const char *>()) : u["id"].as<int>();
        for (JsonObject t : u["tray"].as<JsonArray>()) {
          const char *typ = t["tray_type"];
          if (!typ || !*typ || L.nSpulen >= 7) continue;
          int tid = t["id"].is<const char *>() ? atoi(t["id"].as<const char *>()) : t["id"].as<int>();
          Spule &s = L.spulen[L.nSpulen++];
          s.typ = String(typ).substring(0, 20);
          s.farbe = farbeAusBambu(t["tray_color"]);
          s.rest = t["remain"].isNull() ? -1 : t["remain"].as<int>();
          s.platz = uid * 4 + tid;
        }
      }
    }
  }
  JsonObject vt = p["vt_tray"];
  if (!vt.isNull()) {
    if (vt["tray_type"].is<const char *>()) L.vtTyp = String(vt["tray_type"].as<const char *>()).substring(0, 20);
    if (vt["tray_color"].is<const char *>()) L.vtFarbe = farbeAusBambu(vt["tray_color"]);
  }
}

void bambuPushall(int i) {
  if (!mqtt[i] || !mqtt[i]->connected()) return;
  String topic = "device/" + cfg.g[i].serien + "/request";
  char msg[96];
  snprintf(msg, sizeof msg, "{\"pushing\":{\"sequence_id\":\"%lu\",\"command\":\"pushall\"}}", (unsigned long)(millis() % 1000000));
  mqtt[i]->publish(topic.c_str(), msg);
  live[i].letztesPushall = millis();
}

void bambuStart(int i) {
  if (!mqtt[i]) {
    tlsClient[i] = new NetworkClientSecure();
    tlsClient[i]->setInsecure();  // Drucker hat ein eigenes Zertifikat; Verbindung bleibt im Heimnetz
    tlsClient[i]->setTimeout(10);
    mqtt[i] = new PubSubClient(*tlsClient[i]);
    mqtt[i]->setBufferSize(20480);  // komplette Druckerberichte sind mehrere KB groß
    mqtt[i]->setKeepAlive(30);
    mqtt[i]->setSocketTimeout(10);
    mqtt[i]->setCallback(bambuNachricht);
  }
  mqtt[i]->setServer(cfg.g[i].ip.c_str(), 8883);
}

void bambuPflege(int i) {
  if (!istBambu(i) || WiFi.status() != WL_CONNECTED) return;
  if (!mqtt[i]) bambuStart(i);
  Live &L = live[i];
  if (mqtt[i]->connected()) {
    mqtt[i]->loop();
    if (millis() - L.letztesPushall > PUSHALL_MS) bambuPushall(i);
    return;
  }
  if (L.letzterVersuch && millis() - L.letzterVersuch < L.warteMs) return;
  L.letzterVersuch = millis();
  L.warteMs = min<uint32_t>(L.warteMs * 2, 300000);  // bei Misserfolg seltener versuchen
  {
    WiFiClient probe;  // erst kurz prüfen, ob der Drucker an ist; spart lange Wartezeiten
    if (!probe.connect(cfg.g[i].ip.c_str(), 8883, 1500)) {
      L.meldung = "nicht erreichbar unter " + cfg.g[i].ip + " (aus oder falsche IP?)";
      return;
    }
    probe.stop();
  }
  String id = "rohling-esp-" + String((uint32_t)ESP.getEfuseMac(), HEX) + "-" + i;
  Serial.printf("%s: verbinde mit %s ...\n", cfg.g[i].name.c_str(), cfg.g[i].ip.c_str());
  if (mqtt[i]->connect(id.c_str(), "bblp", cfg.g[i].code.c_str())) {
    String topic = "device/" + cfg.g[i].serien + "/report";
    mqtt[i]->subscribe(topic.c_str());
    bambuPushall(i);
    L.meldung = "";
    L.warteMs = MQTT_RETRY_MS;
    Serial.printf("%s: verbunden.\n", cfg.g[i].name.c_str());
  } else {
    int st = mqtt[i]->state();
    if (st == 4 || st == 5) L.meldung = "Zugangscode falsch oder LAN-Zugriff aus (siehe Anleitung, Schritt 7)";
    else L.meldung = "Verbindung abgelehnt (Code " + String(st) + "). Seriennummer und Zugangscode prüfen.";
    Serial.printf("%s: %s\n", cfg.g[i].name.c_str(), L.meldung.c_str());
  }
}

// Wie bambuStatus() in werkstatt-bruecke/status.js
void bambuEintrag(int i, JsonObject it) {
  Live &L = live[i];
  bool online = mqtt[i] && mqtt[i]->connected() && L.letzte > 0;
  if (!online) {
    it["zustand"] = "offline";
    return;
  }
  String st = L.gcode;
  st.toUpperCase();
  String z = (st == "RUNNING" || st == "PREPARE" || st == "SLICING") ? "druckt" : st == "PAUSE" ? "pause"
                                                                          : st == "FINISH"  ? "fertig"
                                                                          : st == "FAILED"  ? "fehler"
                                                                                            : "bereit";
  bool aktiv = z == "druckt" || z == "pause";
  if (L.fehlerCode != 0 && (z == "fehler" || z == "pause")) {
    char b[80];
    snprintf(b, sizeof b, "Fehlercode %08lX (in der Bambu-App nachsehen)", (unsigned long)L.fehlerCode);
    it["fehler"] = b;
    if (z == "pause") z = "fehler";
  }
  it["zustand"] = z;
  if ((aktiv || z == "fertig") && L.prozent >= 0) it["fortschritt"] = constrain(L.prozent, 0, 100);
  if (aktiv && L.rest >= 0) it["rest_min"] = constrain(L.rest, 0, 100000);
  if (L.auftrag.length()) it["auftrag"] = L.auftrag.substring(0, 200);
  if (aktiv && L.schicht >= 0) it["schicht"] = L.schicht;
  if (aktiv && L.schichten >= 0) it["schichten"] = L.schichten;
  JsonArray fil = it["filament"].to<JsonArray>();
  for (int k = 0; k < L.nSpulen; k++) {
    JsonObject f = fil.add<JsonObject>();
    f["typ"] = L.spulen[k].typ;
    if (L.spulen[k].farbe.length()) f["farbe"] = L.spulen[k].farbe;
    else f["farbe"] = nullptr;
    f["aktiv"] = L.trayNow.length() > 0 && L.trayNow == String(L.spulen[k].platz);
    if (L.spulen[k].rest >= 0) f["rest"] = constrain(L.spulen[k].rest, 0, 100);
    else f["rest"] = nullptr;
  }
  if (L.vtTyp.length()) {
    JsonObject f = fil.add<JsonObject>();
    f["typ"] = L.vtTyp;
    if (L.vtFarbe.length()) f["farbe"] = L.vtFarbe;
    else f["farbe"] = nullptr;
    f["aktiv"] = L.trayNow == "254";
    f["rest"] = nullptr;
    f["extern"] = true;
  }
}

// ---------- Moonraker (Klipper, z. B. Snapmaker U1) ----------
void moonrakerAbfragen(int i) {
  Live &L = live[i];
  WiFiClient c;
  HTTPClient http;
  http.setConnectTimeout(3000);
  http.setTimeout(4000);
  String url = "http://" + cfg.g[i].ip + ":7125/printer/objects/query?print_stats&display_status&virtual_sdcard";
  if (!http.begin(c, url)) return;
  if (cfg.g[i].code.length()) http.addHeader("X-Api-Key", cfg.g[i].code);
  int code = http.GET();
  if (code == 200) {
    JsonDocument filter;
    JsonObject s = filter["result"]["status"].to<JsonObject>();
    s["print_stats"]["state"] = true;
    s["print_stats"]["filename"] = true;
    s["print_stats"]["print_duration"] = true;
    s["print_stats"]["message"] = true;
    s["print_stats"]["info"]["current_layer"] = true;
    s["print_stats"]["info"]["total_layer"] = true;
    s["display_status"]["progress"] = true;
    s["virtual_sdcard"]["progress"] = true;
    JsonDocument doc;
    String body = http.getString();  // getString versteht auch gestückelte Antworten
    if (!deserializeJson(doc, body, DeserializationOption::Filter(filter))) {
      JsonObject st = doc["result"]["status"];
      JsonObject ps = st["print_stats"];
      L.mState = ps["state"] | "";
      L.mDatei = ps["filename"] | "";
      L.mText = ps["message"] | "";
      L.mDauer = ps["print_duration"] | 0.0f;
      L.mSchicht = ps["info"]["current_layer"].isNull() ? -1 : ps["info"]["current_layer"].as<int>();
      L.mSchichten = ps["info"]["total_layer"].isNull() ? -1 : ps["info"]["total_layer"].as<int>();
      float p1 = st["display_status"]["progress"] | 0.0f, p2 = st["virtual_sdcard"]["progress"] | 0.0f;
      L.mProg = p1 > 0 ? p1 : p2;
      L.mOk = true;
      L.letzte = millis();
      L.meldung = "";
    }
  } else {
    L.mOk = false;
    L.meldung = (code == 401 || code == 403) ? "Moonraker verlangt einen API-Schlüssel (Feld Zugangscode)" : "nicht erreichbar unter http://" + cfg.g[i].ip + ":7125";
  }
  http.end();
}

// Wie moonrakerStatus() in werkstatt-bruecke/status.js
void moonrakerEintrag(int i, JsonObject it) {
  Live &L = live[i];
  bool online = L.mOk && L.letzte && millis() - L.letzte < 60000;
  if (!online) {
    it["zustand"] = "offline";
    return;
  }
  String z = L.mState == "printing" ? "druckt" : L.mState == "paused" ? "pause"
                                               : L.mState == "complete" ? "fertig"
                                               : L.mState == "error"    ? "fehler"
                                                                        : "bereit";
  bool aktiv = z == "druckt" || z == "pause";
  it["zustand"] = z;
  if (aktiv || z == "fertig") it["fortschritt"] = constrain((int)lroundf((z == "fertig" ? 1.0f : L.mProg) * 100), 0, 100);
  if (aktiv && L.mProg > 0.01f && L.mDauer > 0) it["rest_min"] = constrain((int)lroundf((L.mDauer / L.mProg - L.mDauer) / 60), 0, 100000);
  if (L.mDatei.length()) {
    String a = L.mDatei;
    if (a.endsWith(".gcode")) a.remove(a.length() - 6);
    else if (a.endsWith(".3mf")) a.remove(a.length() - 4);
    it["auftrag"] = a.substring(0, 200);
  }
  if (aktiv && L.mSchicht >= 0) it["schicht"] = L.mSchicht;
  if (aktiv && L.mSchichten >= 0) it["schichten"] = L.mSchichten;
  if (z == "fehler" && L.mText.length()) it["fehler"] = L.mText.substring(0, 300);
  it["filament"].to<JsonArray>();
}

// ---------- Rohling (Supabase) ----------
String sbToken, sbRefresh, sbStatus = "noch nicht verbunden";
uint32_t sbSeit = 0, sbGueltigMs = 0, sbLetzteOk = 0, sbLetzteMeldung = 0;

void sicherVerbinden(NetworkClientSecure &c) {
#if defined(ESP_ARDUINO_VERSION_MAJOR) && ESP_ARDUINO_VERSION_MAJOR >= 4
  c.useBuiltinCACertBundle();  // Zertifikat von Supabase wird geprüft
#else
  c.setInsecure();  // ältere Arduino-Pakete: ohne Prüfung (nur Testphase)
#endif
  c.setTimeout(15);
}

int sbPostRoh(const String &pfad, uint8_t *daten, size_t len, bool mitToken, String &antwort) {
  NetworkClientSecure c;
  sicherVerbinden(c);
  if (len > 20000) c.setTimeout(40);  // Kamerabild: einige hundert KB
  HTTPClient http;
  http.setTimeout(len > 20000 ? 40000 : 15000);
  if (!http.begin(c, cfg.sbUrl + pfad)) return -1;
  http.addHeader("apikey", cfg.sbKey);
  http.addHeader("Content-Type", "application/json");
  if (mitToken) http.addHeader("Authorization", "Bearer " + sbToken);
  int code = http.POST(daten, len);
  antwort = code > 0 ? http.getString() : http.errorToString(code);
  http.end();
  return code;
}

int sbPost(const String &pfad, const String &body, bool mitToken, String &antwort) {
  return sbPostRoh(pfad, (uint8_t *)body.c_str(), body.length(), mitToken, antwort);
}

bool tokenGueltig() {
  return sbToken.length() && millis() - sbSeit < sbGueltigMs;
}

bool sbAnmelden() {
  bool mitRefresh = sbRefresh.length() > 0;
  JsonDocument b;
  if (mitRefresh) b["refresh_token"] = sbRefresh;
  else {
    b["email"] = cfg.email;
    b["password"] = cfg.pass;
  }
  String body, antwort;
  serializeJson(b, body);
  int code = sbPost(String("/auth/v1/token?grant_type=") + (mitRefresh ? "refresh_token" : "password"), body, false, antwort);
  JsonDocument f;
  f["access_token"] = true;
  f["refresh_token"] = true;
  f["expires_in"] = true;
  f["error_description"] = true;
  f["msg"] = true;
  JsonDocument d;
  deserializeJson(d, antwort, DeserializationOption::Filter(f));
  if (code == 200 && d["access_token"].is<const char *>()) {
    sbToken = d["access_token"].as<const char *>();
    sbRefresh = d["refresh_token"] | "";
    int sek = d["expires_in"] | 3600;
    sbSeit = millis();
    sbGueltigMs = (uint32_t)max(60, sek - 120) * 1000UL;
    return true;
  }
  sbToken = "";
  if (mitRefresh) {
    sbRefresh = "";
    return sbAnmelden();
  }
  String grund = d["error_description"] | (d["msg"] | "");
  if (code < 0) sbStatus = "Rohling nicht erreichbar (" + antwort + ")";
  else sbStatus = "Anmeldung bei Rohling fehlgeschlagen" + (grund.length() ? ": " + grund : String("")) + ". E-Mail und Passwort des Brücken-Kontos prüfen.";
  return false;
}

int anzahlGeraete() {
  int n = 0;
  for (int i = 0; i < MAX_G; i++)
    if ((istBambu(i) || istMoonraker(i)) && cfg.g[i].nummer.length()) n++;
  return n;
}

void anRohlingMelden() {
  sbLetzteMeldung = millis();
  if (!cfg.email.length() || !cfg.pass.length() || WiFi.status() != WL_CONNECTED || !anzahlGeraete()) return;
  if (!tokenGueltig() && !sbAnmelden()) {
    Serial.println("Rohling: " + sbStatus);
    return;
  }
  JsonDocument d;
  JsonArray items = d["p_items"].to<JsonArray>();
  for (int i = 0; i < MAX_G; i++) {
    if (!(istBambu(i) || istMoonraker(i)) || !cfg.g[i].nummer.length()) continue;
    JsonObject it = items.add<JsonObject>();
    it["nummer"] = cfg.g[i].nummer;
    it["name"] = cfg.g[i].name.length() ? cfg.g[i].name : cfg.g[i].nummer;
    it["quelle"] = cfg.g[i].typ;
    if (istBambu(i)) bambuEintrag(i, it);
    else moonrakerEintrag(i, it);
    if (it["filament"].isNull()) it["filament"].to<JsonArray>();
  }
  String body, antwort;
  serializeJson(d, body);
  int code = sbPost("/rest/v1/rpc/werkstatt_melden", body, true, antwort);
  if (code == 401) {
    sbToken = "";
    if (sbAnmelden()) code = sbPost("/rest/v1/rpc/werkstatt_melden", body, true, antwort);
  }
  if (code >= 200 && code < 300) {
    sbStatus = "OK";
    sbLetzteOk = millis();
  } else if (code == 404) sbStatus = "Rohling kennt die Werkstatt-Funktion nicht (supabase/werkstatt.sql fehlt)";
  else if (code < 0) sbStatus = "Rohling nicht erreichbar (" + antwort + ")";
  else {
    JsonDocument e;
    String grund = deserializeJson(e, antwort) ? antwort.substring(0, 120) : String(e["message"] | antwort.substring(0, 120).c_str());
    sbStatus = "Fehler " + String(code) + ": " + grund;
  }
  if (sbStatus != "OK") Serial.println("Rohling: " + sbStatus);
}

// ---------- Kamera (Bambu P1S/P1P/A1, Port 6000) ----------
// Wie bambuSnapshot in bruecke.js: Anmeldung mit 80 Byte, dann kommen Bilder mit 16 Byte Kopf (Länge) und JPEG.
bool kameraLesen(NetworkClientSecure &c, uint8_t *ziel, size_t n, uint32_t ms) {
  size_t hat = 0;
  uint32_t t = millis();
  while (hat < n && millis() - t < ms) {
    int r = c.read(ziel + hat, n - hat);
    if (r > 0) hat += r;
    else if (!c.connected()) break;
    else delay(2);
  }
  return hat == n;
}

bool kameraHolen(int i) {
  Live &L = live[i];
  L.bildVersuch = millis();
  L.bildGeprueft = true;
  if (!psramFound()) {
    L.bildFehler = "Kamerabild braucht ein Board mit PSRAM (z. B. ESP32-S3 N8R8).";
    return false;
  }
  NetworkClientSecure c;
  c.setInsecure();  // Drucker hat ein eigenes Zertifikat; Verbindung bleibt im Heimnetz
  c.setTimeout(10);
  if (!c.connect(cfg.g[i].ip.c_str(), 6000)) {
    L.bildFehler = "Kamera antwortet nicht (Port 6000). Am Drucker „LAN Only Liveview“ einschalten.";
    return false;
  }
  uint8_t anmeldung[80] = {0};
  anmeldung[0] = 0x40;
  anmeldung[5] = 0x30;  // 0x3000, little endian
  memcpy(anmeldung + 16, "bblp", 4);
  memcpy(anmeldung + 48, cfg.g[i].code.c_str(), min((size_t)32, (size_t)cfg.g[i].code.length()));
  c.write(anmeldung, sizeof anmeldung);
  uint8_t kopf[16];
  if (!kameraLesen(c, kopf, sizeof kopf, 12000)) {
    c.stop();
    L.bildFehler = "Kamera schickt kein Bild. Zugangscode prüfen, „LAN Only Liveview“ an?";
    return false;
  }
  size_t n = kopf[0] | (kopf[1] << 8) | ((size_t)kopf[2] << 16);
  if (n < 100 || n > BILD_MAX) {
    c.stop();
    L.bildFehler = n > BILD_MAX ? "Kamerabild zu groß für Rohling." : "Kamerabild unlesbar.";
    return false;
  }
  uint8_t *b = (uint8_t *)ps_malloc(n);
  if (!b) {
    c.stop();
    L.bildFehler = "Kein Speicher frei für das Kamerabild.";
    return false;
  }
  bool ok = kameraLesen(c, b, n, 15000);
  c.stop();
  if (!ok || b[0] != 0xFF || b[1] != 0xD8 || b[n - 2] != 0xFF || b[n - 1] != 0xD9) {
    free(b);
    L.bildFehler = ok ? "Kamerabild unlesbar." : "Kamerabild kam nicht vollständig an.";
    return false;
  }
  if (L.bild) free(L.bild);
  L.bild = b;
  L.bildLen = n;
  L.bildZeit = millis();
  L.bildFehler = "";
  return true;
}

void bildMelden(int i) {
  Live &L = live[i];
  if (!L.bild || !cfg.email.length() || !cfg.pass.length() || !cfg.g[i].nummer.length()) return;
  if (!tokenGueltig() && !sbAnmelden()) return;
  JsonDocument d;
  d["p_nummer"] = cfg.g[i].nummer;
  String vor;
  serializeJson(d, vor);
  vor.remove(vor.length() - 1);  // schließende Klammer weg, Bild folgt
  vor += ",\"p_jpeg\":\"";
  size_t b64 = 0;
  mbedtls_base64_encode(nullptr, 0, &b64, L.bild, L.bildLen);  // nötige Länge inkl. Endzeichen
  size_t gesamt = vor.length() + b64 + 2;
  uint8_t *body = (uint8_t *)ps_malloc(gesamt);
  if (!body) {
    L.bildFehler = "Kein Speicher frei, um das Bild zu senden.";
    return;
  }
  memcpy(body, vor.c_str(), vor.length());
  size_t geschrieben = 0;
  mbedtls_base64_encode(body + vor.length(), b64, &geschrieben, L.bild, L.bildLen);
  size_t len = vor.length() + geschrieben;
  body[len++] = '"';
  body[len++] = '}';
  String antwort;
  int code = sbPostRoh("/rest/v1/rpc/werkstatt_bild_melden", body, len, true, antwort);
  if (code == 401) {
    sbToken = "";
    if (sbAnmelden()) code = sbPostRoh("/rest/v1/rpc/werkstatt_bild_melden", body, len, true, antwort);
  }
  free(body);
  if (code >= 200 && code < 300) L.bildGemeldet = millis();
  else L.bildFehler = "Bild an Rohling: " + (code < 0 ? String("nicht erreichbar") : "Fehler " + String(code) + " " + antwort.substring(0, 100));
}

// Höchstens ein Bild pro Durchlauf, damit Webseite und Drucker-Verbindungen weiterlaufen.
void kameraPflege() {
  for (int i = 0; i < MAX_G; i++) {
    if (!istBambu(i) || !mqtt[i] || !mqtt[i]->connected() || !live[i].letzte) continue;
    if (!psramFound() && live[i].bildGeprueft) continue;
    JsonDocument d;
    JsonObject it = d.to<JsonObject>();
    bambuEintrag(i, it);
    String z = it["zustand"] | "offline";
    if (z == "offline") continue;
    bool aktiv = z == "druckt" || z == "pause";
    if (live[i].bildVersuch && millis() - live[i].bildVersuch < (aktiv ? BILD_AKTIV_MS : BILD_LEER_MS)) continue;
    if (kameraHolen(i)) bildMelden(i);
    if (live[i].bildFehler.length()) Serial.println(cfg.g[i].name + ": " + live[i].bildFehler);
    return;
  }
}

// ---------- Webseite (Status und Einstellungen) ----------
WebServer server(80);
DNSServer dns;
bool apAktiv = false;
String apName;

String esc(const String &s) {
  String o;
  o.reserve(s.length() + 8);
  for (char c : s) {
    if (c == '&') o += "&amp;";
    else if (c == '<') o += "&lt;";
    else if (c == '>') o += "&gt;";
    else if (c == '"') o += "&quot;";
    else o += c;
  }
  return o;
}

const char KOPF[] PROGMEM = R"(<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Rohling Werkstatt</title><style>
body{font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;margin:0;background:#f4f6f3;color:#14211d}main{max-width:640px;margin:0 auto;padding:18px}
h1{font-size:22px;margin:6px 0 4px}h2{font-size:17px;margin:22px 0 8px}p{line-height:1.45}.muted{color:#5b6b66;font-size:14px}
.card{background:#fff;border:1px solid #d9e1dd;border-radius:14px;padding:14px 16px;margin:10px 0}.row{display:flex;justify-content:space-between;gap:10px;align-items:baseline}
.tag{display:inline-block;padding:3px 9px;border-radius:99px;font-size:13px;font-weight:650;background:#e3efe9;color:#126b62}.tag.off{background:#eee;color:#666}.tag.bad{background:#fde8e6;color:#a93f37}
.bar{height:8px;background:#e3e8e5;border-radius:99px;overflow:hidden;margin:8px 0 4px}.bar i{display:block;height:100%;background:#126b62}
label{display:block;font-size:14px;font-weight:600;margin:10px 0 4px}input,select{width:100%;box-sizing:border-box;padding:11px 12px;border:1px solid #c9d3ce;border-radius:10px;font-size:16px;background:#fff}
button,.btn{display:inline-block;background:#126b62;color:#fff;border:0;border-radius:10px;padding:12px 18px;font-size:16px;font-weight:650;text-decoration:none;margin-top:14px}
.btn.sec{background:#fff;color:#126b62;border:1px solid #126b62}fieldset{border:1px solid #d9e1dd;border-radius:14px;padding:6px 14px 14px;margin:12px 0;background:#fff}legend{font-weight:700;padding:0 6px}
</style></head><body><main>)";

void sendeSeite(const String &inhalt) {
  String s = FPSTR(KOPF);
  s += inhalt;
  s += F("</main></body></html>");
  server.sendHeader("Cache-Control", "no-store");
  server.send(200, "text/html; charset=utf-8", s);
}

String dauer(uint32_t ms) {
  uint32_t s = ms / 1000;
  if (s < 90) return String(s) + " s";
  if (s < 5400) return String(s / 60) + " min";
  return String(s / 3600) + " h";
}

// Einstellungen schützen, sobald ein Seiten-Passwort gesetzt ist (Benutzer: admin)
bool darf() {
  if (!cfg.admin.length() || server.authenticate("admin", cfg.admin.c_str())) return true;
  server.requestAuthentication(BASIC_AUTH, "Rohling Werkstatt", "Passwort fuer die Einstellungen noetig");
  return false;
}

void seiteStatus() {
  String h = F("<h1>Rohling Werkstatt</h1><p class=\"muted\">ESP32-Brücke ");
  h += BRUECKE_VERSION;
  h += F(" · liest nur, steuert nichts</p>");
  if (apAktiv && WiFi.status() != WL_CONNECTED) {
    h += F("<div class=\"card\"><b>Noch nicht im Werkstatt-WLAN.</b><p>Bitte unten auf „Einstellungen“ tippen und WLAN, Rohling-Zugang und Drucker eintragen.</p></div>");
  }
  bool irgendein = false;
  for (int i = 0; i < MAX_G; i++) {
    if (!(istBambu(i) || istMoonraker(i))) continue;
    irgendein = true;
    JsonDocument d;
    JsonObject it = d.to<JsonObject>();
    if (istBambu(i)) bambuEintrag(i, it);
    else moonrakerEintrag(i, it);
    String z = it["zustand"] | "offline";
    String cls = z == "offline" ? "tag off" : z == "fehler" ? "tag bad" : "tag";
    h += F("<div class=\"card\"><div class=\"row\"><b>");
    h += esc(cfg.g[i].name.length() ? cfg.g[i].name : cfg.g[i].ip);
    h += F("</b><span class=\"");
    h += cls;
    h += F("\">");
    h += esc(z);
    h += F("</span></div><div class=\"muted\">");
    h += esc(cfg.g[i].nummer.length() ? cfg.g[i].nummer : String("ohne Rohling-Nummer"));
    h += F(" · ");
    h += istBambu(i) ? F("Bambu Lab") : F("Klipper/Moonraker");
    h += F(" · ");
    h += esc(cfg.g[i].ip);
    h += F("</div>");
    if (!it["fortschritt"].isNull()) {
      int p = it["fortschritt"];
      h += F("<div class=\"bar\"><i style=\"width:");
      h += p;
      h += F("%\"></i></div><div class=\"row muted\"><span>");
      h += p;
      h += F(" %");
      if (!it["schicht"].isNull()) {
        h += F(" · Schicht ");
        h += it["schicht"].as<int>();
        if (!it["schichten"].isNull()) {
          h += F(" / ");
          h += it["schichten"].as<int>();
        }
      }
      h += F("</span><span>");
      if (!it["rest_min"].isNull()) {
        h += F("noch ");
        h += it["rest_min"].as<int>();
        h += F(" min");
      }
      h += F("</span></div>");
    }
    if (it["auftrag"].is<const char *>()) {
      h += F("<p class=\"muted\">");
      h += esc(it["auftrag"].as<const char *>());
      h += F("</p>");
    }
    if (it["fehler"].is<const char *>()) {
      h += F("<p><b>");
      h += esc(it["fehler"].as<const char *>());
      h += F("</b></p>");
    }
    if (live[i].meldung.length()) {
      h += F("<p class=\"muted\">");
      h += esc(live[i].meldung);
      h += F("</p>");
    }
    if (live[i].letzte) {
      h += F("<p class=\"muted\">letzte Meldung vor ");
      h += dauer(millis() - live[i].letzte);
      h += F("</p>");
    }
    if (istBambu(i) && live[i].bildGeprueft) {
      h += F("<p class=\"muted\">Kamera: ");
      if (live[i].bild) {
        h += F("Bild vor ");
        h += dauer(millis() - live[i].bildZeit);
        h += F(" (");
        h += live[i].bildLen / 1024;
        h += F(" KB)");
        h += live[i].bildGemeldet ? F(", an Rohling gesendet") : F(", noch nicht an Rohling gesendet");
        h += F(" · <a href=\"/bild?g=");
        h += i;
        h += F("\">ansehen</a>");
      }
      if (live[i].bildFehler.length()) {
        h += live[i].bild ? F("<br>") : F("");
        h += esc(live[i].bildFehler);
      }
      h += F("</p>");
    }
    h += F("</div>");
  }
  if (!irgendein) h += F("<div class=\"card\">Noch kein Drucker eingetragen.</div>");
  h += F("<h2>Rohling</h2><div class=\"card\">");
  if (!cfg.email.length()) h += F("Nicht verbunden (kein Brücken-Konto eingetragen). Die Seite hier funktioniert trotzdem.");
  else {
    h += esc(sbStatus);
    if (sbLetzteOk) {
      h += F("<div class=\"muted\">zuletzt gemeldet vor ");
      h += dauer(millis() - sbLetzteOk);
      h += F("</div>");
    }
  }
  h += F("</div><p class=\"muted\">");
  if (WiFi.status() == WL_CONNECTED) {
    h += F("WLAN: ");
    h += esc(WiFi.SSID());
    h += F(" · IP ");
    h += WiFi.localIP().toString();
    h += F(" · Signal ");
    h += WiFi.RSSI();
    h += F(" dBm · ");
  }
  h += F("läuft seit ");
  h += dauer(millis());
  h += F(" · freier Speicher ");
  h += ESP.getFreeHeap() / 1024;
  h += F(" KB</p><a class=\"btn\" href=\"/einstellungen\">Einstellungen</a> <a class=\"btn sec\" href=\"/\">Aktualisieren</a>");
  sendeSeite(h);
}

String eingabe(const char *name, const char *label, const String &wert, const char *typ = "text", const char *hinweis = "") {
  String h = F("<label for=\"");
  h += name;
  h += F("\">");
  h += label;
  h += F("</label><input id=\"");
  h += name;
  h += F("\" name=\"");
  h += name;
  h += F("\" type=\"");
  h += typ;
  h += F("\" value=\"");
  h += esc(wert);
  h += F("\" autocomplete=\"off\" autocapitalize=\"off\" spellcheck=\"false\"");
  if (*hinweis) {
    h += F(" placeholder=\"");
    h += esc(hinweis);
    h += F("\"");
  }
  h += F(">");
  return h;
}

void seiteEinstellungen() {
  if (!darf()) return;
  String h = F("<h1>Einstellungen</h1><p class=\"muted\">Passwörter und Zugangscodes werden nie angezeigt. Leer lassen = bisheriger Wert bleibt.</p><form method=\"post\" action=\"/speichern\">");
  h += F("<fieldset><legend>1. Werkstatt-WLAN</legend>");
  h += eingabe("ssid", "WLAN-Name", cfg.ssid, "text", "genau wie im Router, 2,4 GHz");
  h += eingabe("wpass", "WLAN-Passwort", "", "password", cfg.wpass.length() ? "gespeichert" : "");
  h += F("</fieldset><fieldset><legend>2. Rohling (optional)</legend><p class=\"muted\">Das Brücken-Konto aus Rohling (eigenes Teammitglied, Rolle Mitarbeiter). Ohne Eintrag läuft nur diese Seite hier.</p>");
  h += eingabe("email", "E-Mail des Brücken-Kontos", cfg.email, "email");
  h += eingabe("pass", "Passwort des Brücken-Kontos", "", "password", cfg.pass.length() ? "gespeichert" : "");
  h += F("</fieldset><fieldset><legend>3. Schutz dieser Seite (empfohlen)</legend><p class=\"muted\">Wer das Passwort kennt, darf die Einstellungen ändern. Benutzername ist immer <b>admin</b>.</p>");
  h += eingabe("admin", "Seiten-Passwort", "", "password", cfg.admin.length() ? "gespeichert" : "noch keins");
  h += F("</fieldset>");
  for (int i = 0; i < MAX_G; i++) {
    Geraet &g = cfg.g[i];
    String n = String(i);
    h += F("<fieldset><legend>Drucker ");
    h += i + 1;
    h += F("</legend><label for=\"t");
    h += n;
    h += F("\">Art</label><select id=\"t");
    h += n;
    h += F("\" name=\"t");
    h += n;
    h += F("\"><option value=\"\"");
    if (g.typ == "") h += F(" selected");
    h += F(">nicht benutzt</option><option value=\"bambu\"");
    if (g.typ == "bambu") h += F(" selected");
    h += F(">Bambu Lab (P1S, P1P, X1, A1)</option><option value=\"moonraker\"");
    if (g.typ == "moonraker") h += F(" selected");
    h += F(">Klipper/Moonraker (z. B. Snapmaker U1)</option></select>");
    h += eingabe(("m" + n).c_str(), "Name", g.name, "text", "z. B. Bambu P1S links");
    h += eingabe(("n" + n).c_str(), "Maschinennummer in Rohling", g.nummer, "text", "z. B. MA-00001");
    h += eingabe(("i" + n).c_str(), "IP-Adresse", g.ip, "text", "z. B. 192.168.1.50");
    h += eingabe(("s" + n).c_str(), "Seriennummer (nur Bambu)", g.serien, "text");
    h += eingabe(("c" + n).c_str(), "Zugangscode (Bambu) oder API-Schlüssel (Moonraker, meist leer)", "", "password", g.code.length() ? "gespeichert" : "");
    h += F("</fieldset>");
  }
  h += F("<button type=\"submit\">Speichern und neu starten</button> <a class=\"btn sec\" href=\"/\">Zurück</a></form>");
  h += F("<h2>Programm aktualisieren</h2><p class=\"muted\">Neue Version ohne Kabel aufspielen: die Datei <b>rohling_werkstatt_esp32-update.bin</b> auswählen.</p><form method=\"post\" action=\"/update\" enctype=\"multipart/form-data\"><input type=\"file\" name=\"bin\" accept=\".bin\"><button class=\"btn sec\" type=\"submit\">Hochladen</button></form>");
  h += F("<h2>Alles löschen</h2><form method=\"post\" action=\"/zuruecksetzen\" onsubmit=\"return confirm('Wirklich alle Einstellungen löschen?')\"><button class=\"btn sec\" type=\"submit\">Auf Werkseinstellung zurücksetzen</button></form>");
  sendeSeite(h);
}

String feld(const char *name, size_t maxLen) {
  String v = server.arg(name);
  v.trim();
  if (v.length() > maxLen) v = v.substring(0, maxLen);
  return v;
}

void seiteSpeichern() {
  if (!darf()) return;
  cfg.ssid = feld("ssid", 32);
  String wp = server.arg("wpass");
  if (wp.length()) cfg.wpass = wp.substring(0, 64);
  String mail = feld("email", 120);
  if (mail != cfg.email) cfg.pass = "";  // anderes Konto: Passwort neu eingeben
  cfg.email = mail;
  String pw = server.arg("pass");
  if (pw.length()) cfg.pass = pw.substring(0, 120);
  String ad = server.arg("admin");
  if (ad.length()) cfg.admin = ad.substring(0, 64);
  for (int i = 0; i < MAX_G; i++) {
    Geraet &g = cfg.g[i];
    String n = String(i);
    String typ = feld(("t" + n).c_str(), 12);
    g.typ = (typ == "bambu" || typ == "moonraker") ? typ : "";
    g.name = feld(("m" + n).c_str(), 60);
    g.nummer = feld(("n" + n).c_str(), 40);
    String ip = feld(("i" + n).c_str(), 64);
    if (ip != g.ip) g.code = "";  // neue Adresse: Code neu eingeben, damit er nicht an ein fremdes Gerät geht
    g.ip = ip;
    g.serien = feld(("s" + n).c_str(), 40);
    String code = feld(("c" + n).c_str(), 64);
    if (code.length()) g.code = code;
  }
  speichereEinstellungen();
  String h = F("<h1>Gespeichert</h1><p>Der ESP32 startet jetzt neu und verbindet sich mit dem WLAN „");
  h += esc(cfg.ssid);
  h += F("“.</p><p>Danach ist diese Seite im Werkstatt-WLAN erreichbar unter <b>http://rohling-werkstatt.local</b> oder unter der IP-Adresse, die der Router dem ESP32 gibt.</p><p class=\"muted\">Klappt die Verbindung nicht, öffnet der ESP32 nach etwa einer Minute wieder sein eigenes WLAN „");
  h += esc(apName);
  h += F("“.</p>");
  sendeSeite(h);
  delay(1500);
  ESP.restart();
}

void seiteZuruecksetzen() {
  if (!darf()) return;
  loescheEinstellungen();
  sendeSeite(F("<h1>Zurückgesetzt</h1><p>Alle Einstellungen sind gelöscht. Der ESP32 startet neu und öffnet sein eigenes WLAN.</p>"));
  delay(1500);
  ESP.restart();
}

void seiteJson() {
  JsonDocument d;
  d["version"] = BRUECKE_VERSION;
  d["rohling"] = sbStatus;
  d["frei_kb"] = ESP.getFreeHeap() / 1024;
  JsonArray a = d["geraete"].to<JsonArray>();
  for (int i = 0; i < MAX_G; i++) {
    if (!(istBambu(i) || istMoonraker(i))) continue;
    JsonObject it = a.add<JsonObject>();
    it["nummer"] = cfg.g[i].nummer;
    it["name"] = cfg.g[i].name;
    it["quelle"] = cfg.g[i].typ;
    if (istBambu(i)) bambuEintrag(i, it);
    else moonrakerEintrag(i, it);
    if (istBambu(i) && live[i].bildGeprueft) {
      JsonObject k = it["kamera"].to<JsonObject>();
      k["bild_kb"] = live[i].bildLen / 1024;
      if (live[i].bild) k["bild_vor_s"] = (millis() - live[i].bildZeit) / 1000;
      k["an_rohling"] = live[i].bildGemeldet > 0;
      if (live[i].bildFehler.length()) k["fehler"] = live[i].bildFehler;
    }
  }
  d["psram_kb"] = ESP.getFreePsram() / 1024;
  String s;
  serializeJson(d, s);
  server.send(200, "application/json", s);
}

void seiteBild() {
  int i = server.arg("g").toInt();
  if (i < 0 || i >= MAX_G || !live[i].bild) {
    server.send(404, "text/plain", "Noch kein Bild");
    return;
  }
  server.sendHeader("Cache-Control", "no-store");
  server.send_P(200, "image/jpeg", (PGM_P)live[i].bild, live[i].bildLen);
}

bool updateErlaubt = false;
void updateEmpfang() {
  HTTPUpload &up = server.upload();
  if (up.status == UPLOAD_FILE_START) {
    updateErlaubt = !cfg.admin.length() || server.authenticate("admin", cfg.admin.c_str());
    if (!updateErlaubt) return;
    Serial.printf("Update: %s\n", up.filename.c_str());
    if (!Update.begin(UPDATE_SIZE_UNKNOWN)) Update.printError(Serial);
  } else if (up.status == UPLOAD_FILE_WRITE) {
    if (updateErlaubt && Update.write(up.buf, up.currentSize) != up.currentSize) Update.printError(Serial);
  } else if (up.status == UPLOAD_FILE_END) {
    if (updateErlaubt && !Update.end(true)) Update.printError(Serial);
  } else if (up.status == UPLOAD_FILE_ABORTED) {
    Update.abort();
  }
}

void updateFertig() {
  if (!darf()) return;
  if (Update.hasError() || !Update.isFinished()) {
    sendeSeite(F("<h1>Update fehlgeschlagen</h1><p>Die Datei passt nicht. Bitte <b>rohling_werkstatt_esp32-update.bin</b> für den richtigen Chip nehmen (nicht die Datei für das erste Aufspielen).</p><a class=\"btn sec\" href=\"/einstellungen\">Zurück</a>"));
    return;
  }
  sendeSeite(F("<h1>Update aufgespielt</h1><p>Der ESP32 startet neu. In einer halben Minute diese Seite neu laden.</p>"));
  delay(1500);
  ESP.restart();
}

void webStarten() {
  server.on("/", HTTP_GET, seiteStatus);
  server.on("/einstellungen", HTTP_GET, seiteEinstellungen);
  server.on("/speichern", HTTP_POST, seiteSpeichern);
  server.on("/zuruecksetzen", HTTP_POST, seiteZuruecksetzen);
  server.on("/status.json", HTTP_GET, seiteJson);
  server.on("/bild", HTTP_GET, seiteBild);
  server.on("/update", HTTP_POST, updateFertig, updateEmpfang);
  server.onNotFound([]() {  // Handy-Anmeldeseite im eigenen WLAN: alles auf die Einstellungen lenken
    if (apAktiv) {
      server.sendHeader("Location", String("http://") + WiFi.softAPIP().toString() + "/einstellungen", true);
      server.send(302, "text/plain", "");
    } else server.send(404, "text/plain", "Nicht gefunden");
  });
  server.begin();
}

void apStarten() {
  if (apAktiv) return;
  WiFi.mode(cfg.ssid.length() ? WIFI_AP_STA : WIFI_AP);
  WiFi.softAP(apName.c_str(), AP_PASSWORT);
  dns.start(53, "*", WiFi.softAPIP());
  apAktiv = true;
  Serial.printf("Eigenes WLAN offen: %s (Passwort %s), Seite: http://%s\n", apName.c_str(), AP_PASSWORT, WiFi.softAPIP().toString().c_str());
}

void apStoppen() {
  if (!apAktiv) return;
  dns.stop();
  WiFi.softAPdisconnect(true);
  WiFi.mode(WIFI_STA);
  apAktiv = false;
  Serial.println("Eigenes WLAN geschlossen, im Werkstatt-WLAN.");
}

// ---------- Start und Hauptschleife ----------
uint32_t letzteMoonraker = 0, wlanWegSeit = 0, tasteSeit = 0;
bool mdnsAn = false;

void setup() {
  Serial.begin(115200);
  delay(300);
  Serial.println("\nRohling Werkstatt-Brücke (ESP32) " BRUECKE_VERSION);
  if (psramFound()) Serial.printf("PSRAM: %u KB, Kamerabilder möglich\n", (unsigned)(ESP.getPsramSize() / 1024));
  else Serial.println("Kein PSRAM: nur Zustand, keine Kamerabilder");
  pinMode(BOOT_TASTE, INPUT_PULLUP);
  ladeEinstellungen();
  bauBambuFilter();
  uint32_t mac = (uint32_t)ESP.getEfuseMac();
  char suffix[8];
  snprintf(suffix, sizeof suffix, "%04X", (unsigned)((mac >> 16) & 0xFFFF));
  apName = String("Rohling-Werkstatt-") + suffix;
  WiFi.persistent(false);
  WiFi.setHostname(HOSTNAME);
  if (cfg.ssid.length()) {
    WiFi.mode(WIFI_STA);
    WiFi.setAutoReconnect(true);
    WiFi.begin(cfg.ssid.c_str(), cfg.wpass.c_str());
    Serial.printf("Verbinde mit WLAN „%s“ ...\n", cfg.ssid.c_str());
    uint32_t t = millis();
    while (WiFi.status() != WL_CONNECTED && millis() - t < 30000) delay(250);
  }
  if (WiFi.status() == WL_CONNECTED) {
    WiFi.setSleep(false);
    Serial.printf("Im WLAN. Seite: http://%s.local oder http://%s\n", HOSTNAME, WiFi.localIP().toString().c_str());
  } else {
    if (cfg.ssid.length()) Serial.println("WLAN nicht erreicht. Eigenes WLAN wird geöffnet, die Verbindung wird weiter versucht.");
    apStarten();
  }
  webStarten();
}

void bootTastePruefen() {  // 10 s gedrückt: alle Einstellungen löschen
  if (digitalRead(BOOT_TASTE) != LOW) {
    tasteSeit = 0;
    return;
  }
  if (!tasteSeit) tasteSeit = millis();
  if (millis() - tasteSeit > 10000) {
    Serial.println("BOOT-Taste 10 s gehalten: Einstellungen werden gelöscht.");
    loescheEinstellungen();
    delay(500);
    ESP.restart();
  }
}

void loop() {
  bootTastePruefen();
  if (apAktiv) dns.processNextRequest();
  server.handleClient();

  bool online = WiFi.status() == WL_CONNECTED;
  if (online) {
    wlanWegSeit = 0;
    if (!mdnsAn && MDNS.begin(HOSTNAME)) {
      MDNS.addService("http", "tcp", 80);
      mdnsAn = true;
    }
    if (apAktiv && millis() > 120000) apStoppen();  // nach erfolgreicher Verbindung das eigene WLAN schließen
  } else if (cfg.ssid.length()) {
    if (!wlanWegSeit) wlanWegSeit = millis();
    if (millis() - wlanWegSeit > 60000) apStarten();  // eine Minute kein WLAN: Einstellungen wieder erreichbar machen
  }

  for (int i = 0; i < MAX_G; i++) {
    bambuPflege(i);
    server.handleClient();
  }
  if (online && millis() - letzteMoonraker > MOONRAKER_MS) {
    letzteMoonraker = millis();
    for (int i = 0; i < MAX_G; i++)
      if (istMoonraker(i)) moonrakerAbfragen(i);
  }
  if (online && millis() - sbLetzteMeldung > MELDEN_MS) anRohlingMelden();
  if (online) kameraPflege();
  delay(5);
}
