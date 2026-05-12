import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import apiClient from '../services/apiClient';
import './ChatSummaryPage.css';
import { resolveProfileAvatar } from '../constants/profileAvatars';

type ChatAction = 'allow' | 'warn' | 'block';
type SortType = 'blocked' | 'warned' | 'forced' | 'total' | 'name';
type SortOrder = 'desc' | 'asc';

interface ChatSummaryMessage {
  id: string;
  classroomId: string;
  content: string;
  createdAt: string;
  action: ChatAction;
  forced: boolean;
  flagged: boolean;
}

interface ChatSummaryUser {
  userId: string;
  name: string;
  avatar: string;
  totalCount: number;
  warnCount: number;
  forcedCount: number;
  blockCount: number;
  messages: ChatSummaryMessage[];
}

interface ChatSummaryResponse {
  success: boolean;
  count: number;
  data: ChatSummaryUser[];
}

const ADMIN_SESSION_KEY = 'chat-summary-unlocked';

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null;
};

const isChatSummaryResponse = (value: unknown): value is ChatSummaryResponse => {
  return isRecord(value) && Array.isArray(value.data);
};

const getChatSummaryData = (response: unknown): ChatSummaryUser[] => {
  if (isChatSummaryResponse(response)) {
    return response.data;
  }

  if (isRecord(response) && isChatSummaryResponse(response.data)) {
    return response.data.data;
  }

  return [];
};

const formatDateTime = (value: string): string => {
  return new Date(value).toLocaleString('en-NZ', {
    timeZone: 'Pacific/Auckland',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
};

const getActionLabel = (message: ChatSummaryMessage): string => {
  if (message.action === 'warn' && message.forced) {
    return 'FORCED';
  }

  return message.action.toUpperCase();
};

const ChatSummaryPage = () => {
  const [users, setUsers] = useState<ChatSummaryUser[]>([]);
  const [expandedUserIds, setExpandedUserIds] = useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [passwordInput, setPasswordInput] = useState('');
  const [accessErrorMessage, setAccessErrorMessage] = useState<string | null>(null);
  const [isUnlocked, setIsUnlocked] = useState(
    sessionStorage.getItem(ADMIN_SESSION_KEY) === 'true'
  );

  const [searchKeyword, setSearchKeyword] = useState('');
  const [sortType, setSortType] = useState<SortType>('blocked');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');

  useEffect(() => {
    if (!isUnlocked) {
      setIsLoading(false);
      return;
    }

    let isCancelled = false;

    const fetchChatSummary = async () => {
      setIsLoading(true);
      setErrorMessage(null);

      try {
        const response = await apiClient.get('/admin/chat-summary');

        if (!isCancelled) {
          setUsers(getChatSummaryData(response));
        }
      } catch (error) {
        if (!isCancelled) {
          setErrorMessage(error instanceof Error ? error.message : 'Failed to load chat summary');
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    };

    void fetchChatSummary();

    return () => {
      isCancelled = true;
    };
  }, [isUnlocked]);

  const handleUnlock = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const password = import.meta.env.VITE_CHAT_SUMMARY_PASSWORD as string | undefined;

    if (!password) {
      setAccessErrorMessage('Admin password is not configured.');
      return;
    }

    if (passwordInput === password) {
      sessionStorage.setItem(ADMIN_SESSION_KEY, 'true');
      setIsUnlocked(true);
      setAccessErrorMessage(null);
      setPasswordInput('');
      return;
    }

    setAccessErrorMessage('Wrong password.');
  };

  const handleLock = () => {
    sessionStorage.removeItem(ADMIN_SESSION_KEY);
    setIsUnlocked(false);
    setUsers([]);
    setExpandedUserIds(new Set());
    setPasswordInput('');
    setAccessErrorMessage(null);
  };

  const toggleExpanded = (userId: string) => {
    setExpandedUserIds((current) => {
      const next = new Set(current);

      if (next.has(userId)) {
        next.delete(userId);
      } else {
        next.add(userId);
      }

      return next;
    });
  };

  const totalMessages = users.reduce((sum, user) => sum + user.totalCount, 0);
  const totalWarnings = users.reduce((sum, user) => sum + user.warnCount, 0);
  const totalForced = users.reduce((sum, user) => sum + user.forcedCount, 0);
  const totalBlocked = users.reduce((sum, user) => sum + user.blockCount, 0);
  const totalAllowed = totalMessages - totalWarnings - totalBlocked;

  const filteredUsers = users
    .filter((user) => {
      const keyword = searchKeyword.trim().toLowerCase();

      if (!keyword) return true;

      return (
        user.name.toLowerCase().includes(keyword) || user.userId.toLowerCase().includes(keyword)
      );
    })
    .sort((a, b) => {
      let result = 0;

      if (sortType === 'blocked') {
        result = a.blockCount - b.blockCount;
      }

      if (sortType === 'warned') {
        result = a.warnCount - b.warnCount;
      }

      if (sortType === 'forced') {
        result = a.forcedCount - b.forcedCount;
      }

      if (sortType === 'total') {
        result = a.totalCount - b.totalCount;
      }

      if (sortType === 'name') {
        result = a.name.localeCompare(b.name);
      }

      return sortOrder === 'asc' ? result : -result;
    });

  if (!isUnlocked) {
    return (
      <main className="chat-summary-page chat-summary-access-page">
        <section className="chat-summary-access-shell">
          <form className="chat-summary-access-card" onSubmit={handleUnlock}>
            <h1>Admin Access</h1>
            <p>Enter the password to view chat summary.</p>

            <input
              type="password"
              value={passwordInput}
              onChange={(e) => {
                setPasswordInput(e.target.value);
                setAccessErrorMessage(null);
              }}
              placeholder="Password"
              className="chat-summary-access-input"
              autoFocus
            />

            {accessErrorMessage && (
              <p className="chat-summary-access-error">{accessErrorMessage}</p>
            )}

            <button type="submit" className="chat-summary-access-button">
              Unlock
            </button>
          </form>
        </section>
      </main>
    );
  }

  return (
    <main className="chat-summary-page">
      <section className="chat-summary-shell">
        <section className="chat-summary-banner">
          <div>
            <h1>Chat Summary</h1>
            <p>Review chat activity and moderation results by user.</p>
          </div>

          <button type="button" className="chat-summary-lock-button" onClick={handleLock}>
            Lock
          </button>
        </section>

        <section className="chat-summary-content">
          <section className="chat-summary-stat-grid">
            <article className="chat-summary-card chat-summary-stat-card">
              <span>Total Messages</span>
              <strong>{totalMessages}</strong>
              <small>All saved chat messages</small>
            </article>

            <article className="chat-summary-card chat-summary-stat-card tone-allow">
              <span>Allowed</span>
              <strong>{totalAllowed}</strong>
              <small>Sent without moderation action</small>
            </article>

            <article className="chat-summary-card chat-summary-stat-card tone-warn">
              <span>Warned</span>
              <strong>{totalWarnings}</strong>
              <div className="forced-pill">{totalForced} sent anyway</div>
              <small>Soft moderation warnings</small>
            </article>

            <article className="chat-summary-card chat-summary-stat-card tone-block">
              <span>Blocked</span>
              <strong>{totalBlocked}</strong>
              <small>Hard-blocked messages</small>
            </article>
          </section>

          {isLoading && (
            <section className="chat-summary-card chat-summary-status">
              Loading chat summary...
            </section>
          )}

          {errorMessage && (
            <section className="chat-summary-card chat-summary-status chat-summary-error">
              {errorMessage}
            </section>
          )}

          {!isLoading && !errorMessage && users.length === 0 && (
            <section className="chat-summary-card chat-summary-status">
              No chat messages found.
            </section>
          )}

          {!isLoading && !errorMessage && users.length > 0 && (
            <section className="chat-summary-card chat-summary-table-card">
              <div className="chat-summary-table-header">
                <h2>User Moderation Overview</h2>
                <span>
                  {filteredUsers.length} / {users.length} users
                </span>
              </div>

              <div className="chat-summary-controls">
                <input
                  type="text"
                  value={searchKeyword}
                  onChange={(e) => setSearchKeyword(e.target.value)}
                  placeholder="Search user..."
                  className="chat-summary-search-input"
                />

                <select
                  value={sortType}
                  onChange={(e) => setSortType(e.target.value as SortType)}
                  className="chat-summary-select"
                >
                  <option value="blocked">Sort by blocked</option>
                  <option value="warned">Sort by warned</option>
                  <option value="forced">Sort by sent anyway</option>
                  <option value="total">Sort by total</option>
                  <option value="name">Sort by name</option>
                </select>

                <select
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value as SortOrder)}
                  className="chat-summary-select"
                >
                  <option value="desc">Descending</option>
                  <option value="asc">Ascending</option>
                </select>
              </div>

              {filteredUsers.length === 0 && (
                <div className="chat-summary-empty-filter">No users match the current search.</div>
              )}

              {filteredUsers.length > 0 && (
                <div className="chat-summary-user-list">
                  {filteredUsers.map((user) => {
                    const isExpanded = expandedUserIds.has(user.userId);

                    return (
                      <article key={user.userId} className="chat-summary-user-card">
                        <button
                          type="button"
                          className="chat-summary-user-row"
                          onClick={() => toggleExpanded(user.userId)}
                        >
                          <img
                            src={resolveProfileAvatar(user.avatar)}
                            alt={`${user.name}'s avatar`}
                            className="chat-summary-avatar"
                          />

                          <div className="chat-summary-user-info">
                            <strong>{user.name}</strong>
                            <span>{user.userId}</span>
                          </div>

                          <div className="chat-summary-counts">
                            <div>
                              <span>Total</span>
                              <strong>{user.totalCount}</strong>
                            </div>

                            <div className="count-warn">
                              <span>Warn</span>
                              <strong>{user.warnCount}</strong>
                            </div>

                            <div className="count-forced">
                              <span>Forced</span>
                              <strong>{user.forcedCount}</strong>
                            </div>

                            <div className="count-block">
                              <span>Block</span>
                              <strong>{user.blockCount}</strong>
                            </div>
                          </div>

                          <span className="chat-summary-expand-icon">{isExpanded ? '▲' : '▼'}</span>
                        </button>

                        {isExpanded && (
                          <div className="chat-summary-message-list">
                            <div className="chat-summary-message-list-header">
                              Showing {user.messages.length} messages
                            </div>

                            {user.messages.map((message) => (
                              <div key={message.id} className="chat-summary-message-row">
                                <span
                                  className={`chat-summary-badge badge-${getActionLabel(
                                    message
                                  ).toLowerCase()}`}
                                >
                                  {getActionLabel(message)}
                                </span>

                                <div className="chat-summary-message-body">
                                  <p>{message.content}</p>

                                  <div className="chat-summary-message-meta">
                                    <span>{formatDateTime(message.createdAt)}</span>
                                    <span>Classroom: {message.classroomId}</span>
                                    <span>Flagged: {String(message.flagged)}</span>
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          )}
        </section>

        <footer className="chat-summary-footer">
          Moderation data is based on saved chat messages.
        </footer>
      </section>
    </main>
  );
};

export default ChatSummaryPage;
