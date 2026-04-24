'use client';

import { useState } from 'react';
import { FileText, CheckCircle, Clock } from 'lucide-react';
import { PageHeader } from '@/components/layout';
import { Card, Button, Badge, Input, Modal } from '@/components/ui';
import { useApi, useMutation } from '@/lib/hooks/use-api';

interface DocumentRow {
  id: string; title: string; kind: string;
  body_md: string | null; storage_url: string | null;
  requires_signature: boolean; my_signature_status: string | null;
  created_at: string;
}

const KIND_LABEL: Record<string, string> = {
  no_show_policy: 'No-Show Policy', baa: 'BAA', sow: 'Statement of Work',
  sow_amendment: 'SOW Amendment', msa: 'MSA', custom: 'Custom',
};

export default function DocumentsPage() {
  const [viewing, setViewing] = useState<DocumentRow | null>(null);
  const { data, refetch } = useApi<DocumentRow[]>('/documents');

  return (
    <div>
      <PageHeader title="Documents" description="Review and sign project documents and policies." />

      <Card padding={false}>
        <div className="divide-y divide-[var(--border-subtle)]">
          {!data?.length ? (
            <div className="p-10 text-center">
              <FileText className="w-10 h-10 mx-auto mb-2 text-gray-600" />
              <div className="text-sm text-gray-500">No documents</div>
            </div>
          ) : data.map(d => (
            <div key={d.id} className="p-4 flex items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium">{d.title}</span>
                  <Badge variant="default">{KIND_LABEL[d.kind] ?? d.kind}</Badge>
                  {d.my_signature_status === 'signed' && (
                    <Badge variant="success"><CheckCircle className="w-3 h-3 inline mr-1" /> signed</Badge>
                  )}
                  {d.my_signature_status === 'pending' && d.requires_signature && (
                    <Badge variant="warning"><Clock className="w-3 h-3 inline mr-1" /> signature required</Badge>
                  )}
                </div>
                <div className="text-xs text-gray-500 mt-1">
                  Added {new Date(d.created_at).toLocaleDateString()}
                </div>
              </div>
              <Button variant="secondary" onClick={() => setViewing(d)}>Open</Button>
            </div>
          ))}
        </div>
      </Card>

      {viewing && (
        <SignModal doc={viewing} onClose={() => setViewing(null)} onSigned={() => { setViewing(null); refetch(); }} />
      )}
    </div>
  );
}

function SignModal({ doc, onClose, onSigned }: { doc: DocumentRow; onClose: () => void; onSigned: () => void }) {
  const [text, setText] = useState('');
  const [title, setTitle] = useState('');
  const { mutate, loading, error } = useMutation('post', `/documents/${doc.id}/sign`);

  return (
    <Modal open onClose={onClose} title={doc.title}
      footer={<>
        <Button variant="secondary" onClick={onClose}>Close</Button>
        {doc.requires_signature && doc.my_signature_status !== 'signed' && (
          <Button loading={loading} onClick={async () => {
            const r = await mutate({ signature_text: text, signer_title: title });
            if (r) onSigned();
          }}>Sign</Button>
        )}
      </>}
    >
      {doc.body_md && (
        <div className="prose prose-invert prose-sm max-h-[40vh] overflow-y-auto mb-4 whitespace-pre-wrap text-sm text-gray-200">
          {doc.body_md}
        </div>
      )}
      {doc.storage_url && (
        <a href={doc.storage_url} target="_blank" rel="noreferrer" className="text-[#3B82F6] text-sm underline">
          View full document
        </a>
      )}
      {doc.requires_signature && doc.my_signature_status !== 'signed' && (
        <div className="mt-4 space-y-3">
          {error && <div className="p-3 rounded bg-error-muted border border-error/30 text-error text-sm">{error}</div>}
          <Input label="Type your full name to sign" value={text} onChange={(e) => setText(e.target.value)} />
          <Input label="Your title (optional)" value={title} onChange={(e) => setTitle(e.target.value)} />
          <p className="text-[11px] text-gray-500">
            Signing is legally binding. Your IP and timestamp are recorded.
          </p>
        </div>
      )}
    </Modal>
  );
}
