import { Student, EmailJob, EmailStatus, Round1Result, Round2Result, EmailConfig } from '../types';
import { ROUND_1_ACTIVITIES, ROUND_2_CLUBS } from '../constants';

const MAX_RETRIES = 3;
const RATE_LIMIT_DELAY = 2000; // 2 seconds between emails to be safe
const RETRY_BASE_DELAY = 2000;

const wait = (ms: number) => new Promise(res => setTimeout(res, ms));

/**
 * Generates the full HTML email by combining the structured config with the standard layout.
 */
export const generateEmailHTML = (
  name: string,
  id: string,
  email: string,
  r1Results: Round1Result[], 
  r2Results: Round2Result[], 
  config: EmailConfig,
  context?: { round1Name: string, round2Name: string }
): string => {
  
  let r1Name = "Unsorted";
  let r2Name = "Unassigned";

  if (context) {
    r1Name = context.round1Name;
    r2Name = context.round2Name;
  } else {
    const r1Assign = r1Results.find(r => r.studentIds.includes(id));
    const r1Activity = r1Assign ? ROUND_1_ACTIVITIES.find(a => a.id === r1Assign.activityId) : null;
    r1Name = r1Activity ? (r1Activity.chineseName || r1Activity.name) : "Unsorted";

    const r2Assign = r2Results.find(r => r.studentIds.includes(id));
    const r2Club = r2Assign ? ROUND_2_CLUBS.find(c => c.id === r2Assign.clubId) : null;
    r2Name = r2Club ? (r2Club.chineseName || r2Club.name) : "Unassigned";
  }

  // Helper to process variables in text fields
  const processText = (text: string) => {
    return text
      .replace(/{{name}}/g, name)
      .replace(/{{id}}/g, id)
      .replace(/{{email}}/g, email)
      .replace(/{{round1_activity}}/g, `<span class="highlight-font">${r1Name}</span>`)
      .replace(/{{round2_club}}/g, `<span class="highlight-font">${r2Name}</span>`)
      // Convert newlines to <br> for HTML rendering
      .replace(/\n/g, '<br/>');
  };

  const introHtml = processText(config.introMessage);
  const closingHtml = processText(config.closingMessage);
  const greetingHtml = processText(config.greeting);

  return `<!DOCTYPE html>
<html>
<head>
<style>
  body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; background-color: #f8fafc; color: #334155; margin: 0; padding: 40px 20px; }
  .container { max-width: 600px; margin: 0 auto; background-color: #ffffff; padding: 40px; border: 1px solid #e2e8f0; border-radius: 8px; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05); }
  h2 { color: #0f172a; font-size: 20px; margin-bottom: 25px; font-weight: bold; border-bottom: 1px solid #e2e8f0; padding-bottom: 15px; letter-spacing: 0.5px; }
  p { line-height: 2.0; margin-bottom: 24px; font-size: 15px; white-space: pre-wrap; }
  .highlight-font { font-family: "Microsoft JhengHei", "PMingLiU", sans-serif; font-weight: 800; color: #0f172a; }
  .footer { margin-top: 50px; font-size: 12px; color: #94a3b8; border-top: 1px solid #f1f5f9; padding-top: 25px; line-height: 1.6; }
  a { color: #0891b2; text-decoration: none; }
</style>
</head>
<body>
  <div class="container">
    <p style="font-size: 18px; color: #0f172a; font-weight: bold; margin-bottom: 20px; margin-top: 0;">${greetingHtml}</p>
    
    <p>${introHtml}</p>

    <p style="font-size: 13px; color: #64748b; margin-top: 40px; border-top: 1px solid #f1f5f9; padding-top: 25px; line-height: 1.8;">
      ${closingHtml}
    </p>

    <p style="font-size: 15px; color: #0f172a; font-weight: bold; margin-top: 20px;">
      若有任何問題，歡迎請與訓育組聯絡！
    </p>

    <div class="footer">
      ${config.footerText}
      <div style="margin-top: 10px; opacity: 0.4; font-size: 8px; letter-spacing: 1px;">NullifiedGalaxy</div>
    </div>
  </div>
</body>
</html>`;
};

/**
 * Sends email via the local Backend API
 */
const sendViaBackend = async (to: string, subject: string, html: string, config: EmailConfig): Promise<boolean> => {
  const response = await fetch('/api/send-email', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      to,
      subject,
      html,
      config // Pass the current UI config (contains host/user/pass) to the backend
    }),
  });

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.details || errorData.error || 'Server rejected email request');
  }

  return true;
};

export const processEmailQueue = async (
  jobs: EmailJob[], 
  updateJob: (id: string, updates: Partial<EmailJob>) => void,
  config: EmailConfig,
  r1Results: Round1Result[], 
  r2Results: Round2Result[],
  shouldStop?: () => boolean
) => {
  
  let consecutiveFailures = 0;
  const CIRCUIT_BREAKER_THRESHOLD = 5;

  // Process sequentially to respect rate limits
  for (let i = 0; i < jobs.length; i++) {
    // Check cancellation at start of job
    if (shouldStop && shouldStop()) {
        console.log('[Email] Queue cancelled by user.');
        break;
    }

    const job = jobs[i];
    if (job.status === 'sent') continue; 

    // Circuit Breaker Check
    if (consecutiveFailures >= CIRCUIT_BREAKER_THRESHOLD) {
        const msg = `Circuit Breaker Open: Stopped after ${consecutiveFailures} consecutive failures. Check SMTP settings.`;
        console.error(msg);
        updateJob(job.studentId, { status: 'failed', lastError: 'Queue stopped: Too many failures' });
        // Stop the queue
        alert(msg); 
        break;
    }

    const html = generateEmailHTML(
      job.name, 
      job.studentId, 
      job.email, 
      r1Results, 
      r2Results, 
      config,
      job.context
    );

    let attempts = 0;
    let sent = false;

    updateJob(job.studentId, { status: 'sending', retryCount: 0 });

    while (attempts <= MAX_RETRIES && !sent) {
      // Check cancellation inside retry loop
      if (shouldStop && shouldStop()) {
          updateJob(job.studentId, { status: 'idle', lastError: 'Cancelled' }); // Reset status or mark cancelled
          break; 
      }

      try {
        if (attempts > 0) {
            updateJob(job.studentId, { status: 'retrying', retryCount: attempts });
            const backoffTime = RETRY_BASE_DELAY * Math.pow(2, attempts - 1); // 2s, 4s, 8s
            console.warn(`[Email] Retrying ${job.studentId} in ${backoffTime}ms (Attempt ${attempts}/${MAX_RETRIES})...`);
            
            // Wait with cancellation check? 
            // Ideally we'd break the wait, but for 2-8s we can just wait it out or poll.
            // Simple wait is fine for now, user can wait max 8s to cancel.
            await wait(backoffTime);
        }

        // Re-check after wait
        if (shouldStop && shouldStop()) break;

        await sendViaBackend(job.email, config.subject, html, config);
        
        sent = true;
        consecutiveFailures = 0; // Reset on success
        updateJob(job.studentId, { status: 'sent', sentAt: new Date() });
        
        // Rate Limit Wait
        if (i < jobs.length - 1) {
            await wait(RATE_LIMIT_DELAY);
        }

      } catch (error: any) {
        attempts++;
        console.error(`[Email] Failed attempt ${attempts} for ${job.studentId}:`, error);
        
        // If cancellation requested during error handling, break
        if (shouldStop && shouldStop()) break;

        if (attempts > MAX_RETRIES) {
            consecutiveFailures++;
            updateJob(job.studentId, { status: 'failed', lastError: error.message, retryCount: attempts });
        }
      }
    }
  }
};
