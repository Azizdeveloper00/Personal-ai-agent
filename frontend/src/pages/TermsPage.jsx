import PageHeader from './PageHeader.jsx';

export default function TermsPage() {
  return (
    <article className="content-page legal-page" aria-labelledby="terms-title">
      <PageHeader
        id="terms-title"
        title="Terms & Conditions"
        description="These terms describe the current Personal AI Agent software and its limitations."
      />

      <div className="legal-page__content">
        <section aria-labelledby="terms-use-heading">
          <h2 id="terms-use-heading">Use of the application</h2>
          <p>
            The application provides a personal workspace for chat, tasks, notes, saved
            memories, activity, and approval-controlled agent actions. Use it only with
            information you are permitted to store and process, and keep backend
            credentials private.
          </p>
        </section>

        <section aria-labelledby="terms-ai-heading">
          <h2 id="terms-ai-heading">AI responses and external services</h2>
          <p>
            AI responses can be inaccurate, incomplete, or out of date. Review
            responses and verify important information independently. The application
            sends chat context and relevant saved memories to the configured Google
            Gemini API. When Tavily search is configured and used, search queries are
            sent to Tavily. Your use of those services is also subject to their terms.
          </p>
        </section>

        <section aria-labelledby="terms-approval-heading">
          <h2 id="terms-approval-heading">Actions and approvals</h2>
          <p>
            Agent-initiated changes to tasks, notes, and memories are not carried out
            until explicitly approved in the application. Review the proposed action
            before approving it. This approval workflow does not replace your judgment;
            actions you initiate directly in the Tasks, Notes, or Memory interfaces are
            applied through their respective controls.
          </p>
        </section>

        <section aria-labelledby="terms-data-heading">
          <h2 id="terms-data-heading">Data and availability</h2>
          <p>
            Application data is stored in the MongoDB database configured for the
            backend. Data availability depends on that database, the backend host, and
            configured third-party services. The current interface supports viewing,
            editing, and deleting tasks, notes, and memories, but does not provide
            deletion controls for conversation history, activity logs, or approval
            records.
          </p>
        </section>

        <section aria-labelledby="terms-access-heading">
          <h2 id="terms-access-heading">Deployment and access</h2>
          <p>
            This version does not include sign-in or per-user authorization and is
            intended for local, single-user use. Do not expose its backend to a public
            or shared network until suitable authentication and access controls have
            been added. Operators are responsible for securing the host, database,
            credentials, and network access.
          </p>
        </section>

        <section aria-labelledby="terms-changes-heading">
          <h2 id="terms-changes-heading">Changes to these terms</h2>
          <p>
            These terms describe the software as currently implemented and may need to
            be updated when its behavior or deployment model changes. They are not a
            substitute for legal advice or jurisdiction-specific terms prepared for a
            particular operator.
          </p>
        </section>
      </div>
    </article>
  );
}
