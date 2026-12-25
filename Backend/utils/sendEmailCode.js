// const nodemailer = require("nodemailer");
const crypto = require("crypto");
const { codeEmail } = require("./emailTemplates");

const CODE_TTL_MS = 10 * 60 * 1000;

// const mailer = nodemailer.createTransport({
//   service: "gmail",
//   auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS },
// });

const mailer = {
  sendMail: async ({ to, subject, text, html }) => {
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": process.env.BREVO_API_KEY,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        sender: { name: "Orbit", email: process.env.EMAIL_USER },
        to: [{ email: to }],
        subject,
        textContent: text,
        htmlContent: html,
      }),
    });

    if (!res.ok) {
      throw new Error(`Brevo error ${res.status}: ${await res.text()}`);
    }
  },
};

const hashCode = (code) =>
  crypto.createHash("sha256").update(code).digest("hex");

const generateRandomNumber = (digitNum) =>
  crypto.randomInt(10 ** (digitNum - 1), 10 ** digitNum).toString();

const sendVerificationCode = async (user) => {
  const code = generateRandomNumber(6);

  user.attempts = 0;
  user.verifyToken = hashCode(code);
  user.verifySentAt = new Date();
  user.verifyExpires = new Date(Date.now() + CODE_TTL_MS);
  await user.save();

  await mailer.sendMail({
    from: `"Orbit" <${process.env.EMAIL_USER}>`,
    to: user.email,
    subject: `Your activation code ${code}`,
    text: `Your activation code is ${code}. It expires in 10 minutes`,
    html: codeEmail(code, 10),
  });
};

const sendResetCode = async (user) => {
  const code = generateRandomNumber(6);

  user.resetToken = hashCode(code);
  user.resetSentAt = new Date();
  user.resetExpires = new Date(Date.now() + CODE_TTL_MS);
  user.resetAttempts = 0;
  await user.save();

  await mailer.sendMail({
    from: `"Orbit" <${process.env.EMAIL_USER}>`,
    to: user.email,
    subject: `Your password reset code ${code}`,
    text: `Your password reset code is ${code}. It expires in 10 minutes`,
    html: codeEmail(code, 10),
  });
};

module.exports = { hashCode, sendVerificationCode, sendResetCode };
