const codeEmail = (code, minutes) =>
  `<div style="background-color:#f3f4f8;padding:40px 16px;font-family:Arial,Helvetica,sans-serif;">

    <table align="center" width="100%" cellpadding="0" cellspacing="0"
        style="max-width:480px;background-color:#ffffff;border-radius:16px;overflow:hidden;">

        <tr>
            <td align="center" style="padding:32px 24px 20px;">
                <div style="font-size:28px;font-weight:800;letter-spacing:-1px;color:#5b5ce2;">
                    Orbit<span style="color:#171923;">.</span>
                </div>
                <p style="font-size:13px;color:#888;margin:8px 0 0;">
                    Stay connected. Stay in orbit.
                </p>
            </td>
        </tr>

        <tr>
            <td style="padding:12px 32px 8px;text-align:center;">
                <h2 style="font-size:23px;color:#171923;margin:0 0 12px;">
                    Verify your email address
                </h2>

                <p style="font-size:15px;line-height:1.7;color:#666;margin:0;">
                    Welcome to Orbit! We're excited to have you join our community.
                    Enter the verification code below to activate your account.
                </p>
            </td>
        </tr>

        <tr>
            <td align="center" style="padding:28px 24px;">
                <div style="background-color:#f1f0ff;border:1px solid #e3e0ff;border-radius:12px;padding:20px 16px;">

                    <p style="font-size:12px;font-weight:bold;letter-spacing:2px;color:#777;margin:0 0 12px;">
                        YOUR ACTIVATION CODE
                    </p>

                    <div style="font-size:34px;font-weight:800;letter-spacing:9px;color:#5655d9;">
                        ${code}
                    </div>

                </div>
            </td>
        </tr>

        <tr>
            <td style="padding:0 32px 28px;text-align:center;">
                <p style="font-size:14px;line-height:1.7;color:#666;margin:0;">
                    This code expires in
                    <strong style="color:#171923;">${minutes} minutes.</strong>
                    Please don't share this code with anyone.
                </p>

                <p style="font-size:13px;color:#999;line-height:1.6;margin:18px 0 0;">
                    If you didn't create an Orbit account, you can safely ignore this email.
                </p>
            </td>
        </tr>

        <tr>
            <td style="background-color:#f8f8fc;padding:22px 24px;text-align:center;border-top:1px solid #eeeeF4;">
                <p style="font-size:12px;color:#888;margin:0;">
                    © ${new Date().getFullYear()} Orbit. All rights reserved.
                </p>
                <p style="font-size:12px;color:#aaa;margin:8px 0 0;">
                    Connecting people, one orbit at a time.
                </p>
            </td>
        </tr>

    </table>

</div>`;

module.exports = { codeEmail };
