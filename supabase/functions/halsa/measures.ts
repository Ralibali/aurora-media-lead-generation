// Hälsa: the measurements an iPhone and a watch can send, shared by the server, the app and the tests.
// `names` are the ones Health Auto Export writes. A measurement without a row here is kept under its own name.
// It imports nothing.

export const GROUPS = {
  night: "När du sover", heart: "Hjärta och kondition", move: "Rörelse", life: "Vardag", body: "Kropp", alert: "Varningar från klockan",
} as const;
export interface Measure {
  key: string;
  label: string;
  unit: string;
  decimals: number;
  group: keyof typeof GROUPS;
  names: string[];
  /** Readings from one day are added up. All others are averaged. */
  sum: boolean;
}

const row = (sum: boolean) => (group: Measure["group"], key: string, label: string, unit: string, decimals: number, ...names: string[]): Measure =>
  ({ key, label, unit, decimals, group, names, sum });
const level = row(false), total = row(true);

export const MEASURES: Measure[] = [
  level("night", "hrv", "Hjärtats variation (HRV)", "ms", 0, "heart_rate_variability", "heart_rate_variability_sdnn"),
  level("night", "breaths", "Andning", "andetag/min", 1, "respiratory_rate"),
  level("night", "wrist", "Handledens temperatur", "°C", 1, "apple_sleeping_wrist_temperature", "sleeping_wrist_temperature", "wrist_temperature"),
  level("night", "oxygen", "Syrenivå i blodet", "%", 0, "blood_oxygen_saturation", "oxygen_saturation", "blood_oxygen"),
  level("night", "disturbances", "Andningsstörningar", "", 1, "breathing_disturbances", "sleeping_breathing_disturbances", "apple_sleeping_breathing_disturbances"),
  level("heart", "pulse", "Puls i snitt", "slag/min", 0, "heart_rate"),
  level("heart", "pulseLow", "Lägsta puls", "slag/min", 0, "heart_rate_min"),
  level("heart", "pulseHigh", "Högsta puls", "slag/min", 0, "heart_rate_max"),
  level("heart", "walkPulse", "Puls när du går", "slag/min", 0, "walking_heart_rate_average", "walking_average_heart_rate", "walking_heart_rate"),
  level("heart", "recovery", "Pulsen sjunker efter pass", "slag/min", 0, "cardio_recovery", "heart_rate_recovery", "heart_rate_recovery_one_minute"),
  level("heart", "fitness", "Kondition (VO₂ max)", "ml/kg/min", 1, "vo2_max", "vo2max", "cardio_fitness"),
  level("heart", "systolic", "Blodtryck, övre", "mmHg", 0, "blood_pressure_systolic"),
  level("heart", "diastolic", "Blodtryck, undre", "mmHg", 0, "blood_pressure_diastolic"),
  total("move", "stand", "Timmar då du rest dig", "h", 0, "apple_stand_hour", "apple_stand_hours"),
  total("move", "standTime", "Tid på fötterna", "min", 0, "apple_stand_time"),
  total("move", "floors", "Våningar", "", 0, "flights_climbed"),
  total("move", "cycling", "Cykling", "km", 1, "cycling_distance", "distance_cycling"),
  level("move", "effort", "Ansträngning", "kcal/kg/h", 1, "physical_effort"),
  level("move", "walkSpeed", "Gångfart", "km/h", 1, "walking_speed"),
  level("move", "stepLength", "Steglängd", "cm", 0, "walking_step_length"),
  level("move", "asymmetry", "Ojämn gång", "%", 0, "walking_asymmetry_percentage"),
  total("move", "basal", "Energi i vila", "kcal", 0, "basal_energy_burned", "resting_energy", "basal_energy"),
  total("life", "daylight", "Tid i dagsljus", "min", 0, "time_in_daylight"),
  total("life", "calm", "Medveten närvaro", "min", 0, "mindful_minutes", "mindfulness_session", "mindful_session", "mindfulness"),
  level("life", "noise", "Ljud omkring dig", "dB", 0, "environmental_audio_exposure", "environmental_sound_levels"),
  level("life", "headphones", "Ljud i hörlurar", "dB", 0, "headphone_audio_exposure", "headphone_audio_levels"),
  level("body", "bodyFat", "Kroppsfett", "%", 1, "body_fat_percentage"),
  level("body", "lean", "Fettfri vikt", "kg", 1, "lean_body_mass"),
  level("body", "bmi", "BMI", "", 1, "body_mass_index"),
  level("body", "waist", "Midja", "cm", 0, "waist_circumference"),
  level("body", "temperature", "Kroppstemperatur", "°C", 1, "body_temperature"),
  total("alert", "highPulse", "Hög puls i vila", "gånger", 0, "high_heart_rate_notification", "high_heart_rate_event"),
  total("alert", "lowPulse", "Låg puls", "gånger", 0, "low_heart_rate_notification", "low_heart_rate_event"),
  total("alert", "irregular", "Oregelbunden rytm", "gånger", 0, "irregular_heart_rhythm_notification", "irregular_rhythm_notification", "irregular_heart_rate_notification", "irregular_heart_rhythm_event"),
];
export const BY_NAME = new Map(MEASURES.flatMap(measure => [measure.key, ...measure.names].map(name => [name, measure] as const)));

/** Kept for every day in the overview, so that a day can be compared with what is usual. */
const HISTORY = ["hrv", "breaths", "wrist", "oxygen", "pulse", "walkPulse", "fitness", "stand", "daylight", "calm", "highPulse", "lowPulse", "irregular"] as const;
export type VitalKey = (typeof HISTORY)[number];
export type Vitals = Partial<Record<VitalKey, number>>;
export function vitalsOf(more: Record<string, number> | null | undefined): Vitals | undefined {
  const found = HISTORY.flatMap(key => typeof more?.[key] === "number" ? [[key, more[key]] as const] : []);
  return found.length ? Object.fromEntries(found) : undefined;
}

const FACTORS: Record<string, Record<string, number>> = {
  min: { h: 60, hr: 60, hrs: 60, hour: 60, hours: 60, s: 1 / 60, sec: 1 / 60, seconds: 1 / 60 },
  km: { mi: 1.609344, mile: 1.609344, miles: 1.609344, m: 0.001 },
  kcal: { kj: 1 / 4.184 },
  kg: { lb: 0.45359237, lbs: 0.45359237, g: 0.001 },
  cm: { m: 100, mm: 0.1, in: 2.54, ft: 30.48 },
  "km/h": { "mi/hr": 1.609344, "mi/h": 1.609344, mph: 1.609344, "m/s": 3.6 },
};
/** The phone sends the owner's own units. */
export function convert(value: number, from: unknown, to: string): number {
  const unit = String(from ?? "").toLowerCase().replace(/[\s.]/g, "");
  if (to === "°C") return /f$/.test(unit) ? (value - 32) * 5 / 9 : value;
  return value * (FACTORS[to]?.[unit] ?? 1);
}
