# Japan Trip Sorting System (Full Stack)

A powerful, full-stack application for sorting students into activities and clubs, visualizing results, and sending personalized HTML emails via SMTP.

## Features

*   **Intelligent Sorting Algorithms**:
    *   **Round 1**: Capacity-constrained distribution with Monte Carlo optimization to maximize top-choice satisfaction.
    *   **Round 2**: Priority-ranked lottery system with gender-based logic and automatic backfilling.
*   **Data Management**: Import from Google Forms CSV or load pre-sorted results.
*   **Email System**:
    *   Real SMTP sending via Node.js backend (Nodemailer).
    *   Rich HTML Template Editor (No-Code style).
    *   Live Preview.
    *   Batch Processing with Retry logic.
*   **Visualization**: Real-time charts for capacity and assignment distribution.

## Installation & Setup

1.  **Install Dependencies**:
    Open a terminal in the project folder and run:
    ```bash
    npm install
    ```

2.  **Start the Application**:
    This command starts both the Backend (Port 3001) and Frontend (Port 5173) simultaneously.
    ```bash
    npm run dev
    ```

3.  **Access the App**:
    Open your browser to: `http://localhost:5173`

## Configuration

### SMTP Settings
The email system comes pre-configured with the settings provided. You can modify these directly in the UI under the **Notify > SMTP Connection** tab.

**Defaults (Pre-loaded):**
*   **Host**: smtp.gmail.com
*   **Port**: 465 (SSL/TLS)
*   **User**: kcislksc@kcislk.ntpc.edu.tw

### Troubleshooting Emails
If emails fail to send:
1.  **Check Credentials**: Ensure the password is correct in the UI settings.
2.  **Google App Passwords**: Since this uses Gmail, you may need to generate an [App Password](https://myaccount.google.com/apppasswords) instead of your login password if 2FA is enabled.
3.  **Firewall**: Ensure your network allows outbound traffic on port 465.

## File Structure

*   `server.js` - The Node.js backend handling SMTP.
*   `src/` - React Frontend source code.
    *   `services/sortingService.ts` - Core algorithms.
    *   `services/emailService.ts` - Client-side email logic.
    *   `components/` - UI components.

## License
Private / Internal Use.