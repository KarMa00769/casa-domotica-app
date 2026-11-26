// Casa Domótica — firmware de la placa de E/S (ESP32 DevKit V1 / WROOM-32)
//
// Protocolo: JSON por líneas a 115200 baudios sobre el USB (UART0).
// El cerebro (laptop o Raspberry Pi) envía comandos y recibe estados y eventos.
//
// Este firmware NO habla con Azure. Su única responsabilidad es la E/S física
// y confirmar con un ack real lo que efectivamente aplicó.

#include <Arduino.h>
#include <ArduinoJson.h>
#include <DHT.h>
#include <Adafruit_Fingerprint.h>
#include <Preferences.h>
#include <esp_system.h>

namespace {

// ---------------------------------------------------------------- hardware

// D25 quedó dañado durante el montaje; la luz va por D33.
constexpr uint8_t PIN_LIGHT   = 33;  // LED / MOSFET
constexpr uint8_t PIN_PIR     = 27;  // HC-SR501
constexpr uint8_t PIN_LDR     = 34;  // ADC1, solo entrada
constexpr uint8_t PIN_DHT     = 26;  // DHT11 data
constexpr uint8_t PIN_SERVO   = 13;  // servo de la puerta
constexpr uint8_t PIN_BUTTON  = 32;  // enrolamiento (INPUT_PULLUP)
constexpr uint8_t PIN_STATUS  = 2;   // LED de estado integrado

constexpr int8_t FP_RX = 16;         // R307 TX -> GPIO16 (con divisor)
constexpr int8_t FP_TX = 17;         // GPIO17 -> R307 RX

constexpr uint8_t LEDC_LIGHT = 0;
constexpr uint8_t LEDC_SERVO = 1;

constexpr uint16_t SERVO_CLOSED_US = 500;
constexpr uint16_t SERVO_OPEN_US   = 1500;
constexpr uint16_t SERVO_PERIOD_US = 20000;

// ---------------------------------------------------------------- estado

constexpr size_t RX_LINE_MAX = 192;
constexpr uint8_t DEDUPE_SLOTS = 8;
constexpr unsigned long STATUS_PERIOD_MS = 5000;
constexpr unsigned long DHT_PERIOD_MS = 60000;
constexpr unsigned long LINK_TIMEOUT_MS = 15000;
constexpr unsigned long MOTION_DEBOUNCE_MS = 2000;
constexpr unsigned long ENROLL_HOLD_MS = 3000;

char line[RX_LINE_MAX];
size_t lineLen = 0;
bool lineOverflow = false;

struct SeenCommand {
  uint32_t id;
  uint32_t payload;
};

SeenCommand seen[DEDUPE_SLOTS] = {};
uint8_t seenIndex = 0;

volatile bool motionFlag = false;
bool lightOn = false;
char securityMode[12] = "disarmed";

unsigned long lastHostMs = 0;
unsigned long lastMotionMs = 0;
unsigned long lastDhtMs = 0;
unsigned long lastStatusMs = 0;
unsigned long lastFingerMs = 0;
unsigned long doorCloseAt = 0;
bool doorTimed = false;
bool linkLost = false;
bool buttonDown = false;
unsigned long buttonDownAt = 0;

float temperature = NAN;
float humidity = NAN;
bool fingerprintReady = false;
uint16_t templateCount = 0;

HardwareSerial fpSerial(2);
Adafruit_Fingerprint finger(&fpSerial);
DHT dht(PIN_DHT, DHT11);
Preferences prefs;
uint16_t servoOpenUs = SERVO_OPEN_US;
uint16_t servoClosedUs = SERVO_CLOSED_US;

// ---------------------------------------------------------------- salida

void emit(JsonDocument& doc) {
  char out[320];
  size_t n = serializeJson(doc, out, sizeof(out));
  if (n == 0 || n >= sizeof(out)) return;
  Serial.write(reinterpret_cast<const uint8_t*>(out), n);
  Serial.write('\n');
}

void emitError(const char* id, const char* code) {
  JsonDocument doc;
  doc["t"] = "err";
  if (id && *id) doc["id"] = id;
  doc["code"] = code;
  emit(doc);
}

// ---------------------------------------------------------------- utilidades

uint32_t hashId(const char* text) {
  uint32_t h = 2166136261u;
  while (*text) {
    h ^= static_cast<uint8_t>(*text++);
    h *= 16777619u;
  }
  return h ? h : 1u;
}

bool lookupSeen(const char* id, const char* payload, bool& samePayload) {
  const uint32_t idHash = hashId(id);
  const uint32_t payloadHash = hashId(payload);
  for (uint8_t i = 0; i < DEDUPE_SLOTS; ++i) {
    if (seen[i].id == idHash) {
      samePayload = seen[i].payload == payloadHash;
      return true;
    }
  }
  return false;
}

void remember(const char* id, const char* payload) {
  seen[seenIndex].id = hashId(id);
  seen[seenIndex].payload = hashId(payload);
  seenIndex = static_cast<uint8_t>((seenIndex + 1) % DEDUPE_SLOTS);
}

uint32_t microsToDuty(uint16_t us) {
  const uint32_t maxDuty = (1u << 16) - 1u;
  return static_cast<uint32_t>((static_cast<uint64_t>(us) * maxDuty) / SERVO_PERIOD_US);
}

void servoWriteUs(uint16_t us) { ledcWrite(LEDC_SERVO, microsToDuty(us)); }

void setLight(bool on) {
  lightOn = on;
  ledcWrite(LEDC_LIGHT, on ? 255 : 0);
  digitalWrite(PIN_STATUS, on ? HIGH : LOW);
}

void setDoor(bool open) {
  servoWriteUs(open ? servoOpenUs : servoClosedUs);
}

void IRAM_ATTR onPir() { motionFlag = true; }

uint8_t readLightPercent() {
  // Divisor: LDR a 3.3 V y resistencia a GND. Más luz -> lectura mayor.
  int raw = analogRead(PIN_LDR);
  if (raw < 0) raw = 0;
  long percent = (static_cast<long>(raw) * 100) / 4095;
  if (percent < 0) percent = 0;
  if (percent > 100) percent = 100;
  return static_cast<uint8_t>(percent);
}

void readDhtNow() {
  const float t = dht.readTemperature();
  const float h = dht.readHumidity();
  const bool ok = !isnan(t) && !isnan(h);
  JsonDocument doc;
  doc["t"] = "ev";
  doc["k"] = "dht";
  doc["ok"] = ok ? 1 : 0;
  if (!isnan(t)) doc["t_c"] = roundf(t * 10.0f) / 10.0f;
  if (!isnan(h)) doc["rh"] = roundf(h);
  emit(doc);
  if (ok) {
    temperature = t;
    humidity = h;
    lastDhtMs = millis();
  }
}

void emitStatus() {
  JsonDocument doc;
  doc["t"] = "st";
  doc["light"] = lightOn ? 1 : 0;
  doc["ldr"] = readLightPercent();
  doc["motion"] = motionFlag ? 1 : 0;
  doc["pir"] = digitalRead(PIN_PIR) ? 1 : 0;
  doc["mode"] = securityMode;
  doc["door"] = doorTimed ? 1 : 0;
  doc["up"] = millis();
  if (isnan(temperature)) doc["t_c"] = nullptr; else doc["t_c"] = roundf(temperature * 10.0f) / 10.0f;
  if (isnan(humidity)) doc["rh"] = nullptr; else doc["rh"] = roundf(humidity);
  doc["fp"] = fingerprintReady ? 1 : 0;
  doc["tpl"] = templateCount;
  emit(doc);
}

// ---------------------------------------------------------------- huella

uint16_t nextTemplateSlot() {
  uint16_t used = finger.templateCount;
  if (used >= 120) return 0;
  return static_cast<uint16_t>(used + 1);
}

void emitEnrollEvent(bool ok, uint16_t slot) {
  JsonDocument doc;
  doc["t"] = "ev";
  doc["k"] = "enroll";
  doc["v"] = ok ? 1 : 0;
  doc["tpl"] = slot;
  emit(doc);
}

void enrollFingerprint() {
  if (!fingerprintReady) { emitEnrollEvent(false, 0); return; }
  const uint16_t slot = nextTemplateSlot();
  if (slot == 0) { emitEnrollEvent(false, 0); return; }

  emitEnrollEvent(false, slot);  // aviso de inicio
  unsigned long deadline = millis() + 15000;
  while (millis() < deadline) {
    if (finger.getImage() == FINGERPRINT_OK) break;
    delay(50);
  }
  if (finger.image2Tz(1) != FINGERPRINT_OK) { emitEnrollEvent(false, slot); return; }

  deadline = millis() + 15000;
  bool second = false;
  delay(1500);
  while (millis() < deadline) {
    if (finger.getImage() == FINGERPRINT_OK) { second = true; break; }
    delay(50);
  }
  if (!second || finger.image2Tz(2) != FINGERPRINT_OK) { emitEnrollEvent(false, slot); return; }
  if (finger.createModel() != FINGERPRINT_OK) { emitEnrollEvent(false, slot); return; }
  if (finger.storeModel(slot) != FINGERPRINT_OK) { emitEnrollEvent(false, slot); return; }

  finger.getTemplateCount();
  templateCount = finger.templateCount;
  emitEnrollEvent(true, slot);
}

void scanFingerprint() {
  if (!fingerprintReady) return;
  if (finger.getImage() != FINGERPRINT_OK) return;
  if (finger.image2Tz() != FINGERPRINT_OK) return;
  if (finger.fingerSearch() != FINGERPRINT_OK) return;

  JsonDocument doc;
  doc["t"] = "ev";
  doc["k"] = "finger";
  doc["ok"] = 1;
  doc["tpl"] = finger.fingerID;
  doc["conf"] = finger.confidence;
  emit(doc);
}

// ---------------------------------------------------------------- autotest

void selftestEvent(const char* step, bool ok) {
  JsonDocument doc;
  doc["t"] = "ev";
  doc["k"] = "selftest";
  doc["step"] = step;
  doc["ok"] = ok ? 1 : 0;
  emit(doc);
}

void runSelftest() {
  {
    JsonDocument doc;
    doc["t"] = "ev";
    doc["k"] = "selftest";
    doc["step"] = "start";
    doc["ok"] = 1;
    doc["fw"] = "1.0.0";
    emit(doc);
  }

  {
    JsonDocument doc;
    doc["t"] = "ev";
    doc["k"] = "selftest";
    doc["step"] = "ldr";
    doc["ok"] = 1;
    doc["v"] = readLightPercent();
    doc["raw"] = analogRead(PIN_LDR);
    emit(doc);
  }

  const float t = dht.readTemperature();
  const float h = dht.readHumidity();
  {
    JsonDocument doc;
    doc["t"] = "ev";
    doc["k"] = "selftest";
    doc["step"] = "dht";
    doc["ok"] = (!isnan(t) && !isnan(h)) ? 1 : 0;
    if (!isnan(t)) doc["t_c"] = roundf(t * 10.0f) / 10.0f;
    if (!isnan(h)) doc["rh"] = roundf(h);
    emit(doc);
    if (!isnan(t) && !isnan(h)) { temperature = t; humidity = h; }
  }

  {
    JsonDocument doc;
    doc["t"] = "ev";
    doc["k"] = "selftest";
    doc["step"] = "pir";
    doc["ok"] = 1;
    doc["v"] = digitalRead(PIN_PIR) ? 1 : 0;
    emit(doc);
  }

  {
    JsonDocument doc;
    doc["t"] = "ev";
    doc["k"] = "selftest";
    doc["step"] = "fp";
    doc["ok"] = fingerprintReady ? 1 : 0;
    doc["tpl"] = templateCount;
    emit(doc);
  }

  setDoor(true);
  delay(700);
  setDoor(false);
  selftestEvent("servo", true);

  // Dos pulsos visibles para que se pueda confirmar a simple vista.
  for (int i = 0; i < 2; ++i) {
    setLight(true);
    delay(500);
    setLight(false);
    delay(350);
  }
  selftestEvent("led", true);

  selftestEvent("done", true);
}

// ---------------------------------------------------------------- comandos

void handleCommand(JsonDocument& doc) {
  const char* id = doc["id"] | "";
  const char* action = doc["a"] | "";
  if (!*id) { emitError(id, "missingId"); return; }
  if (!*action) { emitError(id, "missingAction"); return; }

  if (strcmp(action, "cal") == 0) {
    const bool reset = doc["reset"] | false;
    long open = doc["open"] | static_cast<long>(servoOpenUs);
    long closed = doc["closed"] | static_cast<long>(servoClosedUs);
    if (reset) { open = SERVO_OPEN_US; closed = SERVO_CLOSED_US; }
    if (open < 400 || open > 2500 || closed < 400 || closed > 2500) {
      emitError(id, "badPayload");
      return;
    }
    servoOpenUs = static_cast<uint16_t>(open);
    servoClosedUs = static_cast<uint16_t>(closed);
    prefs.putUShort("open", servoOpenUs);
    prefs.putUShort("closed", servoClosedUs);
    setDoor(false);
    JsonDocument ack;
    ack["t"] = "ack";
    ack["id"] = id;
    ack["ok"] = true;
    ack["open"] = servoOpenUs;
    ack["closed"] = servoClosedUs;
    emit(ack);
    return;
  }

  char signature[32] = {0};
  long doorMs = 0;

  if (strcmp(action, "light") == 0) {
    if (!doc["v"].is<bool>()) { emitError(id, "badPayload"); return; }
    snprintf(signature, sizeof(signature), "light:%d", doc["v"].as<bool>() ? 1 : 0);
  } else if (strcmp(action, "door") == 0) {
    doorMs = doc["ms"] | 0L;
    if (doorMs < 100) doorMs = 100;
    if (doorMs > 3000) doorMs = 3000;
    snprintf(signature, sizeof(signature), "door:%ld", doorMs);
  } else if (strcmp(action, "mode") == 0) {
    const char* mode = doc["v"] | "";
    if (strcmp(mode, "armed") != 0 && strcmp(mode, "disarmed") != 0) { emitError(id, "badPayload"); return; }
    snprintf(signature, sizeof(signature), "mode:%s", mode);
  } else {
    emitError(id, "unknownAction");
    return;
  }

  bool samePayload = false;
  if (lookupSeen(id, signature, samePayload)) {
    if (!samePayload) { emitError(id, "duplicateChanged"); return; }
    // Reintento exacto: confirmar sin repetir el efecto.
    JsonDocument ack;
    ack["t"] = "ack";
    ack["id"] = id;
    ack["ok"] = true;
    ack["dup"] = 1;
    if (strcmp(action, "light") == 0) ack["light"] = lightOn ? 1 : 0;
    emit(ack);
    return;
  }

  remember(id, signature);

  if (strcmp(action, "light") == 0) {
    setLight(doc["v"].as<bool>());
    JsonDocument ack;
    ack["t"] = "ack";
    ack["id"] = id;
    ack["ok"] = true;
    ack["light"] = lightOn ? 1 : 0;
    emit(ack);
    return;
  }

  if (strcmp(action, "door") == 0) {
    setDoor(true);
    doorTimed = true;
    doorCloseAt = millis() + static_cast<unsigned long>(doorMs);
    JsonDocument ack;
    ack["t"] = "ack";
    ack["id"] = id;
    ack["ok"] = true;
    ack["ms"] = doorMs;
    emit(ack);
    return;
  }

  const char* mode = doc["v"] | "";
  strncpy(securityMode, mode, sizeof(securityMode) - 1);
  securityMode[sizeof(securityMode) - 1] = '\0';
  JsonDocument ack;
  ack["t"] = "ack";
  ack["id"] = id;
  ack["ok"] = true;
  ack["mode"] = securityMode;
  emit(ack);
}

void handleLine() {
  if (lineOverflow) { lineOverflow = false; lineLen = 0; emitError("", "lineTooLong"); return; }
  if (lineLen == 0) return;
  line[lineLen] = '\0';
  lineLen = 0;

  JsonDocument doc;
  const DeserializationError error = deserializeJson(doc, line);
  if (error) { emitError("", "badJson"); return; }

  const char* type = doc["t"] | "";
  lastHostMs = millis();
  linkLost = false;

  if (strcmp(type, "ping") == 0) {
    JsonDocument pong;
    pong["t"] = "pong";
    pong["ms"] = millis();
    emit(pong);
    return;
  }
  if (strcmp(type, "cmd") == 0) { handleCommand(doc); return; }
  if (strcmp(type, "enroll") == 0) { enrollFingerprint(); return; }
  if (strcmp(type, "selftest") == 0) { runSelftest(); return; }
  if (strcmp(type, "dht") == 0) { readDhtNow(); return; }
  if (strcmp(type, "status") == 0) { emitStatus(); return; }

  emitError(doc["id"] | "", "unknownType");
}

void readSerial() {
  while (Serial.available() > 0) {
    const char c = static_cast<char>(Serial.read());
    if (c == '\n') { handleLine(); continue; }
    if (c == '\r') continue;
    if (lineLen >= RX_LINE_MAX - 1) { lineOverflow = true; continue; }
    line[lineLen++] = c;
  }
}

}  // namespace

// ---------------------------------------------------------------- setup/loop

void setup() {
  Serial.begin(115200);
  Serial.setTimeout(50);
  Serial.printf("{\"t\":\"diag\",\"step\":0,\"reset\":%d}\n", static_cast<int>(esp_reset_reason()));

  ledcSetup(LEDC_LIGHT, 5000, 8);
  ledcAttachPin(PIN_LIGHT, LEDC_LIGHT);
  ledcWrite(LEDC_LIGHT, 0);

  prefs.begin("casa", false);
  servoOpenUs = prefs.getUShort("open", SERVO_OPEN_US);
  servoClosedUs = prefs.getUShort("closed", SERVO_CLOSED_US);
  if (servoOpenUs < 400 || servoOpenUs > 2500) servoOpenUs = SERVO_OPEN_US;
  if (servoClosedUs < 400 || servoClosedUs > 2500) servoClosedUs = SERVO_CLOSED_US;

  ledcSetup(LEDC_SERVO, 50, 16);
  ledcAttachPin(PIN_SERVO, LEDC_SERVO);
  servoWriteUs(servoClosedUs);
  Serial.println("{\"t\":\"diag\",\"step\":1}");

  pinMode(PIN_STATUS, OUTPUT);
  digitalWrite(PIN_STATUS, LOW);
  pinMode(PIN_PIR, INPUT);
  pinMode(PIN_BUTTON, INPUT_PULLUP);
  analogReadResolution(12);
  attachInterrupt(digitalPinToInterrupt(PIN_PIR), onPir, RISING);
  Serial.println("{\"t\":\"diag\",\"step\":2}");

  dht.begin();
  Serial.println("{\"t\":\"diag\",\"step\":3}");

  fpSerial.begin(57600, SERIAL_8N1, FP_RX, FP_TX);
  delay(200);
  if (finger.verifyPassword()) {
    fingerprintReady = true;
    finger.getTemplateCount();
    templateCount = finger.templateCount;
  }
  Serial.println("{\"t\":\"diag\",\"step\":4}");

  lastHostMs = millis();
  lastStatusMs = millis();
  lastDhtMs = millis() - DHT_PERIOD_MS;  // fuerza la primera lectura al arrancar

  JsonDocument ready;
  ready["t"] = "ready";
  ready["fw"] = "1.0.0";
  ready["board"] = "esp32-devkit-v1";
  ready["fp"] = fingerprintReady ? 1 : 0;
  ready["tpl"] = templateCount;
  ready["servo_open"] = servoOpenUs;
  ready["servo_closed"] = servoClosedUs;
  emit(ready);
}

void loop() {
  readSerial();

  const unsigned long now = millis();

  if (motionFlag && now - lastMotionMs > MOTION_DEBOUNCE_MS) {
    lastMotionMs = now;
    JsonDocument doc;
    doc["t"] = "ev";
    doc["k"] = "motion";
    doc["v"] = 1;
    doc["mode"] = securityMode;
    emit(doc);
    motionFlag = false;
  }

  if (doorTimed && static_cast<long>(now - doorCloseAt) >= 0) {
    doorTimed = false;
    setDoor(false);
  }

  if (now - lastDhtMs >= DHT_PERIOD_MS) {
    lastDhtMs = now;
    const float t = dht.readTemperature();
    const float h = dht.readHumidity();
    if (!isnan(t) && !isnan(h)) { temperature = t; humidity = h; }
  }

  if (now - lastStatusMs >= STATUS_PERIOD_MS) {
    lastStatusMs = now;
    emitStatus();
  }

  if (now - lastFingerMs >= 400) {
    lastFingerMs = now;
    scanFingerprint();
  }

  if (!linkLost && now - lastHostMs > LINK_TIMEOUT_MS) {
    linkLost = true;
    JsonDocument doc;
    doc["t"] = "ev";
    doc["k"] = "link";
    doc["v"] = 0;
    emit(doc);
  }

  const bool pressed = digitalRead(PIN_BUTTON) == LOW;
  if (pressed && !buttonDown) { buttonDown = true; buttonDownAt = now; }
  if (!pressed) { buttonDown = false; buttonDownAt = 0; }
  if (buttonDown && buttonDownAt && now - buttonDownAt >= ENROLL_HOLD_MS) {
    buttonDown = false;
    buttonDownAt = 0;
    enrollFingerprint();
  }
}
