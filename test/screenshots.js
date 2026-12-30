// Opens the app in Chromium at desk and phone sizes, clicks through every view and a mock exam for every level,
// saves screenshots to test/*.png (not committed), and exits with an error if the page logs any error.
// Run from the repo root: `npm run screenshots`.
const { chromium } = require("playwright");
(async () => {
  const browser = await chromium.launch();
  const errors = [];
  for (const [width, height, scheme, name] of [
    [1280, 900, "light", "desk"],
    [400, 860, "dark", "phone"],
  ]) {
    const page = await browser.newPage({ viewport: { width, height }, colorScheme: scheme });
    page.on("pageerror", (error) => errors.push(name + ": " + error.message));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(name + " console: " + message.text());
    });
    await page.goto("file://" + process.cwd() + "/index.html#daily");
    await page.waitForTimeout(800);
    // answer all 12
    for (let i = 0; i < 12; i++) {
      await page.click(".choices .choice >> nth=0");
      await page.click("#next-q");
    }
    await page.screenshot({ path: `test/${name}-daily.png`, fullPage: false });
    await page.goto("file://" + process.cwd() + "/index.html#exam");
    await page.waitForTimeout(400);
    await page.click("#mock-all");
    await page.waitForTimeout(1500);
    const exercises = await page.$$eval(".exercise", (x) => x.length);
    const svgs = await page.$$eval(".abc svg", (x) => x.length);
    console.log(
      name,
      "exercises",
      exercises,
      "svgs",
      svgs,
      "overflowX",
      await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
    );
    await page.screenshot({ path: `test/${name}-exam.png`, fullPage: false });
    await page.evaluate(() => document.querySelector("#item-A7").scrollIntoView());
    await page.waitForTimeout(200);
    await page.screenshot({ path: `test/${name}-a7.png` });
    await page.goto("file://" + process.cwd() + "/index.html#plan");
    await page.waitForTimeout(300);
    await page.screenshot({ path: `test/${name}-plan.png`, fullPage: true });
    // every level mock
    for (const level of ["SPC", "CAGO", "ChM", "FAGO"]) {
      await page.goto("file://" + process.cwd() + "/index.html#exam");
      await page.click("#knob-" + level);
      await page.waitForTimeout(200);
      await page.click("#mock-all");
      await page.waitForTimeout(900);
    }
  }
  console.log("errors", errors.slice(0, 20));
  await browser.close();
  if (errors.length) process.exit(1);
})();
