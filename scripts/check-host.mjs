/* auctoriseal.verifrax.net: what only this host can check about itself. */
export async function check({ page, ok, at, base }) {
  const titles = await page.evaluate(() => [...document.querySelectorAll(".register-item b")].map((b) => b.textContent));
  ok(`${at}: the authority object, the authority's object, both seals and the ledger event are listed`,
    ["AUTHORITY-0001-VERIFRAX", "authority-object-0001", "seal_9c1568bb9ef7423283ca56ecdb7dc278", "SEAL-0001", "evt_SEAL-0001"].every((t) => titles.includes(t)), titles.join(", "));
  await page.fill("#lookup", "corpiform-artifact-0005");
  const hits = await page.evaluate(() => [...document.querySelectorAll(".register-item b")].map((b) => b.textContent));
  ok(`${at}: searching by holder finds the seal issued to that holder`, hits.length === 1 && hits[0] === "seal_9c1568bb9ef7423283ca56ecdb7dc278", hits.join(", "));
  await page.evaluate(() => document.querySelector(".register-item").click());
  await page.waitForFunction(() => window.verifrax.result() !== null, null, { timeout: 15000 });
  const seal = await page.evaluate(() => ({ report: window.verifrax.result(), word: document.querySelector("#result .verdict-word").textContent, related: [...document.querySelectorAll('#result [data-part="related"] a')].map((a) => a.href), hash: location.hash }));
  ok(`${at}: an opened seal says its state, its holder and its scope`, seal.word === "ACTIVE" && seal.report.issued_to === "corpiform-artifact-0005" && seal.report.scope.includes("action:MAIL_DISPATCH"));
  ok(`${at}: the seal points to what ran under it, on the runtime host`, seal.related.includes("https://corpiform.verifrax.net/#id=execution-receipt-0001") && seal.hash === "#id=seal_9c1568bb9ef7423283ca56ecdb7dc278", JSON.stringify(seal.related));
  await page.goto(`${base}/#id=AUTHORITY-0001-VERIFRAX`, { waitUntil: "domcontentloaded" });
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => document.documentElement.dataset.ready === "true" && window.verifrax.result() !== null, null, { timeout: 90000 });
  const authority = await page.evaluate(() => window.verifrax.result());
  ok(`${at}: a record named in the address opens as it is`, authority.id === "AUTHORITY-0001-VERIFRAX" && authority.kind === "authority");
  ok(`${at}: the published authority object reproduces its published digest on this device`, authority.digest_reproduces === true && /^[0-9a-f]{64}$/.test(authority.digest), authority.digest);
  await page.goto(`${base}/#id=no-such-record`, { waitUntil: "domcontentloaded" });
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => document.documentElement.dataset.ready === "true", null, { timeout: 90000 });
  ok(`${at}: an id that is not published here is said to be absent, and nothing is shown as a record`, await page.evaluate(() => window.verifrax.result() === null && /No record named no-such-record/.test(document.getElementById("instrument-error").textContent)));
}
