import React, { useState } from 'react';
import { ModalDialog } from './ModalDialog';

const LAST_UPDATED = 'December 1, 2026';

type LegalTab = 'privacy' | 'terms';

interface LegalModalProps {
  open: boolean;
  /** First-run mode shows an explicit "I Agree" action. */
  requireAccept?: boolean;
  initialTab?: LegalTab;
  onAccept?: () => void;
  onClose: () => void;
}

const PrivacyPolicy: React.FC = () => (
  <div className="legal-doc">
    <p className="legal-lead">
      <strong>Short version:</strong> Agent 3D Office does not collect, store or send your data to any
      server operated by us. Everything stays on your computer.
    </p>

    <h4>1. What we collect</h4>
    <p>
      Nothing. There are no accounts, no analytics, no telemetry, no tracking pixels and no advertising.
      We have no server that receives your tasks, prompts, files, agent conversations or meeting notes.
    </p>

    <h4>2. How the app works</h4>
    <ul>
      <li>
        The <strong>Local Bridge</strong> runs on your PC and listens only on <code>127.0.0.1</code>{' '}
        (your own machine). Your browser talks directly to it; nothing is relayed through the cloud.
      </li>
      <li>
        If you open the app from a hosted web address, that site only serves the static page. Your
        data still flows between your browser and your local bridge. Like any website, the host may
        record standard request details (such as IP address and browser type) when the page loads;
        we do not receive or use them for tracking.
      </li>
      <li>
        The app reads session information that Claude Code, Codex and Antigravity already keep on your
        computer, so it can show your agents. This information is not uploaded anywhere by this app.
      </li>
    </ul>

    <h4>3. What is stored, and where</h4>
    <ul>
      <li>
        <strong>On your PC (bridge data folder):</strong> room state, tasks, custom names/roles, meeting
        history and meeting notes (<code>~/.agent3doffice/</code> via <code>npx agent3doffice</code>, or <code>data/</code> when run from source).
      </li>
      <li>
        <strong>In your browser (local storage):</strong> UI preferences, saved workspace folders, the
        bridge pairing token, and your acceptance of these terms.
      </li>
    </ul>
    <p>
      To delete everything, remove the data folder and clear this site's data in your browser. Nothing
      exists elsewhere to delete.
    </p>

    <h4>4. AI tools you choose to use</h4>
    <p>
      When you send a task or message, the AI command-line tool you selected (Claude Code, Codex or
      Antigravity/Gemini) runs on your computer and sends your prompt and any files it reads to its own
      provider, under that provider's terms and privacy policy. Agent 3D Office does not intercept,
      copy or forward that traffic and has no access to it. Do not give an agent content you are not
      comfortable sharing with that provider.
    </p>

    <h4>5. Security</h4>
    <p>
      The bridge only accepts connections from your own machine and from approved app origins, and can
      require a pairing token. Keep your token private. Anyone with access to your computer account can
      access the local data folder.
    </p>

    <h4>6. Children</h4>
    <p>The app is a developer tool and is not directed at children.</p>

    <h4>7. Changes and contact</h4>
    <p>
      If this policy changes, the updated version ships with the app and the date below changes. Questions
      or feedback: open an issue on the project's GitHub page.
    </p>
  </div>
);

const TermsOfUse: React.FC = () => (
  <div className="legal-doc">
    <h4>1. Acceptance</h4>
    <p>
      By using Agent 3D Office you agree to these terms. If you do not agree, do not use the app.
    </p>

    <h4>2. License</h4>
    <p>
      Agent 3D Office is open-source software released under the <strong>MIT License</strong>. You may
      use, copy, modify and distribute it under the conditions of that license, which is included in the
      project's <code>LICENSE</code> file.
    </p>

    <h4>3. What the app does</h4>
    <p>
      Agent 3D Office is a visual workspace that launches and coordinates AI coding agents (Claude Code,
      Codex, Antigravity) on your own computer. It is a front-end and orchestrator; the agents are
      third-party tools that you install and are responsible for.
    </p>

    <h4>4. Your responsibility for agent actions</h4>
    <ul>
      <li>
        The <strong>Edits</strong> and <strong>Auto</strong> switches let agents change files and run
        commands in the folder you choose, without asking each time. You decide when to enable them.
      </li>
      <li>
        Agents can make mistakes, including deleting or overwriting files or running harmful commands.
        Use version control, keep backups, and review changes before you rely on them.
      </li>
      <li>
        You are responsible for the prompts you send, the folders you expose, and any result of running
        agent-generated code or commands.
      </li>
    </ul>

    <h4>5. Third-party services</h4>
    <p>
      Use of Claude Code, Codex, Antigravity/Gemini and any model provider is governed by their own
      terms, usage policies, pricing and privacy policies. You must comply with them, and you are
      responsible for any usage costs they charge.
    </p>

    <h4>6. Acceptable use</h4>
    <p>
      Do not use the app to break the law, infringe others' rights, attack systems you do not own or
      have permission to test, or generate malware or other harmful content.
    </p>

    <h4>7. No warranty</h4>
    <p>
      The app is provided <strong>"as is" and "as available"</strong>, without warranties of any kind,
      express or implied, including fitness for a particular purpose, reliability, or that it will be
      error-free or secure.
    </p>

    <h4>8. Limitation of liability</h4>
    <p>
      To the maximum extent permitted by law, the authors and contributors are not liable for any
      damages, including lost data, lost profits, corrupted files, security incidents or costs arising
      from your use of the app or from actions taken by AI agents.
    </p>

    <h4>9. Changes</h4>
    <p>
      These terms may be updated from time to time. Continued use after an update means you accept the
      updated terms.
    </p>
  </div>
);

export const LegalModal: React.FC<LegalModalProps> = ({
  open,
  requireAccept,
  initialTab = 'privacy',
  onAccept,
  onClose,
}) => {
  const [tab, setTab] = useState<LegalTab>(initialTab);

  return (
    <ModalDialog
      open={open}
      title="Terms of Use & Privacy"
      subtitle={`Last updated ${LAST_UPDATED}`}
      onClose={onClose}
    >
      <div className="legal-tabs" role="tablist" aria-label="Legal documents">
        {(['privacy', 'terms'] as LegalTab[]).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            className={`legal-tab ${tab === t ? 'is-active' : ''}`}
            onClick={() => setTab(t)}
          >
            {t === 'privacy' ? 'Privacy Policy' : 'Terms of Use'}
          </button>
        ))}
      </div>
      {tab === 'privacy' ? <PrivacyPolicy /> : <TermsOfUse />}
      <div className="legal-actions">
        {requireAccept ? (
          <button type="button" className="btn btn-primary" onClick={onAccept}>
            I Agree
          </button>
        ) : (
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Close
          </button>
        )}
      </div>
    </ModalDialog>
  );
};
