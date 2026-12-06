import { useState, useEffect, useRef, useMemo } from "react";
import "../styles/inbox.css";
import { supabase } from "../lib/supabase";

const MESSAGE_FETCH_LIMIT = 2000;

function getStoredUser()
{
  try
  {
    return JSON.parse(localStorage.getItem("user"));
  }
  catch
  {
    return null;
  }
}

function isVisibleFor(msg, userId)
{
  if (!msg || msg.deleted_for_everyone)
  {
    return false;
  }

  if (msg.sender_id === userId && msg.deleted_by_sender)
  {
    return false;
  }

  if (msg.receiver_id === userId && msg.deleted_by_receiver)
  {
    return false;
  }

  return true;
}

function threadFilter(userA, userB)
{
  return `and(sender_id.eq.${userA},receiver_id.eq.${userB}),and(sender_id.eq.${userB},receiver_id.eq.${userA})`;
}

function getTicketStatus(ticket)
{
  return (ticket?.status || "open").toLowerCase();
}

function isTicketClosed(ticket)
{
  return getTicketStatus(ticket) === "closed";
}

function formatConversationTime(dateValue)
{
  if (!dateValue)
  {
    return "";
  }

  const date = new Date(dateValue);

  const today = new Date();

  const yesterday = new Date();

  yesterday.setDate(today.getDate() - 1);

  if (date.toDateString() === today.toDateString())
  {
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }

  if (date.toDateString() === yesterday.toDateString())
  {
    return "Yesterday";
  }

  return date.toLocaleDateString([], { month: "short", day: "numeric" });
}

function formatMessageTime(dateValue)
{
  return new Date(dateValue).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function formatDateSeparator(dateValue)
{
  const date = new Date(dateValue);

  const today = new Date();

  const yesterday = new Date();

  yesterday.setDate(today.getDate() - 1);

  if (date.toDateString() === today.toDateString())
  {
    return "Today";
  }

  if (date.toDateString() === yesterday.toDateString())
  {
    return "Yesterday";
  }

  return date.toLocaleDateString([], { month: "long", day: "numeric", year: "numeric" });
}

function shouldShowDateSeparator(current, previous)
{
  if (!previous)
  {
    return true;
  }

  return new Date(current.created_at).toDateString() !== new Date(previous.created_at).toDateString();
}

function Avatar({ name, url, size = "md" })
{
  if (url)
  {
    return <img src={url} className={`avatar avatar-${size}`} alt="" />;
  }

  return <div className={`avatar avatar-${size} avatar-placeholder`}>{name?.charAt(0)?.toUpperCase() || "?"}</div>;
}

function Inbox()
{
  const currentUser = useMemo(getStoredUser, []);
  const currentUserId = currentUser?.id;

  const [conversations, setConversations] = useState([]);
  const [selectedConversation, setSelectedConversation] = useState(null);
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [messages, setMessages] = useState([]);
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [search, setSearch] = useState("");
  const [tickets, setTickets] = useState([]);
  const [ticketUnread, setTicketUnread] = useState({});
  const [ticketFilter, setTicketFilter] = useState("open");
  const [showTicketList, setShowTicketList] = useState(false);
  const [activeMessageMenu, setActiveMessageMenu] = useState(null);

  const messagesAreaRef = useRef(null);
  const inputRef = useRef(null);
  const selectedConversationRef = useRef(null);
  const selectedTicketRef = useRef(null);
  const loadRequestRef = useRef(0);
  const refreshTimerRef = useRef(null);
  const realtimeHandlersRef = useRef({});

  useEffect(() =>
  {
    selectedConversationRef.current = selectedConversation;

  }, [selectedConversation]);

  useEffect(() =>
  {
    selectedTicketRef.current = selectedTicket;

  }, [selectedTicket]);

  async function loadMessages(otherUserId, ticketId = null)
  {
    if (!currentUserId || !otherUserId)
    {
      return;
    }

    const requestId = ++loadRequestRef.current;

    try
    {
      let query = supabase
        .from("messages")
        .select("*")
        .or(threadFilter(currentUserId, otherUserId));

      query = ticketId
        ? query.eq("ticket_id", ticketId)
        : query.is("ticket_id", null);

      const { data, error } = await query.order("created_at", { ascending: true });

      if (requestId !== loadRequestRef.current)
      {
        return;
      }

      if (error)
      {
        console.error(error);

        return;
      }

      setMessages((data || []).filter((m) => isVisibleFor(m, currentUserId)));
    }
    catch (error)
    {
      console.error(error);
    }
  }

  async function loadConversations()
  {
    if (!currentUserId)
    {
      return;
    }

    try
    {
      const [usersRes, messagesRes] = await Promise.all([
        supabase
          .from("users")
          .select("id, first_name, last_name, role, avatar_url")
          .in("role", ["patient", "dentist"])
          .eq("is_archived", false),

        supabase
          .from("messages")
          .select("sender_id, receiver_id, ticket_id, content, created_at, read, deleted_by_sender, deleted_by_receiver, deleted_for_everyone")
          .or(`sender_id.eq.${currentUserId},receiver_id.eq.${currentUserId}`)
          .order("created_at", { ascending: false })
          .limit(MESSAGE_FETCH_LIMIT)
      ]);

      if (usersRes.error)
      {
        throw usersRes.error;
      }

      if (messagesRes.error)
      {
        throw messagesRes.error;
      }

      const latestByUser = {};

      const unreadByUser = {};

      const unreadByTicket = {};

      for (const msg of messagesRes.data || [])
      {
        if (!isVisibleFor(msg, currentUserId))
        {
          continue;
        }

        const otherId = msg.sender_id === currentUserId ? msg.receiver_id : msg.sender_id;

        if (!latestByUser[otherId])
        {
          latestByUser[otherId] = msg;
        }

        if (msg.receiver_id === currentUserId && !msg.read)
        {
          if (msg.ticket_id)
          {
            unreadByTicket[msg.ticket_id] = (unreadByTicket[msg.ticket_id] || 0) + 1;
          }
          else
          {
            unreadByUser[otherId] = (unreadByUser[otherId] || 0) + 1;
          }
        }
      }

      const list = (usersRes.data || []).map((user) =>
      {
        const latest = latestByUser[user.id];

        let preview = "No messages yet";

        if (latest)
        {
          const prefix = (latest.ticket_id ? "Ticket · " : "") + (latest.sender_id === currentUserId ? "You: " : "");

          preview = prefix + latest.content;
        }

        return {
          id: user.id,
          name: [user.first_name, user.last_name].filter(Boolean).join(" ") || "Unknown user",
          role: user.role,
          avatar_url: user.avatar_url,
          unread: unreadByUser[user.id] || 0,
          preview,
          time: latest?.created_at || ""
        };
      });

      list.sort((a, b) => new Date(b.time || 0) - new Date(a.time || 0));

      setConversations(list);

      setTicketUnread(unreadByTicket);
    }
    catch (error)
    {
      console.error(error);
    }
  }

  async function loadTickets()
  {
    if (!currentUserId)
    {
      return [];
    }

    try
    {
      const { data, error } = await supabase
        .from("support_tickets")
        .select("*")
        .eq("assigned_to", currentUserId)
        .order("updated_at", { ascending: false });

      if (error)
      {
        throw error;
      }

      setTickets(data || []);

      return data || [];
    }
    catch (error)
    {
      console.error(error);

      setTickets([]);

      return [];
    }
  }

  async function markThreadRead(otherUserId, ticketId = null)
  {
    if (!currentUserId || !otherUserId)
    {
      return;
    }

    let query = supabase
      .from("messages")
      .update({ read: true })
      .eq("sender_id", otherUserId)
      .eq("receiver_id", currentUserId)
      .eq("read", false);

    query = ticketId
      ? query.eq("ticket_id", ticketId)
      : query.is("ticket_id", null);

    const { error } = await query;

    if (error)
    {
      console.error(error);
    }
  }

  function refreshOpenThread()
  {
    const conversation = selectedConversationRef.current;

    const ticket = selectedTicketRef.current;

    if (conversation)
    {
      loadMessages(conversation.id, ticket?.id || null);
    }
  }

  function scheduleRefresh()
  {
    clearTimeout(refreshTimerRef.current);

    refreshTimerRef.current = setTimeout(() =>
    {
      refreshOpenThread();

      loadConversations();

    }, 250);
  }

  async function openThread(conversation, ticket = null)
  {
    selectedConversationRef.current = conversation;

    selectedTicketRef.current = ticket;

    setSelectedConversation(conversation);

    setSelectedTicket(ticket);

    setActiveMessageMenu(null);

    setMessages([]);

    await markThreadRead(conversation.id, ticket?.id || null);

    await loadMessages(conversation.id, ticket?.id || null);

    loadConversations();

    inputRef.current?.focus();
  }

  function closeThread()
  {
    selectedConversationRef.current = null;

    selectedTicketRef.current = null;

    loadRequestRef.current++;

    setSelectedConversation(null);

    setSelectedTicket(null);

    setMessages([]);

    setActiveMessageMenu(null);
  }

  function getConversationForTicket(ticket)
  {
    const existing = conversations.find((c) => c.id === ticket.requester_id);

    if (existing)
    {
      return existing;
    }

    return {
      id: ticket.requester_id,
      name: ticket.requester_name || "Unknown user",
      role: "patient",
      avatar_url: null,
      preview: ticket.subject || "Ticket",
      unread: 0,
      time: ticket.updated_at || ticket.created_at
    };
  }

  function openTicketConversation(ticket)
  {
    openThread(getConversationForTicket(ticket), ticket);
  }

  async function updateTicketStatus(ticket, status)
  {
    const { data, error } = await supabase
      .from("support_tickets")
      .update({ status, updated_at: new Date().toISOString() })
      .eq("id", ticket.id)
      .select()
      .single();

    if (error)
    {
      console.error(error);

      alert("Unable to update ticket.");

      return;
    }

    if (selectedTicketRef.current?.id === ticket.id)
    {
      selectedTicketRef.current = data;

      setSelectedTicket(data);
    }

    await loadTickets();
  }

  async function sendMessage()
  {
    const conversation = selectedConversation;

    const ticket = selectedTicket;

    const content = message.trim();

    if (!content || !conversation || sending || (ticket && isTicketClosed(ticket)))
    {
      return;
    }

    setSending(true);

    setMessage("");

    try
    {
      const { error } = await supabase
        .from("messages")
        .insert({
          sender_id: currentUserId,
          receiver_id: conversation.id,
          ticket_id: ticket?.id || null,
          content,
          read: false
        });

      if (error)
      {
        console.error(error);

        setMessage(content);

        alert("Message failed to send.");

        return;
      }

      const senderName = currentUser?.first_name || "Staff";

      const { error: notifError } = await supabase
        .from("notifications")
        .insert({
          user_id: conversation.id,
          type: "message",
          title: ticket ? "New Ticket Reply" : "New Message",
          content: ticket ? `${senderName} replied to ${ticket.ticket_number || "your ticket"}.` : `${senderName} sent you a message.`,
          read: false
        });

      if (notifError)
      {
        console.error(notifError);
      }

      await loadMessages(conversation.id, ticket?.id || null);

      loadConversations();
    }
    finally
    {
      setSending(false);

      inputRef.current?.focus();
    }
  }

  async function deleteMessageForYou(msg)
  {
    const updates = msg.sender_id === currentUserId
      ? { deleted_by_sender: true, deleted_by_user_id: currentUserId }
      : { deleted_by_receiver: true, deleted_by_user_id: currentUserId };

    const { error } = await supabase
      .from("messages")
      .update(updates)
      .eq("id", msg.id);

    if (error)
    {
      console.error(error);

      alert("Unable to delete message.");

      return;
    }

    setActiveMessageMenu(null);

    refreshOpenThread();

    loadConversations();
  }

  async function deleteMessageForEveryone(msg)
  {
    if (msg.sender_id !== currentUserId)
    {
      return;
    }

    if (!window.confirm("Delete this message for everyone?"))
    {
      return;
    }

    const { error } = await supabase
      .from("messages")
      .update({ deleted_for_everyone: true, deleted_by_user_id: currentUserId })
      .eq("id", msg.id)
      .eq("sender_id", currentUserId);

    if (error)
    {
      console.error(error);

      alert("Unable to delete message for everyone.");

      return;
    }

    setActiveMessageMenu(null);

    refreshOpenThread();

    loadConversations();
  }

  useEffect(() =>
  {
    if (!currentUserId)
    {
      return;
    }

    loadConversations();

    loadTickets();

  }, [currentUserId]);

  realtimeHandlersRef.current = {
    onMessage: (payload) =>
    {
      const row = payload.new || {};

      const conversation = selectedConversationRef.current;

      const ticket = selectedTicketRef.current;

      const isIncomingInOpenThread =
        payload.eventType === "INSERT" &&
        conversation &&
        row.receiver_id === currentUserId &&
        row.sender_id === conversation.id &&
        (row.ticket_id || null) === (ticket?.id || null);

      if (isIncomingInOpenThread)
      {
        markThreadRead(conversation.id, ticket?.id || null);
      }

      scheduleRefresh();
    },

    onTicket: async () =>
    {
      const fresh = await loadTickets();

      const current = selectedTicketRef.current;

      if (!current)
      {
        return;
      }

      const updated = fresh.find((t) => t.id === current.id);

      if (updated)
      {
        selectedTicketRef.current = updated;

        setSelectedTicket(updated);
      }
    }
  };

  useEffect(() =>
  {
    if (!currentUserId)
    {
      return;
    }

    const onMessage = (payload) => realtimeHandlersRef.current.onMessage(payload);

    const onTicket = () => realtimeHandlersRef.current.onTicket();

    const channel = supabase
      .channel(`inbox-${currentUserId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "messages", filter: `receiver_id=eq.${currentUserId}` }, onMessage)
      .on("postgres_changes", { event: "*", schema: "public", table: "messages", filter: `sender_id=eq.${currentUserId}` }, onMessage)
      .on("postgres_changes", { event: "*", schema: "public", table: "support_tickets", filter: `assigned_to=eq.${currentUserId}` }, onTicket)
      .subscribe();

    return () =>
    {
      clearTimeout(refreshTimerRef.current);

      supabase.removeChannel(channel);
    };

  }, [currentUserId]);

  useEffect(() =>
  {
    const area = messagesAreaRef.current;

    if (!area)
    {
      return;
    }

    area.scrollTo({ top: area.scrollHeight, behavior: "instant" });

  }, [messages, selectedConversation?.id, selectedTicket?.id]);

  useEffect(() =>
  {
    if (!activeMessageMenu)
    {
      return;
    }

    function handlePointer(e)
    {
      if (!e.target.closest(".message-action-wrap"))
      {
        setActiveMessageMenu(null);
      }
    }

    function handleKey(e)
    {
      if (e.key === "Escape")
      {
        setActiveMessageMenu(null);
      }
    }

    document.addEventListener("mousedown", handlePointer);

    document.addEventListener("keydown", handleKey);

    return () =>
    {
      document.removeEventListener("mousedown", handlePointer);

      document.removeEventListener("keydown", handleKey);
    };

  }, [activeMessageMenu]);

  const activeUserTickets = selectedConversation ? tickets.filter((t) => t.requester_id === selectedConversation.id) : [];

  const filteredTickets = activeUserTickets.filter((t) =>
  {
    if (ticketFilter === "all")
    {
      return true;
    }

    if (ticketFilter === "closed")
    {
      return isTicketClosed(t);
    }

    return !isTicketClosed(t);
  });

  const openTicketCount = activeUserTickets.filter((t) => !isTicketClosed(t)).length;

  const closedTicketCount = activeUserTickets.length - openTicketCount;

  const filteredConversations = conversations.filter((c) => c.name.toLowerCase().includes(search.trim().toLowerCase()));

  const ticketIsClosed = selectedTicket ? isTicketClosed(selectedTicket) : false;

  if (!currentUserId)
  {
    return (
      <div className="inbox-container">
        <div className="chat-empty">
          <p>Your session has expired. Please log in again.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-container">
      <div className="admin-main">
        <div className="dashboard-content">
          <div className="inbox-page">
            <div className="inbox-page-header">
              <h1 className="inbox-page-title">Inbox</h1>
            </div>

            <div className={`inbox-container ${selectedConversation ? "has-selection" : ""}`}>

              <aside className={`inbox-sidebar ${selectedTicket ? "collapsed" : ""}`}>
                <div className="inbox-sidebar-head">
                  <input className="inbox-search" type="search" placeholder="Search people" value={search} onChange={(e) => setSearch(e.target.value)} />
                </div>

                <div className="conversation-list">
                  {filteredConversations.length === 0 && <div className="conversation-empty">No conversations found.</div>}

                  {filteredConversations.map((c) => (
                    <button type="button" key={c.id} title={c.name} className={`conversation-item ${selectedConversation?.id === c.id ? "active" : ""} ${c.unread > 0 ? "has-unread" : ""}`} onClick={() => openThread(c, null)}>
                      <div className="avatar-wrap">
                        <Avatar name={c.name} url={c.avatar_url} />
                        {c.unread > 0 && <span className="avatar-dot" />}
                      </div>

                      <div className="conversation-info">
                        <div className="conversation-top">
                          <div className="conversation-name-group">
                            <span className="name">{c.name}</span>
                            <span className={`role-tag role-${c.role}`}>{c.role}</span>
                          </div>
                          <span className="time">{formatConversationTime(c.time)}</span>
                        </div>

                        <div className="conversation-bottom">
                          <p className="preview">{c.preview}</p>
                          {c.unread > 0 && <span className="unread-badge">{c.unread > 99 ? "99+" : c.unread}</span>}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </aside>

              <section className="chat-panel">
                {!selectedConversation ? (
                  <div className="chat-empty">
                    <div className="chat-empty-icon">💬</div>
                    <p>Select a conversation to view messages</p>
                  </div>
                ) : (
                  <>
                    <header className="chat-header">
                      <button type="button" className="chat-back-btn" onClick={closeThread} aria-label="Back to conversations">←</button>

                      <Avatar name={selectedConversation.name} url={selectedConversation.avatar_url} size="sm" />

                      <div className="chat-header-main">
                        <div className="chat-user-meta">
                          <h3 className="chat-title">{selectedTicket ? selectedTicket.ticket_number || "Ticket" : selectedConversation.name}</h3>

                          {selectedTicket
                            ? <span className={`ticket-status ${getTicketStatus(selectedTicket)}`}>{selectedTicket.status || "open"}</span>
                            : <span className="chat-user-role">{selectedConversation.role}</span>}
                        </div>

                        {selectedTicket && (
                          <p className="chat-ticket-subject">
                            <span className="chat-user-name">{selectedConversation.name}</span> · {selectedTicket.subject || "No subject"}
                          </p>
                        )}
                      </div>

                      <div className="chat-header-actions">
                        {selectedTicket && (
                          <>
                            <button type="button" className="chat-action-btn secondary" onClick={() => openThread(selectedConversation, null)}>Back to PM</button>

                            {ticketIsClosed
                              ? <button type="button" className="chat-action-btn warning" onClick={() => updateTicketStatus(selectedTicket, "open")}>Reopen</button>
                              : <button type="button" className="chat-action-btn success" onClick={() => updateTicketStatus(selectedTicket, "closed")}>Mark Done</button>}
                          </>
                        )}

                        <button type="button" className={`chat-action-btn secondary ${showTicketList ? "is-active" : ""}`} onClick={() => setShowTicketList((v) => !v)}>
                          Tickets
                          {openTicketCount > 0 && <span className="btn-count">{openTicketCount}</span>}
                        </button>
                      </div>
                    </header>

                    <div className={`chat-body ${showTicketList ? "with-ticket-side" : ""}`}>
                      <div className="messages-area" ref={messagesAreaRef}>
                        {messages.length === 0 && <div className="messages-empty">No messages yet. Say hi 👋</div>}

                        {messages.map((msg, index) =>
                        {
                          const isMine = msg.sender_id === currentUserId;

                          const showDate = shouldShowDateSeparator(msg, messages[index - 1]);

                          const menuOpen = activeMessageMenu === msg.id;

                          return (
                            <div key={msg.id || index}>
                              {showDate && (
                                <div className="date-separator">
                                  <span>{formatDateSeparator(msg.created_at)}</span>
                                </div>
                              )}

                              <div className={`message-row ${isMine ? "staff-row" : "other-row"}`}>
                                <div className={`message-bubble ${isMine ? "staff" : "other"}`}>
                                  <div className="message-text">{msg.content}</div>
                                  <div className="message-meta">
                                    {formatMessageTime(msg.created_at)}
                                    {isMine && <span className="message-status">{msg.read ? "Seen" : "Sent"}</span>}
                                  </div>
                                </div>

                                <div className="message-action-wrap">
                                  <button type="button" className={`message-action-trigger ${menuOpen ? "open" : ""}`} onClick={() => setActiveMessageMenu(menuOpen ? null : msg.id)} aria-label="Message actions" aria-expanded={menuOpen}>⋯</button>

                                  {menuOpen && (
                                    <div className="message-action-menu" role="menu">
                                      <button type="button" role="menuitem" onClick={() => deleteMessageForYou(msg)}>Delete for you</button>
                                      {isMine && <button type="button" role="menuitem" className="danger" onClick={() => deleteMessageForEveryone(msg)}>Delete for everyone</button>}
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {showTicketList && (
                        <div className="ticket-panel">
                          <div className="ticket-panel-header">
                            <strong>Tickets</strong>
                            <span className="ticket-summary">{openTicketCount} Open • {closedTicketCount} Closed</span>
                            <button type="button" className="ticket-panel-close" onClick={() => setShowTicketList(false)} aria-label="Close tickets">✕</button>
                          </div>

                          <div className="ticket-filter-row">
                            {[["all", "All"], ["open", "Open"], ["closed", "Closed"]].map(([filter, label]) => (
                              <button type="button" key={filter} className={`ticket-filter ${ticketFilter === filter ? "active" : ""}`} onClick={() => setTicketFilter(filter)}>{label}</button>
                            ))}
                          </div>

                          <div className="ticket-list">
                            {filteredTickets.length === 0 && <div className="ticket-empty">No tickets.</div>}

                            {filteredTickets.map((ticket) => (
                              <button type="button" key={ticket.id} className={`ticket-item ${selectedTicket?.id === ticket.id ? "active" : ""}`} onClick={() => openTicketConversation(ticket)}>
                                <div className="ticket-item-top">
                                  <strong>{ticket.ticket_number || "Ticket"}</strong>
                                  {ticketUnread[ticket.id] > 0 && <span className="unread-badge">{ticketUnread[ticket.id]}</span>}
                                </div>

                                <p className="ticket-description">{ticket.subject || "No subject"}</p>

                                <div className="ticket-footer">
                                  <span className={`ticket-status ${getTicketStatus(ticket)}`}>{ticket.status || "open"}</span>
                                  <span className="ticket-time">{formatConversationTime(ticket.updated_at || ticket.created_at)}</span>
                                </div>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    <form className="chat-input" onSubmit={(e) => { e.preventDefault(); sendMessage(); }}>
                      <input ref={inputRef} disabled={ticketIsClosed} placeholder={ticketIsClosed ? "This ticket is closed. Reopen it to reply." : "Type a message..."} value={message} onChange={(e) => setMessage(e.target.value)} />
                      <button type="submit" className="chat-send-btn" disabled={ticketIsClosed || sending || !message.trim()} aria-label="Send message">➤</button>
                    </form>
                  </>
                )}
              </section>

            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Inbox;