// node contact.test.mjs [path to contact.js]: bad input never becomes a mail, good input becomes exactly one to ourselves.
import assert from "node:assert";
import { createRequire, registerHooks } from "node:module";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

const file = resolve(process.argv[2] ?? "api/contact.mjs");
// The same nodemailer the handler loads, but it writes the mail down instead of sending it.
const require = createRequire(file), nodemailer = require("nodemailer"), path = pathToFileURL(require.resolve("nodemailer")).href;
registerHooks({ resolve: (name, context, next) => (name === "nodemailer" ? { url: path, shortCircuit: true } : next(name, context)) });
assert.equal((await import("nodemailer")).default, nodemailer, "the stand-in must be in place, or the test would talk to IONOS");
const real = nodemailer.createTransport, mails = [];
let broken = false;
nodemailer.createTransport = () => ({ sendMail: async (mail) => {
  if (broken) throw new Error("no connection");
  const sent = await real({ streamTransport: true, buffer: true }).sendMail(mail);
  mails.push({ to: sent.envelope.to, raw: sent.message.toString() });
} });
const { default: handler } = await import(pathToFileURL(file));

async function post(body, method = "POST") {
  let status;
  await handler({ method, body }, { status(s) { status = s; return this; }, json() {} });
  return status;
}
const good = { name: "Jörg", email: "joerg@example.com", message: "Hallo!\nDer Ballon hängt." };

assert.equal(await post(good), 503, "without a password it must say so");
process.env.MAIL_USER = "support@rtgg-devs.com"; process.env.MAIL_PASSWORD = "test";
assert.equal(await post(undefined, "GET"), 405);
for (const bad of [undefined, {}, { ...good, email: "nope" }, { ...good, email: "a@b.de, c@d.de" }, { ...good, email: "a@b.de\nBcc: x@y.de" },
  { ...good, message: "  " }, { ...good, message: "x".repeat(5001) }, { ...good, name: "x".repeat(101) }, { ...good, email: { a: 1 } }]) {
  assert.equal(await post(bad), 400, JSON.stringify(bad));
}
assert.equal(await post({ ...good, website: "http://spam" }), 200);
assert.equal(mails.length, 0);
assert.equal(await post({ ...good, name: "Jörg\r\nBcc: x@y.de" }), 200);
assert.deepEqual(mails[0].to, ["support@rtgg-devs.com"], "only ever to ourselves");
assert(!/^Bcc:/mi.test(mails[0].raw));
assert.match(mails[0].raw, /^Reply-To: .*<joerg@example\.com>/m);
broken = true;
assert.equal(await post(good), 502);
console.log("ok", file);
