// @vitest-environment node
import { describe, expect, it } from "vitest";
import { efforts, halfNight, momentOf, onRightDay, parseLog, plainUnits, wholeNight } from "./activities";

const morning = new Date("2027-01-12T09:30:00");
const read = (line: string) => parseLog(line, {}, 80, morning);
const short = (line: string) => read(line)?.map(({ kind, body }) => `${kind} ${body.title ?? ""} ${body.minutes ?? body.items?.[0].grams ?? body.ml ?? body.kg}`.replace(/ +/g, " ")) ?? null;

describe("one line for food, activity and sleep", () => {
  it.each([
    ["30 min promenad", ["workout Promenad 30"]],
    ["Promenad 40", ["workout Promenad 40"]],
    ["i kväll körde jag ett pass styrka 1 h 15 min", ["workout Styrketräning 75"]],
    ["en timme och 20 minuter gym", ["workout Styrketräning 80"]],
    ["en och en halv timme innebandy", ["workout Innebandy 90"]],
    ["tre kvart yoga", ["workout Yoga 45"]],
    ["en halvtimmes promenad efter jobbet", ["workout Promenad 30"]],
    ["gick ut med hunden 25 min", ["workout Promenad 25"]],
    ["agility 45 min", ["workout Hundträning 45"]],
    ["lagade mat 40 min", ["workout Matlagning 40"]],
    ["fotbollsmatch 90 min", ["workout Fotboll 90"]],
    ["trädgårdsarbete 2 h", ["workout Arbete i trädgården 120"]],
    ["cykeltur 45 min", ["workout Cykling 45"]],
    ["två ägg och en halvtimme promenad", ["food Kokt ägg 110", "workout Promenad 30"]],
    ["2 bananer, 1 dl havregryn och 20 min yoga", ["food Banan 230", "food Havregryn 35", "workout Yoga 20"]],
    ["drack 5 dl vatten sen sprang jag 25 min", ["drink Vatten 500", "workout Löpning 25"]],
    ["sov 23-06", ["sleep 420"]],
    ["sovit 6,5 timmar", ["sleep 390"]],
    ["tog en tupplur 20 min", ["sleep Tupplur 20"]],
    ["vägde 80,4 kg idag", ["weight 80.4"]],
    ["fyra godisbitar lösgodis och en portion laxlasagne", ["food Lösgodis 32", "food Laxlasagne 310"]],
  ])("reads %s", (line, rows) => expect(short(line)).toEqual(rows));

  it("keeps the owner's own words for what it does not know", () => {
    expect(short("40 min kubb")).toEqual(["workout Kubb 40"]);
    expect(short("Kubb i 40 minuter")).toEqual(["workout Kubb 40"]);
    // Medium effort until the owner says something else.
    expect(read("40 min kubb")![0].body).toMatchObject({ met: 4, kcal: 160 });
    expect(efforts("Kubb", 4)).toEqual([2.5, 4, 6]);
  });

  it.each([
    "jobbade 8 timmar", "satt i möte 2 h", "ingen träning", "ska springa 5 km imorgon", "åt lunch 30 min efter promenaden", "30 min efter promenaden", "gröt 10 min i micron",
    "löpning 5", "jag sprang 6x400 m", "gick 10000 steg", "box sallad", "fiskesoppa", "jaktgryta", "hockeypulver", "gick ner 1 kg", "45 min", "hej", "", "gick upp 2 kg", "gick upp 3 trappor", "sov 6 till 7 timmar", "vaknade 03 och somnade om 04 och vaknade 07", "la mig sent", "la upp en bild", "gick",
  ])("hands over what it cannot be sure of: %s", line => expect(read(line)).toBeNull());

  it.each([
    ["gick och la mig 21 och vaknade 07", "21:00", "07:00", 600],
    ["Gick och la mig 21 och vaknade 07.", "21:00", "07:00", 600],
    ["lade mig kl 22.30, gick upp 06", "22:30", "06:00", 450],
    ["la mig 2130 steg upp 0545", "21:30", "05:45", 495],
    ["la mig 22 gick upp 05", "22:00", "05:00", 420],
    ["somnade runt 23 och vaknade strax före 6", "23:00", "06:00", 420],
    ["vaknade 07, la mig 21 igår", "21:00", "07:00", 600],
    ["sov mellan 21 och 07", "21:00", "07:00", 600],
    ["var uppe till 02 och vaknade 09", "02:00", "09:00", 420],
    // Nine to seven is an evening and a morning. Eight to three in the afternoon follows a night shift.
    ["la mig nio och vaknade sju", "21:00", "07:00", 600],
    ["la mig halv tio igår kväll och vaknade kvart över sex i morse", "21:30", "06:15", 525],
    ["la mig vid 8 och vaknade 15", "08:00", "15:00", 420],
  ])("understands the night in %s", (line, from, to, minutes) => expect(read(line)).toMatchObject([{ kind: "sleep", time: to, body: { from, to, minutes } }]));

  it("takes the night, the food and the activity from the same sentence", () => {
    expect(short("Gick och la mig 21 och vaknade 07, åt gröt och drack kaffe")).toEqual(["sleep 600", "food Havregrynsgröt 250", "drink Kaffe 200"]);
    expect(short("La mig 21 och vaknade 07. Åt två ägg och gick 30 min")).toEqual(["sleep 600", "food Kokt ägg 110", "workout Promenad 30"]);
    expect(short("la mig 15 och vaknade 16:30")).toEqual(["sleep Tupplur 90"]);
    expect(short("gick och handlade 30 min")).toEqual(["workout Handling 30"]);
  });

  it("ticks a step from the year plan in the owner's own words", () => {
    const steps = [{ id: "read1", title: "Läs 20 min", small: "Läs en sida" }, { id: "call1", title: "Ring en vän", small: "Skicka ett kort hej" }, { id: "love1", title: "Gör något för er två" }, { id: "plan1", title: "Skriv ner nästa steg" }];
    const say = (line: string) => parseLog(line, {}, 80, morning, steps)?.map(({ kind, body }) => body.task ?? kind) ?? null;
    expect(say("läste 20 min")).toEqual(["read1"]);
    expect(say("Läst en stund och ringde Lisa")).toEqual(["read1", "call1"]);
    expect(say("skickade ett hej")).toEqual(["call1"]);
    expect(say("skrev ner nästa steg")).toEqual(["plan1"]);
    expect(say("åt två ägg, läste en kvart och gick 30 min")).toEqual(["food", "read1", "workout"]);
    // What means something else, or has not happened, is never a step.
    expect(say("gjorde läxor")).toBeNull();
    expect(say("ska läsa ikväll")).toBeNull();
    expect(say("läste inte")).toBeNull();
    expect(short("löpning 30 min")).toEqual(["workout Löpning 30"]);
    expect(read("läste 20 min")).toBeNull();
  });

  it("keeps half a night until the other half comes, on the right day", () => {
    const evening = new Date("2027-01-11T21:50:00"), bed = halfNight("lägger mig nu", evening)!;
    expect(bed).toEqual({ side: "bed", at: 21 * 60 + 50 });
    const wake = halfNight("vaknade 06:30", morning)!;
    expect(wholeNight(momentOf(bed, evening), momentOf(wake, morning))).toMatchObject({ body: { from: "21:50", to: "06:30", minutes: 520 } });
    // Written just before, and long after.
    expect(momentOf(halfNight("la mig 22", evening)!, evening)).toBe(+new Date("2027-01-11T22:00:00"));
    expect(momentOf(halfNight("la mig 22", morning)!, morning)).toBe(+new Date("2027-01-11T22:00:00"));
    expect(halfNight("la mig 21 och vaknade 07", morning)).toBeNull();
    expect(halfNight("två ägg", morning)).toBeNull();
  });

  it("puts a clock time that lies ahead on the day before", () => {
    const late = new Date("2027-01-12T00:55:00"), rows = parseLog("gick och la mig 21 och vaknade 07", {}, 80, late)!;
    expect(onRightDay(rows, late)).toMatchObject([{ daysAgo: 1 }]);
    expect(onRightDay(rows, morning)).toEqual(rows);
    expect(onRightDay(parseLog("30 min promenad", {}, 80, late)!, late)[0].daysAgo).toBeUndefined();
  });

  it("takes effort, distance and time from the words", () => {
    expect(read("lugn löprunda 30 min")![0].body.met).toBe(7);
    expect(read("skottade snö 40 min hårt")![0].body.met).toBe(7.5);
    // 10 km an hour, by ACSM's equation for running.
    expect(read("sprang 5 km på 30 min")![0].body).toMatchObject({ km: 5, met: 10.5, kcal: 380 });
    expect(read("gick 3 km igår")![0]).toMatchObject({ daysAgo: 1, body: { km: 3, minutes: 36, note: "Räknat på 36 minuter." } });
    expect(read("löpning 17:00-17:45")![0]).toMatchObject({ time: "17:00", body: { minutes: 45 } });
    expect(read("gymmet")![0].body).toMatchObject({ minutes: 45, note: expect.stringContaining("Ändra") });
    expect(plainUnits("2 mil, 800 m och en timme")).toBe("20 km, 0.8 km och 60 min");
  });
});
