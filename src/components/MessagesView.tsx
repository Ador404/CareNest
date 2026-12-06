import { useState } from 'react';
import { Send } from 'lucide-react';
import type { MessageThread, UserRole } from '../types';

interface MessagesViewProps {
  threads: MessageThread[];
  viewerRole: UserRole;
  onSendMessage: (threadId: string, text: string) => void;
  onMarkRead: (threadId: string) => void;
}

export function MessagesView({
  threads,
  viewerRole,
  onSendMessage,
  onMarkRead,
}: MessagesViewProps) {
  const [selectedId, setSelectedId] = useState(threads[0]?.id ?? '');
  const [draftText, setDraftText] = useState('');

  const activeThread = threads.find((t) => t.id === selectedId) ?? threads[0];

  function handleSelectThread(id: string) {
    setSelectedId(id);
    onMarkRead(id);
  }

  function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = draftText.trim();
    if (!trimmed || !activeThread) return;
    onSendMessage(activeThread.id, trimmed);
    setDraftText('');
  }

  return (
    <section className="bg-surface border border-outline-variant rounded-lg overflow-hidden grid grid-cols-1 md:grid-cols-12 min-h-[540px]">
      {/* Left: Thread List */}
      <aside className="md:col-span-4 border-b md:border-b-0 md:border-r border-outline-variant flex flex-col">
        <div className="p-4 border-b border-outline-variant">
          <h2 className="font-headline text-headline-sm text-on-surface">
            {viewerRole === 'nurse' ? 'Family Messages' : 'Nurse Messages'}
          </h2>
          <p className="font-body text-body-sm text-on-surface-variant">
            {viewerRole === 'nurse'
              ? 'Direct coordination with patient families.'
              : 'Direct coordination with your CareNest nurse.'}
          </p>
        </div>

        <div className="flex flex-col divide-y divide-outline-variant">
          {threads.map((thread) => {
            const isSelected = activeThread?.id === thread.id;
            const lastMsg = thread.messages[thread.messages.length - 1];
            const unreadCount =
              viewerRole === 'nurse' ? thread.unreadForNurse : thread.unreadForFamily;
            const headingName =
              viewerRole === 'nurse' ? thread.familyName : thread.nurseName;

            return (
              <button
                key={thread.id}
                type="button"
                onClick={() => handleSelectThread(thread.id)}
                className={`w-full text-left p-4 flex items-start gap-3 transition-colors ${
                  isSelected ? 'bg-primary-container/50' : 'hover:bg-surface-subtle'
                }`}
              >
                <span className="w-10 h-10 rounded-full bg-accent text-on-accent font-label text-label-md flex items-center justify-center shrink-0 border border-outline-variant">
                  {viewerRole === 'nurse' ? thread.initials : 'RN'}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-title text-title-md text-on-surface truncate">
                      {headingName}
                    </p>
                    {unreadCount > 0 && (
                      <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-primary text-on-primary font-label text-label-sm tabular-nums">
                        {unreadCount}
                      </span>
                    )}
                  </div>
                  <p className="font-body text-body-sm text-on-surface-variant truncate">
                    Patient: {thread.patientName} · {thread.neighborhood}
                  </p>
                  {lastMsg && (
                    <p className="font-body text-body-sm text-on-surface-variant truncate mt-1">
                      {lastMsg.text}
                    </p>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Right: Conversation Pane */}
      {activeThread ? (
        <div className="md:col-span-8 flex flex-col justify-between">
          <div className="p-4 border-b border-outline-variant flex items-center justify-between gap-3 bg-surface-subtle">
            <div>
              <h3 className="font-title text-title-md text-on-surface">
                {viewerRole === 'nurse' ? activeThread.familyName : activeThread.nurseName}
              </h3>
              <p className="font-body text-body-sm text-on-surface-variant">
                Care for {activeThread.patientName} · {activeThread.neighborhood}
              </p>
            </div>
          </div>

          <div className="flex-1 p-5 flex flex-col gap-3 overflow-y-auto max-h-[380px]">
            {activeThread.messages.map((msg) => {
              const isMine = msg.sender === viewerRole;
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col max-w-[80%] ${
                    isMine ? 'self-end items-end' : 'self-start items-start'
                  }`}
                >
                  <div
                    className={`px-4 py-2.5 rounded-lg font-body text-body-md ${
                      isMine
                        ? 'bg-primary text-on-primary'
                        : 'bg-surface-muted text-on-surface border border-outline-variant'
                    }`}
                  >
                    {msg.text}
                  </div>
                  <span className="font-body text-body-sm text-on-surface-variant mt-1 tabular-nums">
                    {msg.timestamp}
                  </span>
                </div>
              );
            })}
          </div>

          <form
            onSubmit={handleSend}
            className="p-4 border-t border-outline-variant flex items-center gap-3 bg-surface"
          >
            <input
              type="text"
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
              placeholder={`Message ${
                viewerRole === 'nurse' ? activeThread.familyName : activeThread.nurseName
              }...`}
              className="flex-1 px-3.5 py-2.5 rounded border border-outline bg-surface-subtle font-body text-body-md text-on-surface focus:outline-none focus:border-primary"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded bg-primary text-on-primary font-label text-label-md hover:bg-primary-hover transition-colors whitespace-nowrap"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
              <span>Send</span>
            </button>
          </form>
        </div>
      ) : null}
    </section>
  );
}
