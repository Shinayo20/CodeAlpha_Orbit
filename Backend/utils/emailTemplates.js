const codeEmail = (code, minutes) =>
  `<div style="background:#f4f4f5;padding:24px 12px;font-family:Arial,Helvetica,sans-serif">
        <table align="center" width="100%" style="max-width:480px; background: #ffffff; border-radius: 12px; padding: 32px;">
            <tr><td style="font-size:20px;font-weight:bold;color:#111">SwiftSales</td></tr>
            <tr><td style="padding-top:24px;font-size:16px;color:#333;">
                Welcome! Use this code to activate your account
            </td></tr>
            <tr><td align="center" style="padding:24px 0;">
                <span style="display:inline-block;font-size:32px;font-weight:bold;letter-spacing:8px;color:#111;background:#f4f4f5;padding:14px 20px;border-radius:8px">
                    ${code}
                </span>
            </td></tr>
            <tr><td style="font-size:14px;color:#666;">
                This code expires in ${minutes} minutes. If you did not create an account, you can ignore this email.
            </td></tr>
        </table>
</div>`;

module.exports = { codeEmail };
