'use client';

import { useState, useRef, useEffect } from 'react';
import { Send, MessageSquare, Users } from 'lucide-react';
import { PageHeader } from '@/components/layout';
import { Badge, Button } from '@/components/ui';
import { useApi, useMutation } from '@/lib/hooks/use-api';
import { api } from '@/lib/api/client';
import type { Message } from '@/types';

interface Conversation {
  project_id: string;
  project_name: string;
  customer_name?: string;
  last_message: string;
  last_message_at: string;
  last_sender_name: string;
  last_sender_type: string;
  unread_count: number;
  message_count: number;
}

const SENDER_TYPE_STYLE: Record<string, { bg: string; text: string; label: string }> = {
  vendor: { bg: 'bg-emerald-500/20', text: 'text-emerald-400', label: 'Vendor' },
  customer: { bg: 'bg-violet-500/20', text: 'text-violet-400', label: 'Customer' },
};

export default function InternalMessagesPage() {
  const [selectedProject, setSelectedProject] = useState<string>('');
  const [newMessage, setNewMessage] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const { data: conversations } = useApi<Conversation[]>('/messages/conversations');
  const { data: messages, refetch } = useApi<Message[]>(
    selectedProject ? `/projects/${selectedProject}/messages` : '',
    undefined,
    [selectedProject],
  );

  const { mutate: sendMessage, loading: sending } = useMutation('post',
    `/projects/${selectedProject}/messages`,
  );

  useEffect(() => {
    if (conversations?.length && !selectedProject) {
      setSelectedProject(conversations[0].project_id);
    }
  }, [conversations, selectedProject]);

  // Mark messages as read when conversation is opened
  useEffect(() => {
    if (!selectedProject) return;
    api.patch(`/projects/${selectedProject}/messages/mark-read`).catch(() => {});
  }, [selectedProject]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    if (!selectedProject) return;
    const interval = setInterval(refetch, 10000);
    return () => clearInterval(interval);
  }, [selectedProject, refetch]);

  const handleSend = async () => {
    if (!newMessage.trim() || !selectedProject) return;
    await sendMessage({ body: newMessage });
    setNewMessage('');
    refetch();
  };

  const activeConvo = conversations?.find((c) => c.project_id === selectedProject);
  const totalUnread = (conversations ?? []).reduce((s, c) => s + c.unread_count, 0);

  return (
    <div>
      <PageHeader
        title="Messages"
        description="Project communications with vendors and customers"
        action={totalUnread > 0 ? <Badge variant="warning">{totalUnread} unread</Badge> : undefined}
      />

      <div className="flex gap-0 h-[calc(100vh-200px)] rounded-card overflow-hidden border border-bg-border bg-bg-primary">
        {/* Conversation List */}
        <div className="w-80 flex-shrink-0 border-r border-bg-border overflow-y-auto">
          <div className="p-3 border-b border-bg-border">
            <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider">All Projects</h3>
          </div>
          {(conversations ?? []).length === 0 ? (
            <div className="p-6 text-center">
              <MessageSquare className="w-8 h-8 text-gray-600 mx-auto mb-2" />
              <p className="text-sm text-gray-500">No conversations</p>
            </div>
          ) : (
            (conversations ?? []).map((convo) => (
              <button
                key={convo.project_id}
                onClick={() => setSelectedProject(convo.project_id)}
                className={`w-full text-left p-3 border-b border-bg-border/50 transition-colors hover:bg-bg-elevated ${
                  selectedProject === convo.project_id
                    ? 'bg-blue-500/10 border-l-2 border-l-blue-500'
                    : ''
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <p className={`text-sm font-medium truncate ${selectedProject === convo.project_id ? 'text-blue-300' : 'text-gray-200'}`}>
                      {convo.project_name}
                    </p>
                    <p className="text-[11px] text-gray-500 truncate">{convo.customer_name}</p>
                    <p className="text-xs text-gray-500 mt-0.5 truncate">
                      {convo.last_sender_name}: {convo.last_message}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1 flex-shrink-0">
                    <span className="text-[10px] text-gray-500">
                      {new Date(convo.last_message_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                    </span>
                    {convo.unread_count > 0 && (
                      <span className="bg-blue-500 text-white text-[10px] font-bold rounded-full w-4 h-4 flex items-center justify-center">
                        {convo.unread_count}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            ))
          )}
        </div>

        {/* Chat Area */}
        <div className="flex-1 flex flex-col min-w-0">
          {selectedProject && activeConvo ? (
            <>
              {/* Chat Header */}
              <div className="px-4 py-3 border-b border-bg-border bg-bg-secondary/50">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-gray-100">{activeConvo.project_name}</h3>
                    <p className="text-xs text-gray-500">
                      {activeConvo.customer_name} &middot; {activeConvo.message_count} messages
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Users className="w-3.5 h-3.5 text-gray-500" />
                    <span className="text-xs text-gray-500">Vendor + Customer</span>
                  </div>
                </div>
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {(messages ?? []).length === 0 ? (
                  <p className="text-sm text-gray-500 text-center py-8">No messages yet. Start the conversation.</p>
                ) : (
                  (messages ?? []).map((msg) => {
                    const isOwn = msg.sender_type === 'internal';
                    const senderStyle = SENDER_TYPE_STYLE[msg.sender_type];
                    return (
                      <div key={msg.id} className={`flex ${isOwn ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-[70%] rounded-xl p-3 ${
                          isOwn
                            ? 'bg-blue-500/20 border border-blue-500/30'
                            : 'bg-bg-elevated border border-bg-border'
                        }`}>
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-xs font-medium text-gray-400">{msg.sender_name}</span>
                            {senderStyle && (
                              <span className={`text-[10px] ${senderStyle.bg} ${senderStyle.text} px-1.5 py-0.5 rounded-full`}>
                                {senderStyle.label}
                              </span>
                            )}
                          </div>
                          <p className="text-sm text-gray-200">{msg.body}</p>
                          <p className="text-[10px] text-gray-500 mt-1.5">
                            {new Date(msg.created_at).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Input */}
              <div className="border-t border-bg-border p-3 bg-bg-secondary/30">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
                    placeholder="Type a message..."
                    className="input-base flex-1"
                  />
                  <Button onClick={handleSend} loading={sending} disabled={!newMessage.trim()}>
                    <Send className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center">
              <div className="text-center">
                <MessageSquare className="w-12 h-12 text-gray-600 mx-auto mb-3" />
                <p className="text-gray-400">Select a project to view messages</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
