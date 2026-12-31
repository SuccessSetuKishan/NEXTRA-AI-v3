import React, { useEffect, useState } from 'react';
import { X, Send } from 'lucide-react';
import {
  collection,
  query,
  where,
  limit,
  onSnapshot,
  addDoc,
  serverTimestamp,
} from 'firebase/firestore';
import {
  db,
  signInWithGoogle,
  type AppUser,
} from '../lib/firebase';
import { BRAND } from '../data/brand';
import type { ChatMessageRecord } from '../types';

function messageTimeMs(raw: unknown): number {
  if (typeof raw === 'string') {
    const ms = Date.parse(raw);
    return Number.isFinite(ms) ? ms : 0;
  }
  if (raw && typeof raw === 'object') {
    const obj = raw as { toMillis?: () => number; seconds?: number };
    if (typeof obj.toMillis === 'function') return obj.toMillis();
    if (typeof obj.seconds === 'number') return obj.seconds * 1000;
  }
  return Date.now();
}

interface LiveChatWidgetProps {
  user: AppUser | null;
  controlledOpen?: boolean;
  onControlledOpenChange?: (open: boolean) => void;
}

export const LiveChatWidget: React.FC<LiveChatWidgetProps> = ({
  user,
  controlledOpen,
  onControlledOpenChange,
}) => {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const setOpen = (val: boolean | ((p: boolean) => boolean)) => {
    const next = typeof val === 'function' ? val(open) : val;
    if (onControlledOpenChange) onControlledOpenChange(next);
    else setInternalOpen(next);
  };
  const [messages, setMessages] = useState<ChatMessageRecord[]>([]);
  const [text, setText] = useState('');
  const [sendError, setSendError] = useState('');
  const [authError, setAuthError] = useState('');
  const [signingIn, setSigningIn] = useState(false);

  const handleChatSignIn = async () => {
    setAuthError('');
    setSigningIn(true);
    const result = await signInWithGoogle();
    setSigningIn(false);
    if (result.error) {
      setAuthError(result.error);
    }
  };

  useEffect(() => {
    if (!open || !user?.uid) return;
    const q = query(
      collection(db, 'messages'),
      where('userId', '==', user.uid),
      limit(60),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ChatMessageRecord, 'id'>),
        }));
        list.sort((a, b) => messageTimeMs(a.createdAt) - messageTimeMs(b.createdAt));
        setMessages(list);
      },
      (err) => {
        console.warn('[LiveChat] snapshot warning:', err);
      },
    );
    return () => unsub();
  }, [open, user?.uid]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !text.trim()) return;
    setSendError('');
    const msg = text.trim().slice(0, 1500);
    setText('');
    try {
      await addDoc(collection(db, 'messages'), {
        conversationId: user.uid,
        userId: user.uid,
        senderRole: 'customer',
        senderName: (user.displayName || user.email || 'Customer').slice(0, 100),
        text: msg,
        readByAdmin: false,
        readByCustomer: true,
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      console.warn('[LiveChat] send failed:', err);
      setText(msg);
      setSendError('Could not send your message. Please try again.');
    }
  };

  return (
    <>
      {open && (
        <div
          role="dialog"
          aria-label="Direct Chat with Kishan Kumar"
          className="fixed bottom-20 left-4 z-40 w-[calc(100vw-2rem)] max-w-sm rounded-2xl bg-white dark:bg-[#0B1530] border border-slate-200 dark:border-[#D6B36A]/35 shadow-2xl overflow-hidden flex flex-col max-h-[460px]"
        >
          <div className="px-4 py-3 bg-[#0B1530] text-white border-b border-[#D6B36A]/25 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#168BFF] to-[#793CFF] flex items-center justify-center text-[11px] font-bold text-white shrink-0">KK</div>
              <div>
                <div className="text-xs font-bold">{BRAND.owner}</div>
                <div className="text-[10px] text-slate-300">{BRAND.name} Messaging</div>
              </div>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close chat" className="p-1 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>

          {!user ? (
            <div className="p-6 text-center space-y-3">
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Sign in with Google to start a private conversation with {BRAND.owner} and save your message history.
              </p>
              {authError && (
                <p className="text-[11px] text-rose-500">{authError}</p>
              )}
              <button
                type="button"
                disabled={signingIn}
                onClick={() => void handleChatSignIn()}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-white bg-[#1769D2] dark:bg-[#168BFF] disabled:opacity-60 cursor-pointer"
              >
                {signingIn ? 'Signing in...' : 'Sign In to Message'}
              </button>
            </div>
          ) : (
            <>
              <div className="flex-1 overflow-y-auto p-3.5 space-y-2 min-h-[200px] bg-[#F3F6FC] dark:bg-[#050816]">
                {messages.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-8">Send a message below. Replies appear here directly.</p>
                ) : (
                  messages.map((m) => (
                    <div key={m.id} className={`p-2.5 rounded-xl text-xs max-w-[85%] ${m.senderRole === 'customer' ? 'ml-auto bg-[#1769D2] text-white' : 'bg-white dark:bg-[#0B1530] border border-slate-200 dark:border-white/10'}`}>
                      {m.text}
                    </div>
                  ))
                )}
              </div>
              {sendError && (
                <div role="alert" className="px-3 py-1.5 text-[11px] bg-rose-500/10 text-rose-500 border-t border-rose-500/20">
                  {sendError}
                </div>
              )}
              <form onSubmit={send} className="p-2.5 border-t border-slate-200 dark:border-white/10 flex gap-2">
                <input
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Write a message..."
                  className="flex-1 px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#050816] border border-slate-200 dark:border-white/15"
                />
                <button type="submit" aria-label="Send chat message" className="px-3 py-2 rounded-lg bg-[#1769D2] dark:bg-[#168BFF] text-white cursor-pointer">
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </>
          )}
        </div>
      )}
    </>
  );
};
