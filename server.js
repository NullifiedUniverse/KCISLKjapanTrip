import express from 'express';
import nodemailer from 'nodemailer';
import cors from 'cors';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const PORT = 3001;

// Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Health Check
app.get('/api/status', (req, res) => {
  res.json({ status: 'Online', service: 'Japan Trip Emailer Backend' });
});

// Email Sending Endpoint
app.post('/api/send-email', async (req, res) => {
  const { to, subject, html, config: userConfig } = req.body;

  const config = {
    smtpHost: userConfig?.smtpHost || process.env.SMTP_HOST,
    smtpPort: userConfig?.smtpPort || parseInt(process.env.SMTP_PORT || '465'),
    smtpUser: userConfig?.smtpUser || process.env.SMTP_USER,
    smtpPass: userConfig?.smtpPass || process.env.SMTP_PASS,
    senderName: userConfig?.senderName || process.env.SENDER_NAME || 'Admin',
    smtpSecure: userConfig?.smtpSecure !== undefined ? userConfig.smtpSecure : (process.env.SMTP_SECURE === 'true')
  };

  if (!config.smtpHost || !config.smtpUser || !config.smtpPass) {
    return res.status(400).json({ error: 'Missing SMTP Configuration' });
  }

  try {
    // 1. Create Transporter based on config
    const transporter = nodemailer.createTransport({
      host: config.smtpHost,
      port: config.smtpPort,
      secure: config.smtpPort === 465 || config.smtpSecure, 
      auth: {
        user: config.smtpUser,
        pass: config.smtpPass,
      },
    });

    // 2. Verify connection configuration
    await transporter.verify();

    // 3. Send Mail
    const info = await transporter.sendMail({
      from: `"${config.senderName}" <${config.smtpUser}>`,
      to: to,
      subject: subject,
      html: html,
    });

    console.log(`[Email Sent] Message ID: ${info.messageId} | To: ${to}`);
    res.status(200).json({ success: true, messageId: info.messageId });

  } catch (error) {
    console.error('[Email Error]', error);
    res.status(500).json({ 
      error: 'Failed to send email', 
      details: error.message,
      code: error.code 
    });
  }
});

app.listen(PORT, () => {
  console.log(`\n🚀 Backend Server running at http://localhost:${PORT}`);
  console.log(`📨 Email API endpoint ready at /api/send-email\n`);
});