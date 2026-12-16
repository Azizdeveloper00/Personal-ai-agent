import PageHeader from './PageHeader.jsx';

export default function PrivacyPolicyPage() {
  return (
    <article className="content-page legal-page" aria-labelledby="privacy-title">
      <PageHeader
        id="privacy-title"
        title="Privacy Policy"
        description="This page explains what the Personal AI Agent stores and which configured services may process your information."
      />

      <div className="legal-page__content">
        <section aria-labelledby="privacy-data-heading">
          <h2 id="privacy-data-heading">Information stored by the application</h2>
          <p>
            The backend stores conversations and messages, tasks, notes, saved personal
            memories, tool activity logs, and approval records in the MongoDB database
            configured by the operator. Activity entries may include tool names,
            sanitized arguments, status, result summaries, and timestamps.
          </p>
        </section>

        <section aria-labelledby="privacy-ai-heading">
          <h2 id="privacy-ai-heading">External services</h2>
          <p>
            When chat is used, the current conversation history, your latest message,
            relevant saved memories, and tool results may be sent to the Google Gemini
            API configured by the operator so it can generate a response. Memory
            retrieval is limited to entries selected as relevant for that message.
          </p>
          <p>
            If the operator configures a Tavily search API key and the agent uses web
            search, the search query is sent to Tavily. Without that key, Tavily search
            is not available. These providers process information under their own
            terms and privacy practices.
          </p>
        </section>

        <section aria-labelledby="privacy-controls-heading">
          <h2 id="privacy-controls-heading">Your controls</h2>
          <p>
            You can view, edit, and delete tasks, notes, and saved memories in the
            application. Agent-requested changes to tasks, notes, or memories require
            explicit approval before execution. You can review activity and approval
            records, but the current interface does not provide deletion controls for
            conversation history, activity logs, or approval records.
          </p>
          <p>
            Records remain in the configured MongoDB database until they are deleted
            through an available control or removed by the database operator. The
            application does not currently describe or enforce a separate retention
            schedule.
          </p>
        </section>

        <section aria-labelledby="privacy-security-heading">
          <h2 id="privacy-security-heading">Access and deployment</h2>
          <p>
            This version has no sign-in or per-user authorization. Its API is intended
            for a local, single-user setup. Anyone able to reach an exposed API may be
            able to view or change its data. Do not make the backend publicly
            accessible until suitable authentication and access controls are in place.
          </p>
        </section>

        <section aria-labelledby="privacy-contact-heading">
          <h2 id="privacy-contact-heading">Questions</h2>
          <p>
            This project does not define a separate support or privacy contact. For a
            self-hosted installation, contact the person who operates the application
            and its MongoDB database.
          </p>
        </section>
      </div>
    </article>
  );
}
